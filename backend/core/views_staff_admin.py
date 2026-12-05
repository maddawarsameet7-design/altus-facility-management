from datetime import timedelta
from django.conf import settings
from django.contrib.auth import get_user_model
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .capabilities import get_effective_staff_role, has_capability, require_maker_approver
from .models import (
    Announcement,
    ApprovalRequest,
    AuditLog,
    BreachRecord,
    Complaint,
    DailyRoster,
    Incident,
    Invoice,
    OrganisationSettings,
    OutOfOfficeDelegation,
    PayrollRun,
    PrivacyDataRequest,
    SOPAcknowledgement,
    SOPDocument,
    Society,
    StaffProfile,
    StaffTask,
    SupportViewAsSession,
)
from .permissions import IsStaffUser, require_capability
from .staff_auth import get_client_ip

User = get_user_model()


def _log_admin_event(request, action, category='OPERATIONS', object_type='', object_id='', reason='', details=None):
    AuditLog.objects.create(
        actor=request.user,
        action=action,
        category=category,
        object_type=object_type,
        object_id=str(object_id) if object_id else '',
        reason=reason,
        ip_address=get_client_ip(request),
        user_agent=(request.META.get('HTTP_USER_AGENT') or '')[:255],
        changes=details or {},
    )


class StaffApprovalsInboxView(APIView):
    """
    Aggregates pending ApprovalRequests plus PayrollRun / Invoice drafts
    (only when STAFF_PAYROLL_ENABLED / STAFF_INVOICES_ENABLED are True).
    """
    permission_classes = [IsStaffUser]

    def get(self, request):
        eff = get_effective_staff_role(request.user)
        if eff not in ('SUPER_ADMIN', 'FINANCE', 'HR_PAYROLL', 'AUDITOR'):
            return Response({'detail': 'Insufficient capability.'}, status=status.HTTP_403_FORBIDDEN)

        items = [
            {
                'kind': 'APPROVAL_REQUEST',
                'id': str(a.id),
                'approval_type': a.approval_type,
                'reason': a.reason,
                'status': a.status,
                'requested_by': a.requested_by.username,
                'created_at': a.created_at,
            }
            for a in ApprovalRequest.objects.select_related('requested_by').filter(status='PENDING')[:50]
        ]

        if getattr(settings, 'STAFF_PAYROLL_ENABLED', False) and has_capability(request.user, 'payroll.approve'):
            for pr in PayrollRun.objects.select_related('prepared_by').filter(status='DRAFT')[:25]:
                items.append({
                    'kind': 'PAYROLL_RUN',
                    'id': str(pr.id),
                    'approval_type': 'PAYROLL',
                    'reason': f"Payroll {pr.period_start}..{pr.period_end} (₹{pr.total_gross_amount})",
                    'status': pr.status,
                    'requested_by': pr.prepared_by.username if pr.prepared_by else None,
                    'created_at': pr.created_at,
                })

        if getattr(settings, 'STAFF_INVOICES_ENABLED', False) and has_capability(request.user, 'invoices.approve'):
            for inv in Invoice.objects.select_related('prepared_by', 'society').filter(status='DRAFT')[:25]:
                items.append({
                    'kind': 'INVOICE',
                    'id': str(inv.id),
                    'approval_type': 'INVOICE',
                    'reason': f"{inv.invoice_number} for {inv.society.name} (₹{inv.total_amount})",
                    'status': inv.status,
                    'requested_by': inv.prepared_by.username if inv.prepared_by else None,
                    'created_at': inv.created_at,
                })

        return Response({'results': items})

    def post(self, request):
        approval_type = (request.data.get('approval_type') or '').strip()
        reason = (request.data.get('reason') or '').strip()
        if approval_type not in {c[0] for c in ApprovalRequest.TYPE_CHOICES} or len(reason) < 5:
            return Response({'detail': 'Valid approval_type and reason (>=5 chars) required.'}, status=status.HTTP_400_BAD_REQUEST)

        req = ApprovalRequest.objects.create(
            approval_type=approval_type,
            target_model=(request.data.get('target_model') or '').strip(),
            target_id=str(request.data.get('target_id') or ''),
            payload=request.data.get('payload') or {},
            reason=reason,
            requested_by=request.user,
        )
        _log_admin_event(request, 'STAFF_APPROVAL_REQUESTED', category='SECURITY', object_type='ApprovalRequest', object_id=req.id, reason=reason)
        return Response({'id': str(req.id), 'status': req.status}, status=status.HTTP_201_CREATED)


