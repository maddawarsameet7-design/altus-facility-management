from datetime import timedelta
from django.contrib.auth import authenticate, get_user_model
from django.core.signing import BadSignature, SignatureExpired
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .capabilities import get_effective_staff_role, has_capability, require_maker_approver
from .models import (
    AuditLog, BreakGlassGrant, Invoice, Notification, Society, StaffProfile, StaffSession, WorkerProfile
)
from .permissions import IsStaffConsoleEnabled, IsStaffIPAllowed, IsStaffUser, require_capability
from .staff_auth import (
    generate_recovery_codes,
    generate_totp_secret,
    get_client_ip,
    get_totp_uri,
    issue_staff_tokens,
    make_mfa_challenge_token,
    parse_mfa_challenge_token,
    verify_and_consume_recovery_code,
    verify_totp,
)
from .throttles import LoginIPThrottle, LoginUserIPThrottle, LoginUsernameThrottle

User = get_user_model()


def _log_staff_event(request, actor, action, category='AUTH', object_type='', object_id='', field_name='', reason='', details=None):
    ua = (request.META.get('HTTP_USER_AGENT') or '')[:500]
    AuditLog.objects.create(
        actor=actor,
        action=action,
        category=category,
        object_type=object_type,
        object_id=str(object_id) if object_id else '',
        field_name=field_name,
        reason=reason,
        ip_address=get_client_ip(request),
        user_agent=ua,
        details=details or {},
    )


def _serialize_staff_user(user):
    profile = getattr(user, 'staff_profile', None)
    return {
        'id': str(user.id),
        'username': user.username,
        'email': user.email,
        'full_name': user.full_name,
        'role': user.role,
        'staff_role': profile.staff_role if profile else None,
        'effective_staff_role': get_effective_staff_role(user),
        'department': profile.department if profile else '',
        'status': profile.status if profile else None,
        'mfa_enrolled': profile.mfa_enrolled if profile else False,
    }


