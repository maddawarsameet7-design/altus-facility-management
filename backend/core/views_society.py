"""
core/views_society.py — Society, Site, SocietySettings, Membership management,
                         and the invite/join flow.
"""
import uuid
from django.utils import timezone
from django.shortcuts import get_object_or_404
from django.db.models import Q
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.throttling import ScopedRateThrottle

from .models import (
    Society, Site, Membership, SocietySettings, InviteCode, User,
    CostCentre, Invoice, ClientGroup
)
from .serializers import (
    SocietySerializer, SiteSerializer, MembershipSerializer,
    SocietySettingsSerializer, InviteCodeSerializer,
    CostCentreSerializer, InvoiceSerializer,
)
from .permissions import (
    IsDirectorOnly, IsOpsUser, IsSocietyChairman,
    ReadOnlyForAuditor, CLIENT_ADMIN_ROLES
)
from .mixins import SocietyScopedMixin, get_user_society_ids
from .terminology import get_terms, TERMINOLOGY
from .workflows import build_monthly_report, render_monthly_report_pdf, DEFAULT_SLA_BY_TYPE
from django.http import Http404, HttpResponse


# ─── Helpers ──────────────────────────────────────────────────────────────────

def _user_societies(user):
    """Return queryset of active societies the user is a member of."""
    return Society.objects.filter(
        memberships__user=user,
        memberships__is_active=True
    ).distinct()


def _user_is_chairman_of(user, society):
    return Membership.objects.filter(
        user=user, society=society, role__in=('CHAIRMAN', 'CLIENT_ADMIN'), is_active=True
    ).exists()


# ─── Society CRUD ─────────────────────────────────────────────────────────────