class StaffApprovalDecideView(APIView):
    """Approves or rejects an ApprovalRequest enforcing maker-approver separation."""
    permission_classes = [IsStaffUser, require_capability('staff.manage')]

    def post(self, request, pk):
        req = get_object_or_404(ApprovalRequest, pk=pk)
        if req.status != 'PENDING':
            return Response({'detail': 'Request already decided.'}, status=status.HTTP_400_BAD_REQUEST)
        decision = (request.data.get('decision') or '').strip().upper()
        if decision not in ('APPROVED', 'REJECTED'):
            return Response({'detail': 'decision must be APPROVED or REJECTED.'}, status=status.HTTP_400_BAD_REQUEST)
        require_maker_approver(req.requested_by, request.user)
        req.status = decision
        req.reviewed_by = request.user
        req.reviewed_at = timezone.now()
        req.save(update_fields=['status', 'reviewed_by', 'reviewed_at'])
        _log_admin_event(request, f'STAFF_APPROVAL_{decision}', category='SECURITY', object_type='ApprovalRequest', object_id=req.id)
        return Response({'id': str(req.id), 'status': req.status, 'reviewed_by': request.user.username})


class StaffRiskCentreView(APIView):
    """Security risk signals aggregated from StaffProfile and AuditLog."""
    permission_classes = [IsStaffUser]

    def get(self, request):
        if not (has_capability(request.user, 'staff.manage') or has_capability(request.user, 'audit.view_all')):
            return Response({'detail': 'Insufficient capability.'}, status=status.HTTP_403_FORBIDDEN)
        now = timezone.now()
        last_24h = now - timedelta(hours=24)
        dormant_cutoff = now - timedelta(days=30)

        failed_logins_24h = AuditLog.objects.filter(
            action__in=['STAFF_LOGIN_FAILED', 'STAFF_MFA_VERIFY_FAILED'], created_at__gte=last_24h
        ).count()
        without_mfa = StaffProfile.objects.filter(status='ACTIVE', mfa_enrolled=False).count()
        locked_accounts = StaffProfile.objects.filter(status='ACTIVE', mfa_locked_until__gt=now).count()
        dormant_accounts = StaffProfile.objects.filter(
            status='ACTIVE', user__is_active=True
        ).filter(Q(user__last_login__isnull=True) | Q(user__last_login__lt=dormant_cutoff)).count()

        reveals_by_staff = list(
            AuditLog.objects.filter(action='STAFF_PII_REVEAL', actor__isnull=False)
            .values('actor__username')
            .annotate(count=Count('id'))
            .order_by('-count')[:10]
        )
        large_exports = AuditLog.objects.filter(action='AUDIT_LOG_EXPORTED', created_at__gte=last_24h).count()
        off_hours_logins = AuditLog.objects.filter(
            action='STAFF_LOGIN', created_at__gte=last_24h, created_at__hour__lt=5
        ).count()
        recent_risk_events = [
            {
                'id': str(a.id),
                'created_at': a.created_at,
                'action': a.action,
                'actor': a.actor.username if a.actor else None,
                'ip_address': a.ip_address,
            }
            for a in AuditLog.objects.select_related('actor').filter(
                category__in=['SECURITY', 'DATA_ACCESS', 'AUTH']
            ).order_by('-created_at')[:30]
        ]
        return Response({
            'failed_logins_24h': failed_logins_24h,
            'accounts_without_mfa': without_mfa,
            'locked_accounts': locked_accounts,
            'dormant_accounts': dormant_accounts,
            'large_exports_24h': large_exports,
            'off_hours_logins_24h': off_hours_logins,
            'reveals_by_staff': reveals_by_staff,
            'drilldown': recent_risk_events,
        })