class StaffLoginView(APIView):
    """
    Step 1 of staff authentication: validates password and active StaffProfile,
    then returns a short-lived signed MFA challenge token (never a JWT).
    """
    permission_classes = [permissions.AllowAny, IsStaffConsoleEnabled]
    throttle_classes = [LoginUserIPThrottle, LoginIPThrottle, LoginUsernameThrottle]

    def post(self, request):
        username = (request.data.get('username') or '').strip()
        email = (request.data.get('email') or '').strip()
        password = request.data.get('password') or ''

        if not username and email:
            matched = User.objects.filter(email__iexact=email).first()
            if matched:
                username = matched.username

        if not username or not password:
            return Response(
                {'detail': 'Username and password are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = authenticate(request, username=username, password=password)
        if user is None or not user.is_active:
            _log_staff_event(
                request, None, 'STAFF_LOGIN_FAILED',
                category='AUTH', details={'username': username}
            )
            return Response(
                {'detail': 'Invalid credentials.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        profile = getattr(user, 'staff_profile', None)
        if user.role not in ('STAFF', 'DIRECTOR') or profile is None:
            _log_staff_event(
                request, user, 'STAFF_LOGIN_REJECTED_NON_STAFF',
                category='AUTH', object_type='User', object_id=user.id
            )
            return Response(
                {'detail': 'Invalid credentials.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if profile.status != 'ACTIVE':
            _log_staff_event(
                request, user, 'STAFF_LOGIN_REJECTED_DISABLED',
                category='AUTH', object_type='StaffProfile', object_id=profile.id
            )
            return Response(
                {'detail': 'Staff account is disabled.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        challenge_token = make_mfa_challenge_token(user)
        return Response({
            'mfa_required': True,
            'mfa_enrolled': profile.mfa_enrolled,
            'challenge_token': challenge_token,
            'staff_role': profile.staff_role,
        })


class StaffMFAEnrollView(APIView):
    """
    Enrolls TOTP MFA for a staff user who has not yet enrolled.
    - POST {challenge_token} -> generates secret and returns otpauth_uri + secret (one-time).
    - POST {challenge_token, code} -> verifies first TOTP code, stores hashed recovery codes,
      marks mfa_enrolled=True, and issues MFA-verified JWT tokens.
    """
    permission_classes = [permissions.AllowAny, IsStaffConsoleEnabled]
    throttle_classes = [LoginUserIPThrottle, LoginIPThrottle]

    def post(self, request):
        challenge_token = (request.data.get('challenge_token') or '').strip()
        code = (request.data.get('code') or '').strip()

        if not challenge_token:
            return Response({'detail': 'challenge_token is required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            user_id = parse_mfa_challenge_token(challenge_token)
        except (BadSignature, SignatureExpired):
            return Response({'detail': 'MFA challenge expired or invalid.'}, status=status.HTTP_401_UNAUTHORIZED)

        user = User.objects.select_related('staff_profile').filter(id=user_id, is_active=True).first()
        profile = getattr(user, 'staff_profile', None) if user else None
        if not user or not profile or profile.status != 'ACTIVE':
            return Response({'detail': 'Staff account unavailable.'}, status=status.HTTP_403_FORBIDDEN)

        if profile.mfa_enrolled:
            return Response({'detail': 'MFA is already enrolled.'}, status=status.HTTP_400_BAD_REQUEST)

        if not code:
            if not profile.totp_secret:
                profile.totp_secret = generate_totp_secret()
                profile.save(update_fields=['totp_secret', 'updated_at'])
            uri = get_totp_uri(profile.totp_secret, user.email or user.username)
            return Response({
                'otpauth_uri': uri,
                'secret': profile.totp_secret,
            })

        if not profile.totp_secret or not verify_totp(profile.totp_secret, code):
            _log_staff_event(
                request, user, 'STAFF_MFA_ENROLL_FAILED',
                category='AUTH', object_type='StaffProfile', object_id=profile.id
            )
            return Response({'detail': 'Invalid TOTP verification code.'}, status=status.HTTP_401_UNAUTHORIZED)

        plain_codes, hashed_codes = generate_recovery_codes()
        profile.recovery_codes_hashed = hashed_codes
        profile.mfa_enrolled = True
        profile.save(update_fields=['recovery_codes_hashed', 'mfa_enrolled', 'updated_at'])

        _log_staff_event(
            request, user, 'STAFF_MFA_ENROLLED',
            category='AUTH', object_type='StaffProfile', object_id=profile.id
        )
        tokens = issue_staff_tokens(user, request)
        return Response({
            **tokens,
            'recovery_codes': plain_codes,
            'user': _serialize_staff_user(user),
        })


class StaffMFAVerifyView(APIView):
    """
    Step 2 of staff authentication: verifies TOTP or recovery code against
    an enrolled StaffProfile and issues MFA-verified JWT tokens + StaffSession.
    """
    permission_classes = [permissions.AllowAny, IsStaffConsoleEnabled]
    throttle_classes = [LoginUserIPThrottle, LoginIPThrottle]

    def post(self, request):
        challenge_token = (request.data.get('challenge_token') or '').strip()
        code = (request.data.get('code') or '').strip()

        if not challenge_token or not code:
            return Response(
                {'detail': 'challenge_token and code are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user_id = parse_mfa_challenge_token(challenge_token)
        except (BadSignature, SignatureExpired):
            return Response({'detail': 'MFA challenge expired or invalid.'}, status=status.HTTP_401_UNAUTHORIZED)

        user = User.objects.select_related('staff_profile').filter(id=user_id, is_active=True).first()
        profile = getattr(user, 'staff_profile', None) if user else None
        if not user or not profile or profile.status != 'ACTIVE':
            return Response({'detail': 'Staff account unavailable.'}, status=status.HTTP_403_FORBIDDEN)

        if not profile.mfa_enrolled or not profile.totp_secret:
            return Response({'detail': 'MFA enrollment is required first.'}, status=status.HTTP_400_BAD_REQUEST)

        used_recovery = False
        valid = verify_totp(profile.totp_secret, code)
        if not valid:
            valid = verify_and_consume_recovery_code(profile, code)
            used_recovery = valid

        if not valid:
            _log_staff_event(
                request, user, 'STAFF_MFA_VERIFY_FAILED',
                category='AUTH', object_type='StaffProfile', object_id=profile.id
            )
            return Response({'detail': 'Invalid authentication code.'}, status=status.HTTP_401_UNAUTHORIZED)

        if used_recovery:
            _log_staff_event(
                request, user, 'STAFF_RECOVERY_CODE_USED',
                category='AUTH', object_type='StaffProfile', object_id=profile.id
            )

        tokens = issue_staff_tokens(user, request)
        return Response({
            **tokens,
            'user': _serialize_staff_user(user),
        })


class StaffSessionListView(APIView):
    """Lists active staff sessions for the current user (or all users for staff.manage)."""
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser]

    def get(self, request):
        now = timezone.now()
        qs = StaffSession.objects.select_related('user').filter(
            revoked_at__isnull=True,
            expires_at__gt=now,
        )
        if request.query_params.get('all') == '1' and has_capability(request.user, 'staff.manage'):
            pass
        else:
            qs = qs.filter(user=request.user)

        rows = [
            {
                'id': str(s.id),
                'jti': s.jti,
                'user_id': str(s.user_id),
                'username': s.user.username,
                'ip_address': s.ip_address,
                'user_agent': s.user_agent,
                'created_at': s.created_at,
                'last_seen_at': s.last_seen_at,
                'expires_at': s.expires_at,
            }
            for s in qs.order_by('-last_seen_at')[:100]
        ]
        return Response({'results': rows})


class StaffRevokeAllSessionsView(APIView):
    """Revokes all active sessions for the current staff user (or target user_id with staff.manage)."""
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser]

    def post(self, request):
        target_user_id = request.data.get('user_id')
        target_user = request.user
        if target_user_id and str(target_user_id) != str(request.user.id):
            if not has_capability(request.user, 'staff.manage'):
                return Response({'detail': 'Insufficient capability.'}, status=status.HTTP_403_FORBIDDEN)
            target_user = User.objects.filter(id=target_user_id).first()
            if not target_user:
                return Response({'detail': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)

        now = timezone.now()
        revoked_count = StaffSession.objects.filter(
            user=target_user,
            revoked_at__isnull=True,
        ).update(revoked_at=now)

        _log_staff_event(
            request,
            request.user,
            'STAFF_SESSIONS_REVOKED',
            category='AUTH',
            object_type='User',
            object_id=target_user.id,
            details={'revoked_count': revoked_count},
        )
        return Response({'revoked_count': revoked_count})


class StaffWorkerRevealView(APIView):
    """
    Reveals a single masked PII/bank field for a worker after verifying
    capability and a mandatory typed reason, rate-limited and logged to AuditLog.
    """
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'staff_reveal'

    PII_FIELDS = {'phone', 'id_document_url', 'profile_photo_url'}
    BANK_FIELDS = {'bank_account_number', 'bank_ifsc', 'compensation_rate'}

    def post(self, request, pk):
        field = (request.data.get('field') or '').strip()
        reason = (request.data.get('reason') or '').strip()

        if field not in (self.PII_FIELDS | self.BANK_FIELDS):
            return Response({'detail': 'Invalid field requested.'}, status=status.HTTP_400_BAD_REQUEST)
        if len(reason) < 5:
            return Response(
                {'detail': 'A reason of at least 5 characters is required to reveal sensitive data.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        required_cap = 'workers.reveal_bank' if field in self.BANK_FIELDS else 'workers.reveal_pii'
        if not has_capability(request.user, required_cap):
            return Response({'detail': 'Insufficient capability.'}, status=status.HTTP_403_FORBIDDEN)

        worker = get_object_or_404(WorkerProfile, pk=pk)

        if field == 'phone':
            value = worker.phone or ''
        elif field == 'bank_account_number':
            value = worker.bank_account_number or ''
        elif field == 'bank_ifsc':
            value = worker.bank_ifsc or ''
        elif field == 'compensation_rate':
            value = str(worker.compensation_rate)
        elif field == 'id_document_url':
            value = worker.id_document.url if worker.id_document else ''
        elif field == 'profile_photo_url':
            value = worker.profile_photo.url if worker.profile_photo else ''
        else:
            value = ''

        _log_staff_event(
            request,
            request.user,
            'STAFF_PII_REVEAL',
            category='DATA_ACCESS',
            object_type='WorkerProfile',
            object_id=worker.id,
            field_name=field,
            reason=reason,
        )
        return Response({
            'worker_id': str(worker.id),
            'field': field,
            'value': value,
        })


class BreakGlassGrantView(APIView):
    """
    SUPER_ADMIN-only time-limited (max 4 hours) elevated role grant with mandatory reason.
    Notifies all active SUPER_ADMIN users in-app and logs to AuditLog.
    """
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser, require_capability('staff.manage')]

    def get(self, request):
        grants = BreakGlassGrant.objects.select_related('grantee', 'granted_by').order_by('-created_at')[:50]
        return Response({
            'results': [
                {
                    'id': str(g.id),
                    'grantee_id': str(g.grantee_id),
                    'grantee_username': g.grantee.username,
                    'granted_by_username': g.granted_by.username,
                    'granted_role': g.granted_role,
                    'reason': g.reason,
                    'expires_at': g.expires_at,
                    'revoked_at': g.revoked_at,
                    'created_at': g.created_at,
                }
                for g in grants
            ]
        })

    def post(self, request):
        grantee_id = request.data.get('grantee_id')
        granted_role = (request.data.get('granted_role') or '').strip()
        reason = (request.data.get('reason') or '').strip()
        try:
            duration_hours = float(request.data.get('duration_hours', 4))
        except (TypeError, ValueError):
            return Response({'detail': 'Invalid duration_hours.'}, status=status.HTTP_400_BAD_REQUEST)

        if duration_hours <= 0 or duration_hours > 4:
            return Response(
                {'detail': 'Break-glass duration must be between 0 and 4 hours.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if len(reason) < 10:
            return Response(
                {'detail': 'A detailed reason (at least 10 characters) is required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        valid_roles = {c[0] for c in StaffProfile.STAFF_ROLE_CHOICES}
        if granted_role not in valid_roles:
            return Response({'detail': 'Invalid granted_role.'}, status=status.HTTP_400_BAD_REQUEST)

        grantee = get_object_or_404(User, pk=grantee_id)
        if not hasattr(grantee, 'staff_profile') or grantee.staff_profile.status != 'ACTIVE':
            return Response({'detail': 'Grantee must be an active staff user.'}, status=status.HTTP_400_BAD_REQUEST)

        expires_at = timezone.now() + timedelta(hours=duration_hours)
        grant = BreakGlassGrant.objects.create(
            grantee=grantee,
            granted_by=request.user,
            granted_role=granted_role,
            reason=reason,
            expires_at=expires_at,
        )

        _log_staff_event(
            request,
            request.user,
            'BREAK_GLASS_GRANTED',
            category='SECURITY',
            object_type='BreakGlassGrant',
            object_id=grant.id,
            reason=reason,
            details={
                'grantee_id': str(grantee.id),
                'granted_role': granted_role,
                'expires_at': expires_at.isoformat(),
            },
        )

        super_admins = StaffProfile.objects.select_related('user').filter(
            staff_role='SUPER_ADMIN', status='ACTIVE', user__is_active=True
        )
        for sa in super_admins:
            Notification.objects.create(
                society=None,
                recipient=sa.user,
                notification_type='BREAK_GLASS',
                title=f"Break-glass {granted_role} granted to {grantee.username}",
                body=f"Granted by {request.user.username} until {expires_at.isoformat()}. Reason: {reason}",
                related_model='BreakGlassGrant',
                related_id=grant.id,
            )

        return Response({
            'id': str(grant.id),
            'grantee_id': str(grantee.id),
            'granted_role': grant.granted_role,
            'expires_at': grant.expires_at,
            'reason': grant.reason,
        }, status=status.HTTP_201_CREATED)


class BreakGlassRevokeView(APIView):
    """Revokes an active BreakGlassGrant early."""
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser, require_capability('staff.manage')]

    def post(self, request, pk):
        grant = get_object_or_404(BreakGlassGrant, pk=pk)
        if grant.revoked_at is None:
            grant.revoked_at = timezone.now()
            grant.save(update_fields=['revoked_at'])
            _log_staff_event(
                request,
                request.user,
                'BREAK_GLASS_REVOKED',
                category='SECURITY',
                object_type='BreakGlassGrant',
                object_id=grant.id,
            )
        return Response({'id': str(grant.id), 'revoked_at': grant.revoked_at})


class StaffInvoiceListCreateView(APIView):
    """
    Lists invoices (invoices.view) and prepares a DRAFT invoice (invoices.prepare)
    recording prepared_by=request.user for maker/approver enforcement.
    """
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser, IsStaffIPAllowed]

    def get(self, request):
        if not has_capability(request.user, 'invoices.view'):
            return Response({'detail': 'Insufficient capability.'}, status=status.HTTP_403_FORBIDDEN)
        qs = Invoice.objects.select_related('society', 'prepared_by', 'approved_by').order_by('-created_at')[:100]
        return Response({
            'results': [
                {
                    'id': str(inv.id),
                    'invoice_number': inv.invoice_number,
                    'society_id': str(inv.society_id),
                    'society_name': inv.society.name,
                    'period_start': inv.period_start,
                    'period_end': inv.period_end,
                    'total_amount': str(inv.total_amount),
                    'status': inv.status,
                    'prepared_by': inv.prepared_by.username if inv.prepared_by else None,
                    'approved_by': inv.approved_by.username if inv.approved_by else None,
                }
                for inv in qs
            ]
        })

    def post(self, request):
        if not has_capability(request.user, 'invoices.prepare'):
            return Response({'detail': 'Insufficient capability.'}, status=status.HTTP_403_FORBIDDEN)
        society = get_object_or_404(Society, pk=request.data.get('society_id'))
        inv = Invoice.objects.create(
            society=society,
            invoice_number=request.data['invoice_number'],
            period_start=request.data['period_start'],
            period_end=request.data['period_end'],
            po_number=request.data.get('po_number', ''),
            subtotal=request.data.get('subtotal', 0),
            gst_amount=request.data.get('gst_amount', 0),
            total_amount=request.data.get('total_amount', 0),
            status='DRAFT',
            prepared_by=request.user,
        )
        _log_staff_event(
            request, request.user, 'STAFF_INVOICE_PREPARED',
            category='FINANCE', object_type='Invoice', object_id=inv.id,
        )
        return Response({'id': str(inv.id), 'status': inv.status}, status=status.HTTP_201_CREATED)


class StaffInvoiceApproveView(APIView):
    """
    Approves and issues a DRAFT invoice, enforcing two-person maker/approver separation.
    """
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser, IsStaffIPAllowed, require_capability('invoices.approve')]

    def post(self, request, pk):
        inv = get_object_or_404(Invoice, pk=pk)
        if inv.status != 'DRAFT':
            return Response({'detail': 'Only DRAFT invoices can be approved.'}, status=status.HTTP_400_BAD_REQUEST)
        require_maker_approver(inv.prepared_by, request.user)
        inv.approved_by = request.user
        inv.status = 'ISSUED'
        inv.save(update_fields=['approved_by', 'status'])
        _log_staff_event(
            request, request.user, 'STAFF_INVOICE_APPROVED',
            category='FINANCE', object_type='Invoice', object_id=inv.id,
        )
        return Response({'id': str(inv.id), 'status': inv.status, 'approved_by': request.user.username})