class SocietyViewSet(SocietyScopedMixin, viewsets.ModelViewSet):
    """
    GET  /api/societies/          DIRECTOR: all; others: own societies
    POST /api/societies/          DIRECTOR only
    GET  /api/societies/{id}/     DIRECTOR: any; Chairman: own only
    PUT  /api/societies/{id}/     DIRECTOR: any; Chairman: own only
    DEL  /api/societies/{id}/     DIRECTOR only
    """
    serializer_class = SocietySerializer
    permission_classes = [permissions.IsAuthenticated]
    society_field = 'id'

    def get_queryset(self):
        user = self.request.user
        if user.role == 'DIRECTOR':
            return Society.objects.all()
        return _user_societies(user)

    def create(self, request, *args, **kwargs):
        if request.user.role != 'DIRECTOR':
            return Response(
                {"error": "Only Directors can create societies."},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        society = serializer.save()
        # Load type defaults (SLA target, selfie policy, empty hospital checklist starter)
        sla = DEFAULT_SLA_BY_TYPE.get(society.client_type, 60)
        SocietySettings.objects.get_or_create(
            society=society,
            defaults={
                'on_demand_sla_minutes': sla,
                'selfie_required': society.client_type in ('HOSPITAL', 'OFFICE'),
            },
        )

    def update(self, request, *args, **kwargs):
        society = self.get_object()
        if request.user.role != 'DIRECTOR' and not _user_is_chairman_of(request.user, society):
            return Response(
                {"error": "Only Directors or the Chairman can update this society."},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        return self.update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        self.get_object()
        if request.user.role != 'DIRECTOR':
            return Response(
                {"error": "Only Directors can delete societies."},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().destroy(request, *args, **kwargs)

    def get_object(self):
        obj = super().get_object()
        user = self.request.user
        if user.role == 'DIRECTOR':
            return obj
        # Non-directors: 404 if not a member
        society_ids = list(get_user_society_ids(user))
        if obj.pk not in [str(s) for s in society_ids] and obj.pk not in society_ids:
            from django.http import Http404
            raise Http404
        return obj

    # ── POST /api/societies/{id}/invite-admin/ ────────────────────────────────
    @action(detail=True, methods=['post'], url_path='invite-admin')
    def invite_admin(self, request, pk=None):
        """
        Invite Hospital/Office admins or department contacts by email or phone with a role.
        Allowed: Director or CLIENT_ADMIN/CHAIRMAN of this client.
        """
        society = self.get_object()
        if request.user.role != 'DIRECTOR' and not _user_is_chairman_of(request.user, society):
            return Response({"error": "Only Directors or Client Admins can invite users."}, status=403)

        email = (request.data.get('email') or '').strip().lower()
        phone = (request.data.get('phone') or '').strip()
        role = (request.data.get('role') or 'CLIENT_ADMIN').strip().upper()
        if not email and not phone:
            return Response({"error": "email or phone is required."}, status=400)

        allowed_roles = ('CLIENT_ADMIN', 'SITE_MANAGER', 'DEPARTMENT_HEAD', 'BILLING_CONTACT', 'AUDITOR', 'CHAIRMAN', 'MEMBER')
        if role not in allowed_roles:
            return Response({"error": f"Invalid role. Allowed: {', '.join(allowed_roles)}"}, status=400)

        invited_user = None
        if email:
            invited_user = User.objects.filter(email__iexact=email).first()
        if not invited_user:
            username = email or f"user_{phone[-6:]}_{uuid.uuid4().hex[:4]}"
            invited_user = User.objects.create_user(
                username=username,
                email=email or '',
                password=uuid.uuid4().hex,
                role=role,
            )

        mem, _ = Membership.objects.get_or_create(
            user=invited_user,
            society=society,
            defaults={'role': role, 'is_active': True},
        )
        if mem.role != role or not mem.is_active:
            mem.role = role
            mem.is_active = True
            mem.save(update_fields=['role', 'is_active'])

        area_ids = request.data.get('assigned_areas') or []
        if area_ids:
            mem.assigned_areas.set(area_ids)

        return Response({
            'membership_id': str(mem.id),
            'user_id': str(invited_user.id),
            'username': invited_user.username,
            'role': mem.role,
            'society': society.name,
            'client_type': society.client_type,
        }, status=201)

    # ── POST /api/societies/{id}/invite/ ──────────────────────────────────────
    @action(detail=True, methods=['post'])
    def invite(self, request, pk=None):
        """
        Create an invite code for this society.
        Allowed: Director (any society), Chairman (own society only).
        Body: { "role": "MEMBER", "max_uses": 5, "expires_at": "2026-12-31T00:00:00Z" }
        """
        society = self.get_object()
        if society.client_type != 'SOCIETY':
            return Response(
                {"error": "Invite codes are for Housing Societies only. Use /invite-admin/ for hospitals and offices."},
                status=400,
            )
        user = request.user

        if user.role != 'DIRECTOR' and not _user_is_chairman_of(user, society):
            return Response(
                {"error": "Only Directors or the Chairman of this society can create invite codes."},
                status=status.HTTP_403_FORBIDDEN
            )

        role = request.data.get('role', 'MEMBER')
        if role not in ('MEMBER', 'CHAIRMAN', 'SUPERVISOR'):
            return Response({"error": "role must be MEMBER, CHAIRMAN, or SUPERVISOR."}, status=400)

        # Chairman can only invite MEMBERs
        if user.role != 'DIRECTOR' and role != 'MEMBER':
            return Response(
                {"error": "Chairmen can only create invite codes for MEMBER role."},
                status=status.HTTP_403_FORBIDDEN
            )

        expires_at = request.data.get('expires_at')
        max_uses = int(request.data.get('max_uses', 1))

        invite = InviteCode.objects.create(
            society=society,
            role=role,
            created_by=user,
            expires_at=expires_at,
            max_uses=max_uses,
        )
        return Response(InviteCodeSerializer(invite).data, status=status.HTTP_201_CREATED)

    # ── GET /api/societies/{id}/members/ ──────────────────────────────────────
    @action(detail=True, methods=['get'])
    def members(self, request, pk=None):
        """List memberships. Chairman (own) + Director."""
        society = self.get_object()
        user = request.user

        if user.role != 'DIRECTOR' and not _user_is_chairman_of(user, society):
            return Response(
                {"error": "Only Directors or the Chairman can list members."},
                status=status.HTTP_403_FORBIDDEN
            )

        show_pending = request.query_params.get('pending') == 'true'
        qs = society.memberships.all()
        if show_pending:
            qs = qs.filter(is_active=False)

        serializer = MembershipSerializer(qs, many=True)
        return Response(serializer.data)

    # ── POST /api/societies/{id}/members/{user_id}/approve/ ───────────────────
    @action(detail=True, methods=['post'], url_path=r'members/(?P<user_id>[^/.]+)/approve')
    def approve_member(self, request, pk=None, user_id=None):
        """Approve a pending membership. Chairman (own) + Director."""
        society = self.get_object()
        user = request.user

        if user.role != 'DIRECTOR' and not _user_is_chairman_of(user, society):
            return Response(
                {"error": "Only Directors or the Chairman can approve members."},
                status=status.HTTP_403_FORBIDDEN
            )

        membership = get_object_or_404(Membership, society=society, user_id=user_id, is_active=False)
        membership.is_active = True
        membership.save(update_fields=['is_active'])
        return Response(MembershipSerializer(membership).data)

    # ── POST /api/societies/{id}/members/{user_id}/reject/ ────────────────────
    @action(detail=True, methods=['post'], url_path=r'members/(?P<user_id>[^/.]+)/reject')
    def reject_member(self, request, pk=None, user_id=None):
        """Reject (delete) a pending membership. Chairman (own) + Director."""
        society = self.get_object()
        user = request.user

        if user.role != 'DIRECTOR' and not _user_is_chairman_of(user, society):
            return Response(
                {"error": "Only Directors or the Chairman can reject members."},
                status=status.HTTP_403_FORBIDDEN
            )

        membership = get_object_or_404(Membership, society=society, user_id=user_id, is_active=False)
        membership.delete()
        return Response({"message": "Membership request rejected and removed."}, status=status.HTTP_200_OK)

    # ── POST /api/societies/{id}/supervisors/ ─────────────────────────────────
    @action(detail=True, methods=['post'])
    def add_supervisor(self, request, pk=None):
        """Add a Supervisor membership. Director only."""
        if request.user.role != 'DIRECTOR':
            return Response({"error": "Only Directors can assign supervisors."}, status=403)
        society = self.get_object()
        user_id = request.data.get('user_id')
        target_user = get_object_or_404(User, id=user_id)

        if target_user.role not in ('SUPERVISOR', 'DIRECTOR'):
            return Response(
                {"error": "Only users with SUPERVISOR platform role can be assigned as supervisors."},
                status=400
            )

        membership, created = Membership.objects.update_or_create(
            user=target_user, society=society,
            defaults={'role': 'SUPERVISOR', 'is_active': True}
        )
        return Response(MembershipSerializer(membership).data, status=201 if created else 200)

    # ── DELETE /api/societies/{id}/supervisors/{user_id}/ ─────────────────────
    @action(detail=True, methods=['delete'], url_path=r'supervisors/(?P<user_id>[^/.]+)')
    def remove_supervisor(self, request, pk=None, user_id=None):
        """Remove a Supervisor membership. Director only."""
        if request.user.role != 'DIRECTOR':
            return Response({"error": "Only Directors can remove supervisors."}, status=403)
        society = self.get_object()
        membership = get_object_or_404(Membership, society=society, user_id=user_id, role='SUPERVISOR')
        membership.delete()
        return Response({"message": "Supervisor removed from society."})


# ─── Join with invite code ────────────────────────────────────────────────────

class JoinSocietyView(APIView):
    """
    POST /api/societies/join/
    Body: { "code": "ALTUS-XXXXXX" }
    Any authenticated user can join with a valid code.
    Creates a Membership with is_active=False (pending Chairman approval).
    """
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'society_join'

    def post(self, request):
        code = request.data.get('code', '').strip().upper()
        if not code:
            return Response({"error": "code is required."}, status=400)

        invite = get_object_or_404(InviteCode, code=code)

        if not invite.is_valid:
            return Response(
                {"error": "This invite code is expired, exhausted, or deactivated."},
                status=400
            )

        user = request.user
        society = invite.society
        if society.client_type != 'SOCIETY':
            return Response(
                {"error": "Join codes are restricted to Housing Societies. Use invite-admin for hospitals and offices."},
                status=400,
            )

        # Prevent re-joining
        if Membership.objects.filter(user=user, society=society).exists():
            return Response(
                {"error": f"You already have a membership in {society.name}."},
                status=409
            )

        membership = Membership.objects.create(
            user=user,
            society=society,
            role=invite.role,
            is_active=False,  # pending Chairman approval
        )

        # Increment use counter
        invite.use_count += 1
        invite.save(update_fields=['use_count'])

        return Response({
            "status": "pending",
            "society": society.name,
            "role": membership.role,
            "message": f"Join request submitted to {society.name}. Waiting for Chairman approval."
        }, status=201)


# ─── Site CRUD ────────────────────────────────────────────────────────────────

class SiteViewSet(SocietyScopedMixin, viewsets.ModelViewSet):
    """
    Sites (physical locations) within a society.
    Director: all sites.
    Supervisor/Chairman: sites in their societies.
    Member: read-only, own societies.
    """
    serializer_class = SiteSerializer
    permission_classes = [permissions.IsAuthenticated]
    society_field = 'society'

    def get_queryset(self):
        user = self.request.user
        if user.role == 'DIRECTOR':
            return Site.objects.all()
        society_ids = get_user_society_ids(user)
        return Site.objects.filter(society__in=society_ids)

    def create(self, request, *args, **kwargs):
        if request.user.role not in ('DIRECTOR', 'SUPERVISOR'):
            return Response({"error": "Only Directors and Supervisors can create sites."}, status=403)
        if request.user.role == 'SUPERVISOR':
            society_id = request.data.get('society') or request.data.get('society_id')
            society_ids = [str(s) for s in get_user_society_ids(request.user)]
            if str(society_id) not in society_ids:
                from django.http import Http404
                raise Http404
        return super().create(request, *args, **kwargs)

    def update(self, request, *args, **kwargs):
        if request.user.role not in ('DIRECTOR', 'SUPERVISOR'):
            return Response({"error": "Only Directors and Supervisors can update sites."}, status=403)
        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        self.get_object()
        if request.user.role != 'DIRECTOR':
            return Response({"error": "Only Directors can delete sites."}, status=403)
        return super().destroy(request, *args, **kwargs)


# ─── SocietySettings ─────────────────────────────────────────────────────────

class SocietySettingsViewSet(SocietyScopedMixin, viewsets.ModelViewSet):
    """
    GET/PUT /api/society-settings/{society_id}/
    Director: any society.
    Chairman: own society only.
    Others: 403.
    """
    serializer_class = SocietySettingsSerializer
    permission_classes = [permissions.IsAuthenticated]
    society_field = 'society'

    def get_queryset(self):
        user = self.request.user
        if user.role == 'DIRECTOR':
            return SocietySettings.objects.all()
        society_ids = get_user_society_ids(user)
        return SocietySettings.objects.filter(society__in=society_ids)

    def _check_write_permission(self, request, obj=None):
        user = request.user
        if user.role == 'DIRECTOR':
            return True
        society = obj.society if obj else None
        if society and _user_is_chairman_of(user, society):
            return True
        return False

    def update(self, request, *args, **kwargs):
        obj = self.get_object()
        if not self._check_write_permission(request, obj):
            return Response({"error": "Only Directors or the Chairman can update society settings."}, status=403)
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        return self.update(request, *args, **kwargs)

    def create(self, request, *args, **kwargs):
        return Response({"error": "Settings are created automatically with the society."}, status=405)

    def destroy(self, request, *args, **kwargs):
        return Response({"error": "Society settings cannot be deleted."}, status=405)


class TerminologyView(APIView):
    """
    GET /api/terminology/?client_type=HOSPITAL&lang=en
    Returns the central terminology map for the requested client_type & language,
    or all client types when client_type is omitted.
    """
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        client_type = request.query_params.get('client_type')
        lang = request.query_params.get('lang', 'en')
        if client_type:
            return Response({
                'client_type': client_type.upper(),
                'lang': lang.lower(),
                'terms': get_terms(client_type, lang),
            })
        return Response({'terminology': TERMINOLOGY})


class CostCentreViewSet(SocietyScopedMixin, viewsets.ModelViewSet):
    """
    CRUD for CostCentres (linked to Areas, Posts, and Invoices).
    Cross-client access returns 404 via SocietyScopedMixin.
    """
    queryset = CostCentre.objects.select_related('society')
    serializer_class = CostCentreSerializer
    permission_classes = [permissions.IsAuthenticated, ReadOnlyForAuditor]

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [permissions.IsAuthenticated(), ReadOnlyForAuditor(), (IsOpsUser | IsSocietyChairman)()]
        return [permissions.IsAuthenticated()]


class InvoiceViewSet(SocietyScopedMixin, viewsets.ModelViewSet):
    """
    Billing invoices with PO/CostCentre references and aggregate attendance annexure.
    Accessible to BILLING_CONTACT, CLIENT_ADMIN/CHAIRMAN, AUDITOR (read-only), SUPERVISOR, DIRECTOR.
    Blocked for DEPARTMENT_HEAD, MEMBER, WORKER.
    """
    queryset = Invoice.objects.select_related('society', 'cost_centre')
    serializer_class = InvoiceSerializer

    def get_permissions(self):
        return [permissions.IsAuthenticated(), ReadOnlyForAuditor()]

    def get_queryset(self):
        user = self.request.user
        role = getattr(user, 'role', '')
        if role not in ('DIRECTOR', 'SUPERVISOR', 'CHAIRMAN', 'CLIENT_ADMIN', 'BILLING_CONTACT', 'AUDITOR'):
            return Invoice.objects.none()
        return super().get_queryset()

    def create(self, request, *args, **kwargs):
        role = getattr(request.user, 'role', '')
        if role not in ('DIRECTOR', 'SUPERVISOR'):
            return Response({'error': 'Only Ops can issue invoices.'}, status=403)
        return super().create(request, *args, **kwargs)


class ClientGroupRollupView(APIView):
    """
    GET /api/client-groups/rollup/
    Returns multi-site / multi-client rollup for ClientGroup admins or Directors.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        role = getattr(user, 'role', '')
        if role == 'DIRECTOR':
            groups = ClientGroup.objects.prefetch_related('societies__sites').all()
        else:
            groups = ClientGroup.objects.filter(admins=user, is_active=True).prefetch_related('societies__sites')
        data = []
        for g in groups:
            socs = g.societies.filter(is_active=True)
            data.append({
                'id': str(g.id),
                'name': g.name,
                'clients': [
                    {
                        'id': str(s.id),
                        'name': s.name,
                        'client_type': s.client_type,
                        'site_count': s.sites.filter(is_active=True).count(),
                    }
                    for s in socs
                ],
            })
        return Response({'groups': data})


class MonthlyReportView(APIView):
    """
    GET /api/reports/monthly/?society=<id>&month=YYYY-MM&format=json|pdf
    Client-type-tailored monthly report with attendance annexure and PDF export.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        role = getattr(user, 'role', '')
        if role == 'WORKER':
            return Response({'error': 'Workers cannot access monthly client reports.'}, status=403)

        soc_id = request.query_params.get('society') or request.headers.get('X-Society-ID')
        if role == 'DIRECTOR':
            society = get_object_or_404(Society, id=soc_id) if soc_id else Society.objects.first()
        else:
            soc_ids = [str(s) for s in get_user_society_ids(user)]
            if soc_id:
                if str(soc_id) not in soc_ids:
                    raise Http404
                society = get_object_or_404(Society, id=soc_id)
            else:
                society = Society.objects.filter(id__in=soc_ids).first()
        if not society:
            raise Http404

        month_str = request.query_params.get('month', '')
        try:
            year, month = [int(x) for x in month_str.split('-')]
        except Exception:
            today = timezone.localdate()
            year, month = today.year, today.month

        report = build_monthly_report(society, year, month)
        fmt = request.query_params.get('format', 'json').lower()
        if fmt == 'pdf':
            pdf_bytes = render_monthly_report_pdf(report)
            resp = HttpResponse(pdf_bytes, content_type='application/pdf')
            resp['Content-Disposition'] = f'attachment; filename="altsan-report-{year}-{month:02d}.pdf"'
            return resp
        return Response(report)