class StaffBusinessDashboardView(APIView):
    """
    Business KPIs & documented client health score formula:
    health_score = clamp(0, 100, 100 - (1 - fill_rate)*40 - no_show_rate*30 - open_complaints*5)
    """
    permission_classes = [IsStaffUser, require_capability('contracts.view')]

    def get(self, request):
        today = timezone.localdate()
        last_30 = today - timedelta(days=30)
        roster_30 = DailyRoster.objects.filter(date__gte=last_30, date__lte=today)
        total_slots = roster_30.count()
        filled_slots = roster_30.filter(status__in=['PRESENT', 'COVERED', 'COMPLETED', 'SCHEDULED'], worker__isnull=False).count()
        no_shows = roster_30.filter(status='ABSENT').count()

        fill_rate = round((filled_slots / total_slots), 4) if total_slots else 1.0
        no_show_rate = round((no_shows / total_slots), 4) if total_slots else 0.0

        total_complaints = Complaint.objects.count()
        resolved_complaints = Complaint.objects.filter(status__in=['RESOLVED', 'CLOSED']).count()
        sla_pct = round((resolved_complaints / total_complaints) * 100, 1) if total_complaints else 100.0

        client_scores = []
        for soc in Society.objects.filter(is_active=True)[:50]:
            s_total = roster_30.filter(society=soc).count()
            s_filled = roster_30.filter(society=soc, worker__isnull=False).exclude(status__in=['UNFILLED', 'ABSENT']).count()
            s_noshow = roster_30.filter(society=soc, status='ABSENT').count()
            s_open_comp = Complaint.objects.filter(society=soc, status__in=['OPEN', 'IN_PROGRESS']).count()
            s_fill = (s_filled / s_total) if s_total else 1.0
            s_ns = (s_noshow / s_total) if s_total else 0.0
            score = max(0.0, min(100.0, round(100.0 - (1.0 - s_fill) * 40.0 - s_ns * 30.0 - s_open_comp * 5.0, 1)))
            client_scores.append({
                'society_id': str(soc.id),
                'name': soc.name,
                'client_type': soc.client_type,
                'health_score': score,
                'open_complaints': s_open_comp,
            })

        return Response({
            'fill_rate_pct': round(fill_rate * 100, 1),
            'no_show_rate_pct': round(no_show_rate * 100, 1),
            'complaint_sla_pct': sla_pct,
            'contracts_due_60d': Society.objects.filter(
                is_active=True, renewal_date__isnull=False, renewal_date__lte=today + timedelta(days=60)
            ).count(),
            'health_formula': '100 - (1 - fill_rate)*40 - no_show_rate*30 - open_complaints*5 (clamped 0..100)',
            'client_health': client_scores,
        })


class StaffIncidentCommandView(APIView):
    """Creates and lists Incidents (with auto-created ChatChannel & StaffTask)."""
    permission_classes = [IsStaffUser, require_capability('incidents.manage')]

    def get(self, request):
        return Response({
            'results': [
                {
                    'id': str(i.id),
                    'title': i.title,
                    'severity': i.severity,
                    'status': i.status,
                    'chat_channel_id': str(i.chat_channel_id) if i.chat_channel_id else None,
                    'timeline': i.timeline,
                    'post_incident_review': i.post_incident_review,
                    'created_at': i.created_at,
                }
                for i in Incident.objects.all()[:50]
            ]
        })

    def post(self, request):
        title = (request.data.get('title') or '').strip()
        severity = (request.data.get('severity') or 'SEV2').strip()
        if not title:
            return Response({'detail': 'title is required.'}, status=status.HTTP_400_BAD_REQUEST)

        now = timezone.now()
        channel_id = None
        try:
            from .models import ChatChannel, ChannelMember
            ch = ChatChannel.objects.create(
                channel_type='INCIDENT',
                name=f"inc-{title[:40]}",
                created_by=request.user,
            )
            ChannelMember.objects.create(channel=ch, user=request.user, role='ADMIN')
            channel_id = ch.id
        except Exception:
            channel_id = None

        inc = Incident.objects.create(
            title=title,
            severity=severity,
            status='OPEN',
            chat_channel_id=channel_id,
            timeline=[{'at': now.isoformat(), 'actor': request.user.username, 'event': 'Incident opened'}],
            created_by=request.user,
        )
        StaffTask.objects.create(
            task_type='INCIDENT_RESPONSE',
            title=f"[{severity}] Incident: {title}",
            priority='CRITICAL' if severity == 'SEV1' else 'HIGH',
            source_model='Incident',
            source_id=str(inc.id),
            owner_role='OPS_MANAGER',
            due_at=now + timedelta(minutes=30),
            sla_minutes=30,
            created_by=request.user,
        )
        _log_admin_event(request, 'STAFF_INCIDENT_CREATED', category='OPERATIONS', object_type='Incident', object_id=inc.id)
        return Response({'id': str(inc.id), 'title': inc.title, 'chat_channel_id': str(channel_id) if channel_id else None}, status=status.HTTP_201_CREATED)


class StaffIncidentReviewView(APIView):
    """Appends timeline update or saves post-incident review."""
    permission_classes = [IsStaffUser, require_capability('incidents.manage')]

    def post(self, request, pk):
        inc = get_object_or_404(Incident, pk=pk)
        now = timezone.now()
        timeline = list(inc.timeline or [])
        if request.data.get('timeline_note'):
            timeline.append({'at': now.isoformat(), 'actor': request.user.username, 'event': request.data['timeline_note']})
            inc.timeline = timeline
        if request.data.get('status') in ('OPEN', 'MITIGATED', 'RESOLVED'):
            inc.status = request.data['status']
            if inc.status == 'RESOLVED':
                inc.resolved_at = now
        if request.data.get('post_incident_review'):
            inc.post_incident_review = request.data['post_incident_review']
        inc.save()
        _log_admin_event(request, 'STAFF_INCIDENT_UPDATED', category='OPERATIONS', object_type='Incident', object_id=inc.id)
        return Response({'id': str(inc.id), 'status': inc.status, 'timeline': inc.timeline, 'post_incident_review': inc.post_incident_review})


class StaffPrivacyCentreView(APIView):
    """Manages privacy DSAR requests, breach records, and retention configuration status."""
    permission_classes = [IsStaffUser, require_capability('privacy.manage')]

    def get(self, request):
        return Response({
            'retention_days': getattr(settings, 'STAFF_CHAT_RETENTION_DAYS', 365),
            'data_requests': [
                {
                    'id': str(d.id),
                    'requester_ref': d.requester_ref,
                    'request_type': d.request_type,
                    'status': d.status,
                    'due_date': d.due_date,
                }
                for d in PrivacyDataRequest.objects.order_by('due_date')[:50]
            ],
            'breaches': [
                {
                    'id': str(b.id),
                    'title': b.title,
                    'severity': b.severity,
                    'status': b.status,
                    'created_at': b.created_at,
                }
                for b in BreachRecord.objects.order_by('-created_at')[:50]
            ],
        })

    def post(self, request):
        kind = request.data.get('kind', 'data_request')
        if kind == 'breach':
            b = BreachRecord.objects.create(
                title=request.data['title'],
                severity=request.data.get('severity', 'HIGH'),
                summary=request.data.get('summary', ''),
                reported_by=request.user,
            )
            _log_admin_event(request, 'STAFF_BREACH_LOGGED', category='SECURITY', object_type='BreachRecord', object_id=b.id)
            return Response({'id': str(b.id)}, status=status.HTTP_201_CREATED)

        dr = PrivacyDataRequest.objects.create(
            requester_ref=request.data['requester_ref'],
            request_type=request.data.get('request_type', 'ACCESS'),
            due_date=request.data['due_date'],
            notes=request.data.get('notes', ''),
            handled_by=request.user,
        )
        _log_admin_event(request, 'STAFF_PRIVACY_REQUEST_CREATED', category='DATA_ACCESS', object_type='PrivacyDataRequest', object_id=dr.id)
        return Response({'id': str(dr.id)}, status=status.HTTP_201_CREATED)


class StaffOrgSettingsView(APIView):
    """Reads and updates OrganisationSettings with AuditLog trail."""
    permission_classes = [IsStaffUser, require_capability('org.manage')]

    def get(self, request):
        obj, _ = OrganisationSettings.objects.get_or_create(defaults={'complaint_sla_hours': 24})
        return Response({
            'complaint_sla_hours': obj.complaint_sla_hours,
            'working_hours': obj.working_hours,
            'holiday_calendar': obj.holiday_calendar,
            'escalation_chain': obj.escalation_chain,
            'notification_rules': obj.notification_rules,
            'updated_at': obj.updated_at,
        })

    def patch(self, request):
        obj, _ = OrganisationSettings.objects.get_or_create(defaults={'complaint_sla_hours': 24})
        updated = []
        for field in ('complaint_sla_hours', 'working_hours', 'holiday_calendar', 'escalation_chain', 'notification_rules'):
            if field in request.data:
                setattr(obj, field, request.data[field])
                updated.append(field)
        obj.updated_by = request.user
        obj.save()
        _log_admin_event(request, 'STAFF_ORG_SETTINGS_UPDATED', category='SYSTEM', object_type='OrganisationSettings', object_id=obj.id, details={'updated': updated})
        return Response({'updated': updated, 'complaint_sla_hours': obj.complaint_sla_hours})


class StaffSOPLibraryView(APIView):
    permission_classes = [IsStaffUser]

    def get(self, request):
        acked = set(
            str(s) for s in SOPAcknowledgement.objects.filter(user=request.user).values_list('sop_id', flat=True)
        )
        return Response({
            'sops': [
                {
                    'id': str(s.id),
                    'title': s.title,
                    'version': s.version,
                    'owner_role': s.owner_role,
                    'acknowledged': str(s.id) in acked,
                }
                for s in SOPDocument.objects.filter(is_active=True).order_by('-created_at')
            ],
            'announcements': [
                {'id': str(a.id), 'title': a.title, 'body': a.body, 'created_at': a.created_at}
                for a in Announcement.objects.all()[:20]
            ],
        })

    def post(self, request):
        if request.data.get('action') == 'acknowledge':
            sop = get_object_or_404(SOPDocument, pk=request.data.get('sop_id'))
            SOPAcknowledgement.objects.get_or_create(sop=sop, user=request.user)
            _log_admin_event(request, 'STAFF_SOP_ACKNOWLEDGED', category='OPERATIONS', object_type='SOPDocument', object_id=sop.id)
            return Response({'acknowledged': True})

        if not has_capability(request.user, 'sop.manage'):
            return Response({'detail': 'Insufficient capability.'}, status=status.HTTP_403_FORBIDDEN)

        if request.data.get('kind') == 'announcement':
            ann = Announcement.objects.create(
                title=request.data['title'],
                body=request.data['body'],
                target_roles=request.data.get('target_roles', []),
                created_by=request.user,
            )
            return Response({'id': str(ann.id)}, status=status.HTTP_201_CREATED)

        sop = SOPDocument.objects.create(
            title=request.data['title'],
            version=request.data.get('version', '1.0'),
            content=request.data['content'],
            owner_role=request.data.get('owner_role', 'OPS_MANAGER'),
            created_by=request.user,
        )
        return Response({'id': str(sop.id)}, status=status.HTTP_201_CREATED)


class StaffDelegationView(APIView):
    """Out-of-office delegation for approvals and tasks."""
    permission_classes = [IsStaffUser]

    def get(self, request):
        rows = OutOfOfficeDelegation.objects.select_related('delegator', 'deputy').filter(
            Q(delegator=request.user) | Q(deputy=request.user)
        )
        return Response({
            'results': [
                {
                    'id': str(d.id),
                    'delegator': d.delegator.username,
                    'deputy': d.deputy.username,
                    'start_date': d.start_date,
                    'end_date': d.end_date,
                    'is_active': d.is_active,
                }
                for d in rows
            ]
        })

    def post(self, request):
        deputy = get_object_or_404(User, pk=request.data.get('deputy_id'))
        if not hasattr(deputy, 'staff_profile') or deputy.staff_profile.status != 'ACTIVE':
            return Response({'detail': 'Deputy must be an active staff user.'}, status=status.HTTP_400_BAD_REQUEST)
        d = OutOfOfficeDelegation.objects.create(
            delegator=request.user,
            deputy=deputy,
            start_date=request.data['start_date'],
            end_date=request.data['end_date'],
        )
        _log_admin_event(request, 'STAFF_OOO_DELEGATION_CREATED', category='STAFF', object_type='OutOfOfficeDelegation', object_id=d.id)
        return Response({'id': str(d.id)}, status=status.HTTP_201_CREATED)


class StaffSupportViewAsView(APIView):
    """
    Read-only, ticket-referenced, 30-minute support view-as session.
    Never allows writes; rejects expired sessions.
    """
    permission_classes = [IsStaffUser, require_capability('support.view_as')]

    def post(self, request, pk=None):
        if pk is not None:
            return Response({'detail': 'Support view-as is strictly read-only.'}, status=status.HTTP_403_FORBIDDEN)
        ticket_ref = (request.data.get('ticket_ref') or '').strip()
        society_id = request.data.get('society_id')
        if len(ticket_ref) < 3 or not society_id:
            return Response({'detail': 'ticket_ref and society_id are required.'}, status=status.HTTP_400_BAD_REQUEST)

        society = get_object_or_404(Society, pk=society_id)
        now = timezone.now()
        sess = SupportViewAsSession.objects.create(
            staff_user=request.user,
            target_society=society,
            ticket_ref=ticket_ref,
            expires_at=now + timedelta(minutes=30),
        )
        _log_admin_event(
            request, 'STAFF_VIEW_AS_STARTED', category='DATA_ACCESS',
            object_type='Society', object_id=society.id, reason=f"Ticket {ticket_ref}"
        )
        return Response({
            'session_id': str(sess.id),
            'society_name': society.name,
            'ticket_ref': ticket_ref,
            'expires_at': sess.expires_at,
            'read_only': True,
        }, status=status.HTTP_201_CREATED)

    def get(self, request, pk=None):
        if not pk:
            return Response({'detail': 'session_id required.'}, status=status.HTTP_400_BAD_REQUEST)
        sess = get_object_or_404(SupportViewAsSession, pk=pk, staff_user=request.user)
        if sess.ended_at is not None or sess.expires_at <= timezone.now():
            return Response({'detail': 'Support view-as session expired.'}, status=status.HTTP_403_FORBIDDEN)
        soc = sess.target_society
        return Response({
            'read_only': True,
            'ticket_ref': sess.ticket_ref,
            'society': {'id': str(soc.id), 'name': soc.name, 'client_type': soc.client_type},
            'recent_complaints': list(Complaint.objects.filter(society=soc).values('id', 'description', 'status', 'priority')[:10]),
        })

    def put(self, request, pk=None):
        return Response({'detail': 'Support view-as is strictly read-only.'}, status=status.HTTP_403_FORBIDDEN)

    def patch(self, request, pk=None):
        return Response({'detail': 'Support view-as is strictly read-only.'}, status=status.HTTP_403_FORBIDDEN)

    def delete(self, request, pk=None):
        return Response({'detail': 'Support view-as is strictly read-only.'}, status=status.HTTP_403_FORBIDDEN)

