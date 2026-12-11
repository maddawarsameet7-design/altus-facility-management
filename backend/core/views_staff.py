from datetime import timedelta
from decimal import Decimal, ROUND_HALF_UP
from django.conf import settings
from django.contrib.auth import authenticate, get_user_model
from django.core.mail import send_mail
from django.core.signing import BadSignature, SignatureExpired
from django.db import connection, transaction
from django.db.models import Count, Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .capabilities import ROLE_CAPABILITIES, get_effective_staff_role, has_capability, require_maker_approver
from .models import (
    Alert, AttendanceEvent, AuditLog, BackupCheck, BreakGlassGrant, Complaint, DailyRoster, Invoice,
    JobRun, Notification, PayrollRun, ReplacementRequest, Society, StaffProfile, StaffSession, WorkerProfile
)
from .permissions import (
    IsStaffConsoleEnabled, IsStaffIPAllowed, IsStaffInvoicesEnabled,
    IsStaffPayrollEnabled, IsStaffUser, require_capability,
)
from .staff_serializers import StaffWorkerMaskedSerializer
from .views_otp import (
    ApproveWorkerDeviceView, IssueFallbackLoginCodeView, RevokeWorkerSessionsView
)
from .staff_auth import (
    create_enrollment_token,
    decrypt_totp_secret,
    encrypt_totp_secret,
    generate_recovery_codes,
    generate_totp_secret,
    get_client_ip,
    get_totp_uri,
    get_valid_enrollment_token,
    issue_staff_tokens,
    make_mfa_challenge_token,
    parse_mfa_challenge_token,
    verify_and_consume_recovery_code,
    verify_totp_step,
)
from .throttles import LoginIPThrottle, LoginUserIPThrottle, LoginUsernameThrottle

User = get_user_model()


def _log_staff_event(request, actor, action, category='AUTH', object_type='', object_id='', field_name='', reason='', details=None):
    ua = (request.META.get('HTTP_USER_AGENT') or '')[:255]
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
        changes=details or {},
    )


def _serialize_staff_user(user):
    profile = getattr(user, 'staff_profile', None)
    eff_role = get_effective_staff_role(user)
    return {
        'id': str(user.id),
        'username': user.username,
        'email': user.email,
        'full_name': user.get_full_name() or user.username,
        'role': user.role,
        'staff_role': profile.staff_role if profile else None,
        'effective_staff_role': eff_role,
        'department': profile.department if profile else '',
        'status': profile.status if profile else None,
        'mfa_enrolled': profile.mfa_enrolled if profile else False,
        'capabilities': sorted(ROLE_CAPABILITIES.get(eff_role, set())),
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

        now = timezone.now()
        if profile.mfa_locked_until and profile.mfa_locked_until > now:
            return Response(
                {'detail': 'Account temporarily locked due to failed MFA attempts. Try again later.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        if not profile.mfa_enrolled:
            _log_staff_event(
                request, user, 'STAFF_LOGIN_BLOCKED_UNENROLLED',
                category='AUTH', object_type='StaffProfile', object_id=profile.id
            )
            return Response(
                {'detail': 'MFA enrollment is required. Contact your administrator.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        challenge_token = make_mfa_challenge_token(user)
        return Response({
            'mfa_required': True,
            'mfa_enrolled': True,
            'challenge_token': challenge_token,
            'staff_role': profile.staff_role,
        })


class StaffMFAEnrollView(APIView):
    """
    Enrolls TOTP MFA for a staff user ONLY with a valid single-use, 24h,
    email-bound invitation token (never with password alone).
    - POST {enrollment_token, email} -> generates encrypted secret, returns otpauth_uri + secret once.
    - POST {enrollment_token, email, code} -> verifies first TOTP code, consumes token,
      stores hashed recovery codes, marks mfa_enrolled=True, and issues MFA-verified JWTs.
    """
    permission_classes = [permissions.AllowAny, IsStaffConsoleEnabled]
    throttle_classes = [LoginUserIPThrottle, LoginIPThrottle]

    def post(self, request):
        enrollment_token = (request.data.get('enrollment_token') or '').strip()
        email = (request.data.get('email') or '').strip()
        code = (request.data.get('code') or '').strip()

        if not enrollment_token or not email:
            return Response(
                {'detail': 'enrollment_token and email are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        token_obj = get_valid_enrollment_token(enrollment_token, email)
        if not token_obj:
            return Response(
                {'detail': 'Invalid or expired enrollment token.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        profile = token_obj.staff_profile
        user = profile.user
        if not user.is_active or profile.status != 'ACTIVE':
            return Response({'detail': 'Staff account unavailable.'}, status=status.HTTP_403_FORBIDDEN)

        if profile.mfa_enrolled:
            return Response({'detail': 'MFA is already enrolled.'}, status=status.HTTP_400_BAD_REQUEST)

        if not code:
            if not profile.totp_secret:
                plain_secret = generate_totp_secret()
                profile.totp_secret = encrypt_totp_secret(plain_secret)
                profile.save(update_fields=['totp_secret', 'updated_at'])
            else:
                plain_secret = decrypt_totp_secret(profile.totp_secret)
            uri = get_totp_uri(plain_secret, user.email or user.username)
            return Response({
                'otpauth_uri': uri,
                'secret': plain_secret,
            })

        if not profile.totp_secret:
            return Response({'detail': 'Initialize enrollment first.'}, status=status.HTTP_400_BAD_REQUEST)

        valid, step = verify_totp_step(profile.totp_secret, code, last_step=profile.last_totp_step, window=1)
        if not valid:
            _log_staff_event(
                request, user, 'STAFF_MFA_ENROLL_FAILED',
                category='AUTH', object_type='StaffProfile', object_id=profile.id
            )
            return Response({'detail': 'Invalid TOTP verification code.'}, status=status.HTTP_401_UNAUTHORIZED)

        plain_codes, hashed_codes = generate_recovery_codes()
        with transaction.atomic():
            token_obj.used_at = timezone.now()
            token_obj.save(update_fields=['used_at'])
            profile.recovery_codes_hashes = hashed_codes
            profile.mfa_enrolled = True
            profile.last_totp_step = step
            profile.failed_mfa_attempts = 0
            profile.mfa_locked_until = None
            profile.save(update_fields=[
                'recovery_codes_hashes', 'mfa_enrolled', 'last_totp_step',
                'failed_mfa_attempts', 'mfa_locked_until', 'updated_at',
            ])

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
    Step 2 of staff authentication: verifies single-use challenge token + TOTP
    (with replay protection & 15-min lockout after 5 failures) or recovery code.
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
            user_id = parse_mfa_challenge_token(challenge_token, max_age=300, consume=True)
        except (BadSignature, SignatureExpired):
            return Response({'detail': 'MFA challenge expired or invalid.'}, status=status.HTTP_401_UNAUTHORIZED)

        user = User.objects.select_related('staff_profile').filter(id=user_id, is_active=True).first()
        profile = getattr(user, 'staff_profile', None) if user else None
        if not user or not profile or profile.status != 'ACTIVE':
            return Response({'detail': 'Staff account unavailable.'}, status=status.HTTP_403_FORBIDDEN)

        now = timezone.now()
        if profile.mfa_locked_until and profile.mfa_locked_until > now:
            return Response(
                {'detail': 'Account temporarily locked due to failed MFA attempts. Try again later.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        if not profile.mfa_enrolled or not profile.totp_secret:
            return Response({'detail': 'MFA enrollment is required first.'}, status=status.HTTP_400_BAD_REQUEST)

        used_recovery = False
        valid, matched_step = verify_totp_step(
            profile.totp_secret, code, last_step=profile.last_totp_step, window=1
        )
        if not valid:
            valid = verify_and_consume_recovery_code(profile, code)
            used_recovery = valid

        if not valid:
            profile.failed_mfa_attempts = (profile.failed_mfa_attempts or 0) + 1
            update_fields = ['failed_mfa_attempts', 'updated_at']
            if profile.failed_mfa_attempts >= 5:
                profile.mfa_locked_until = now + timedelta(minutes=15)
                update_fields.append('mfa_locked_until')
                _log_staff_event(
                    request, user, 'STAFF_MFA_LOCKED',
                    category='SECURITY', object_type='StaffProfile', object_id=profile.id,
                    details={'failed_attempts': profile.failed_mfa_attempts},
                )
                super_admins = StaffProfile.objects.select_related('user').filter(
                    staff_role='SUPER_ADMIN', status='ACTIVE', user__is_active=True
                )
                for sa in super_admins:
                    Notification.objects.create(
                        society=None,
                        recipient=sa.user,
                        notification_type='MFA_LOCKOUT',
                        title=f"Staff MFA locked: {user.username}",
                        body=f"Account {user.username} locked for 15 minutes after 5 failed MFA attempts.",
                        related_model='StaffProfile',
                        related_id=profile.id,
                    )
            else:
                _log_staff_event(
                    request, user, 'STAFF_MFA_VERIFY_FAILED',
                    category='AUTH', object_type='StaffProfile', object_id=profile.id,
                )
            profile.save(update_fields=update_fields)
            return Response({'detail': 'Invalid authentication code.'}, status=status.HTTP_401_UNAUTHORIZED)

        update_fields = ['failed_mfa_attempts', 'mfa_locked_until', 'updated_at']
        profile.failed_mfa_attempts = 0
        profile.mfa_locked_until = None
        if matched_step is not None:
            profile.last_totp_step = matched_step
            update_fields.append('last_totp_step')
        profile.save(update_fields=update_fields)

        if used_recovery:
            _log_staff_event(
                request, user, 'STAFF_RECOVERY_CODE_USED',
                category='SECURITY', object_type='StaffProfile', object_id=profile.id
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
                'last_seen_at': s.last_activity_at,
                'expires_at': s.expires_at,
            }
            for s in qs.order_by('-last_activity_at')[:100]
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
    permission_classes = [IsStaffConsoleEnabled, IsStaffInvoicesEnabled, IsStaffUser, IsStaffIPAllowed]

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
    permission_classes = [
        IsStaffConsoleEnabled, IsStaffInvoicesEnabled, IsStaffUser,
        IsStaffIPAllowed, require_capability('invoices.approve'),
    ]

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


# ── PHASE 1 CONSOLE MODULES ──────────────────────────────────────────────────

class StaffUserListCreateView(APIView):
    """Lists staff users and creates new named staff accounts (MFA enrollment required on first login)."""
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser]

    def get(self, request):
        if not (has_capability(request.user, 'staff.manage') or has_capability(request.user, 'audit.view_all')):
            return Response({'detail': 'Insufficient capability.'}, status=status.HTTP_403_FORBIDDEN)
        profiles = StaffProfile.objects.select_related('user', 'created_by').order_by('-created_at')
        return Response({
            'results': [
                {
                    'id': str(p.user_id),
                    'profile_id': str(p.id),
                    'username': p.user.username,
                    'email': p.user.email,
                    'full_name': p.user.get_full_name() or p.user.username,
                    'staff_role': p.staff_role,
                    'department': p.department,
                    'status': p.status,
                    'mfa_enrolled': p.mfa_enrolled,
                    'last_access_review_at': p.last_access_review_at,
                    'created_at': p.created_at,
                }
                for p in profiles
            ]
        })

    def post(self, request):
        if not has_capability(request.user, 'staff.manage'):
            return Response({'detail': 'Insufficient capability.'}, status=status.HTTP_403_FORBIDDEN)

        email = (request.data.get('email') or '').strip()
        username = (request.data.get('username') or (email.split('@')[0] if '@' in email else '')).strip()
        password = request.data.get('password') or ''
        staff_role = (request.data.get('staff_role') or '').strip()
        department = (request.data.get('department') or '').strip()
        full_name = (request.data.get('full_name') or '').strip()

        valid_roles = {c[0] for c in StaffProfile.STAFF_ROLE_CHOICES}
        if not email or not username or len(password) < 12 or staff_role not in valid_roles:
            return Response(
                {'detail': 'Valid email, username, password (>=12 chars), and staff_role are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not email.lower().endswith('@altsan.com'):
            return Response(
                {'detail': 'Staff accounts must use an @altsan.com email address.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if User.objects.filter(Q(username=username) | Q(email__iexact=email)).exists():
            return Response({'detail': 'User with this username or email already exists.'}, status=status.HTTP_400_BAD_REQUEST)

        first_name = full_name.split(' ', 1)[0] if full_name else ''
        last_name = full_name.split(' ', 1)[1] if ' ' in full_name else ''
        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            role='STAFF',
            first_name=first_name,
            last_name=last_name,
            is_staff=(staff_role in ('SUPER_ADMIN', 'TECH_ADMIN')),
            is_active=True,
        )
        profile = StaffProfile.objects.create(
            user=user,
            staff_role=staff_role,
            department=department,
            status='ACTIVE',
            mfa_enrolled=False,
            created_by=request.user,
        )
        enrollment_token = create_enrollment_token(profile, created_by=request.user, hours=24)
        send_mail(
            subject='Welcome to Altsan Console — Staff Account & MFA Enrollment',
            message=(
                f"Hello {full_name or username},\n\n"
                f"Your Altsan Console staff account has been created.\n"
                f"- Console URL: https://console.altsan.com\n"
                f"- Staff Email / Username: {email}\n"
                f"- Assigned Role: {staff_role}\n"
                f"- Department: {department or 'Operations'}\n\n"
                f"One-Time MFA Enrollment Token (expires in 24 hours, single use):\n"
                f"{enrollment_token}\n\n"
                f"Please sign in at https://console.altsan.com using your initial password (shared separately by your Super Admin) "
                f"and complete MFA enrollment with this token.\n\n"
                f"— Altsan Admin (admin@altsan.com)\n"
            ),
            from_email=getattr(settings, 'STAFF_FROM_EMAIL', 'admin@altsan.com'),
            recipient_list=[email],
            fail_silently=True,
        )
        _log_staff_event(
            request, request.user, 'STAFF_USER_CREATED',
            category='SECURITY', object_type='StaffProfile', object_id=profile.id,
            details={'staff_role': staff_role, 'username': username},
        )
        return Response({
            'id': str(user.id),
            'username': user.username,
            'staff_role': staff_role,
            'enrollment_token': enrollment_token,
        }, status=status.HTTP_201_CREATED)


class StaffReissueEnrollmentView(APIView):
    """Allows SUPER_ADMIN to issue a fresh 24h single-use MFA enrollment token for an unenrolled user."""
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser, require_capability('staff.manage')]

    def post(self, request, pk):
        target = get_object_or_404(User, pk=pk)
        profile = getattr(target, 'staff_profile', None)
        if not profile or profile.status != 'ACTIVE':
            return Response({'detail': 'Active staff profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        if profile.mfa_enrolled:
            return Response({'detail': 'MFA is already enrolled for this user.'}, status=status.HTTP_400_BAD_REQUEST)

        enrollment_token = create_enrollment_token(profile, created_by=request.user, hours=24)
        send_mail(
            subject='Altsan Console — One-Time MFA Enrollment',
            message=(
                f"A new one-time MFA enrollment token has been issued for {target.email}.\n"
                f"Use this token (expires in 24 hours) on Console MFA enrollment:\n"
                f"{enrollment_token}\n"
            ),
            from_email=getattr(settings, 'STAFF_FROM_EMAIL', 'admin@altsan.com'),
            recipient_list=[target.email],
            fail_silently=True,
        )
        _log_staff_event(
            request, request.user, 'STAFF_ENROLLMENT_TOKEN_ISSUED',
            category='SECURITY', object_type='StaffProfile', object_id=profile.id,
        )
        return Response({
            'user_id': str(target.id),
            'email': target.email,
            'enrollment_token': enrollment_token,
        })


class StaffUserDisableView(APIView):
    """Disables a staff account and immediately revokes all active sessions & break-glass grants."""
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser, require_capability('staff.manage')]

    def post(self, request, pk):
        target = get_object_or_404(User, pk=pk)
        profile = getattr(target, 'staff_profile', None)
        if not profile:
            return Response({'detail': 'Staff profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        if str(target.id) == str(request.user.id):
            return Response({'detail': 'You cannot disable your own account.'}, status=status.HTTP_400_BAD_REQUEST)

        now = timezone.now()
        target.is_active = False
        target.save(update_fields=['is_active'])
        profile.status = 'DISABLED'
        profile.save(update_fields=['status', 'updated_at'])
        StaffSession.objects.filter(user=target, revoked_at__isnull=True).update(revoked_at=now)
        BreakGlassGrant.objects.filter(grantee=target, revoked_at__isnull=True).update(revoked_at=now)

        _log_staff_event(
            request, request.user, 'STAFF_USER_DISABLED',
            category='SECURITY', object_type='User', object_id=target.id,
        )
        return Response({'id': str(target.id), 'status': 'DISABLED'})


class StaffAccessReviewView(APIView):
    """Records a periodic access review for a staff profile."""
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser, require_capability('staff.manage')]

    def post(self, request):
        user_id = request.data.get('user_id')
        target = get_object_or_404(User, pk=user_id)
        profile = getattr(target, 'staff_profile', None)
        if not profile:
            return Response({'detail': 'Staff profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        profile.last_access_review_at = timezone.now()
        profile.save(update_fields=['last_access_review_at', 'updated_at'])
        _log_staff_event(
            request, request.user, 'STAFF_ACCESS_REVIEWED',
            category='SECURITY', object_type='StaffProfile', object_id=profile.id,
        )
        return Response({'user_id': str(target.id), 'last_access_review_at': profile.last_access_review_at})


class StaffAuditLogListView(APIView):
    """Read-only viewer for the append-only AuditLog."""
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser]

    def get(self, request):
        can_all = has_capability(request.user, 'audit.view_all')
        can_sys = has_capability(request.user, 'audit.view_system')
        if not (can_all or can_sys):
            return Response({'detail': 'Insufficient capability.'}, status=status.HTTP_403_FORBIDDEN)

        qs = AuditLog.objects.select_related('actor', 'society').order_by('-created_at')
        if not can_all:
            qs = qs.filter(category__in=['AUTH', 'SECURITY', 'SYSTEM'])

        category = request.query_params.get('category')
        action = request.query_params.get('action')
        if category:
            qs = qs.filter(category=category)
        if action:
            qs = qs.filter(action__icontains=action)

        rows = [
            {
                'id': str(a.id),
                'created_at': a.created_at,
                'category': a.category,
                'action': a.action,
                'actor_username': a.actor.username if a.actor else None,
                'object_type': a.object_type,
                'object_id': a.object_id,
                'field_name': a.field_name,
                'reason': a.reason,
                'ip_address': a.ip_address,
                'details': a.changes,
            }
            for a in qs[:200]
        ]
        return Response({'results': rows})


class StaffAuditLogExportView(APIView):
    """Reasoned audit log export (requires audit.export and audit.view_all)."""
    permission_classes = [
        IsStaffConsoleEnabled, IsStaffUser,
        require_capability('audit.export'), require_capability('audit.view_all'),
    ]

    def post(self, request):
        reason = (request.data.get('reason') or '').strip()
        if len(reason) < 5:
            return Response({'detail': 'Export reason (>=5 chars) is required.'}, status=status.HTTP_400_BAD_REQUEST)

        qs = AuditLog.objects.select_related('actor').order_by('-created_at')[:500]
        _log_staff_event(
            request, request.user, 'AUDIT_LOG_EXPORTED',
            category='DATA_ACCESS', reason=reason, details={'exported_count': len(qs)},
        )
        return Response({
            'exported_count': len(qs),
            'reason': reason,
            'results': [
                {
                    'id': str(a.id),
                    'created_at': a.created_at.isoformat(),
                    'category': a.category,
                    'action': a.action,
                    'actor': a.actor.username if a.actor else None,
                    'object_type': a.object_type,
                    'object_id': a.object_id,
                    'reason': a.reason,
                    'ip_address': a.ip_address,
                }
                for a in qs
            ],
        })


class StaffClientListView(APIView):
    """Lists client organisations (Society) and onboards new clients (contracts.edit)."""
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser]

    def get(self, request):
        if not has_capability(request.user, 'contracts.view'):
            return Response({'detail': 'Insufficient capability.'}, status=status.HTTP_403_FORBIDDEN)
        societies = Society.objects.annotate(
            site_count=Count('sites', distinct=True),
            post_count=Count('posts', distinct=True),
        ).order_by('name')
        return Response({
            'results': [
                {
                    'id': str(s.id),
                    'name': s.name,
                    'client_type': s.client_type,
                    'is_active': s.is_active,
                    'contract_status': s.contract_status,
                    'rate_card': s.rate_card,
                    'renewal_date': s.renewal_date,
                    'billing_email': s.billing_email,
                    'site_count': s.site_count,
                    'post_count': s.post_count,
                }
                for s in societies
            ]
        })

    def post(self, request):
        if not has_capability(request.user, 'contracts.edit'):
            return Response({'detail': 'Insufficient capability.'}, status=status.HTTP_403_FORBIDDEN)
        name = (request.data.get('name') or '').strip()
        client_type = (request.data.get('client_type') or 'SOCIETY').strip()
        billing_email = (request.data.get('billing_email') or '').strip()
        contract_status = (request.data.get('contract_status') or 'ACTIVE').strip()
        renewal_date = request.data.get('renewal_date') or None

        valid_types = {c[0] for c in Society.CLIENT_TYPE_CHOICES}
        if not name or client_type not in valid_types:
            return Response({'detail': 'Valid client name and client_type are required.'}, status=status.HTTP_400_BAD_REQUEST)

        society = Society.objects.create(
            name=name,
            client_type=client_type,
            billing_email=billing_email,
            contract_status=contract_status,
            renewal_date=renewal_date,
            is_active=True,
        )
        site_name = (request.data.get('site_name') or '').strip()
        if site_name:
            from .models import Site
            Site.objects.create(
                society=society,
                name=site_name,
                area_name=(request.data.get('site_address') or '').strip(),
            )
        if client_type in ('RESTAURANT', 'HOTEL'):
            from .models import DiningTable, MenuCategory
            for idx, cat_name in enumerate(['Starters', 'Mains', 'Beverages'], start=1):
                MenuCategory.objects.get_or_create(society=society, name=cat_name, defaults={'sort_order': idx})
            for code in ['T1', 'T2', 'T3', 'T4', 'T5', 'T6']:
                DiningTable.objects.get_or_create(society=society, code=code, defaults={'section': 'Main Hall', 'capacity': 4})
        _log_staff_event(
            request, request.user, 'STAFF_CLIENT_ONBOARDED',
            category='CONTRACT', object_type='Society', object_id=society.id,
            details={'name': name, 'client_type': client_type},
        )
        return Response({'id': str(society.id), 'name': society.name, 'client_type': society.client_type}, status=status.HTTP_201_CREATED)


class StaffClientContractUpdateView(APIView):
    """Updates contract_status, rate_card, and renewal_date for a client."""
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser, require_capability('contracts.edit')]

    def patch(self, request, pk):
        society = get_object_or_404(Society, pk=pk)
        updated = []
        for field in ('contract_status', 'rate_card', 'renewal_date'):
            if field in request.data:
                setattr(society, field, request.data[field])
                updated.append(field)
        if updated:
            society.save(update_fields=updated)
            _log_staff_event(
                request, request.user, 'STAFF_CONTRACT_UPDATED',
                category='CONTRACT', object_type='Society', object_id=society.id,
                details={'updated_fields': updated},
            )
        return Response({
            'id': str(society.id),
            'contract_status': society.contract_status,
            'rate_card': society.rate_card,
            'renewal_date': society.renewal_date,
        })


class StaffSiteCreateView(APIView):
    """Creates a geofenced Site under a client Society (contracts.edit)."""
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser, require_capability('contracts.edit')]

    def post(self, request):
        from .models import Site
        society = get_object_or_404(Society, pk=request.data.get('society_id'))
        name = (request.data.get('name') or '').strip()
        if not name:
            return Response({'detail': 'Site name is required.'}, status=status.HTTP_400_BAD_REQUEST)
        site = Site.objects.create(
            society=society,
            name=name,
            area_name=(request.data.get('address') or '').strip(),
            latitude=request.data.get('lat') or None,
            longitude=request.data.get('lng') or None,
            geofence_radius_m=int(request.data.get('geofence_radius_meters') or 150),
        )
        _log_staff_event(
            request, request.user, 'STAFF_SITE_CREATED',
            category='CONTRACT', object_type='Site', object_id=site.id,
            details={'society_id': str(society.id), 'name': site.name},
        )
        return Response({'id': str(site.id), 'name': site.name, 'society_id': str(society.id)}, status=status.HTTP_201_CREATED)


class StaffClientInviteAdminView(APIView):
    """
    Creates or assigns a client-facing admin/manager (CHAIRMAN, CLIENT_ADMIN,
    SITE_MANAGER, DEPARTMENT_HEAD, BILLING_CONTACT, AUDITOR) to a Society.
    Never allows STAFF or DIRECTOR accounts to be linked.
    """
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser, require_capability('contracts.edit')]

    ALLOWED_CLIENT_ROLES = {
        'CHAIRMAN', 'CLIENT_ADMIN', 'SITE_MANAGER',
        'DEPARTMENT_HEAD', 'BILLING_CONTACT', 'AUDITOR',
        'SUPERVISOR', 'CASHIER', 'KITCHEN',
    }

    def post(self, request, pk):
        from .models import Membership
        society = get_object_or_404(Society, pk=pk)
        email = (request.data.get('email') or '').strip()
        full_name = (request.data.get('full_name') or '').strip()
        password = request.data.get('password') or ''
        default_role = 'CHAIRMAN' if society.client_type == 'SOCIETY' else 'CLIENT_ADMIN'
        role = (request.data.get('role') or default_role).strip()

        if not email or '@' not in email:
            return Response({'detail': 'A valid email address is required.'}, status=status.HTTP_400_BAD_REQUEST)
        if role not in self.ALLOWED_CLIENT_ROLES:
            return Response({'detail': 'Invalid client role.'}, status=status.HTTP_400_BAD_REQUEST)

        target = User.objects.filter(email__iexact=email).first()
        if target:
            if target.role in ('STAFF', 'DIRECTOR') or hasattr(target, 'staff_profile'):
                return Response(
                    {'detail': 'Internal staff accounts cannot be assigned as client users.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        else:
            if len(password) < 8:
                return Response(
                    {'detail': 'Initial password (min 8 chars) is required for a new client user.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            base_username = email.split('@')[0][:140]
            username = base_username
            if User.objects.filter(username=username).exists():
                username = f"{base_username}_{str(society.id)[:6]}"
            first_name = full_name.split(' ', 1)[0] if full_name else ''
            last_name = full_name.split(' ', 1)[1] if ' ' in full_name else ''
            target = User.objects.create_user(
                username=username,
                email=email,
                password=password,
                role=role,
                first_name=first_name,
                last_name=last_name,
                is_active=True,
            )

        Membership.objects.update_or_create(
            user=target,
            society=society,
            defaults={'role': role, 'is_active': True},
        )
        _log_staff_event(
            request, request.user, 'STAFF_CLIENT_ADMIN_INVITED',
            category='CONTRACT', object_type='Society', object_id=society.id,
            details={'invited_user_id': str(target.id), 'email': email, 'role': role},
        )
        return Response({
            'user_id': str(target.id),
            'username': target.username,
            'email': target.email,
            'role': role,
            'society_id': str(society.id),
        }, status=status.HTTP_201_CREATED)


class StaffWorkerListView(APIView):
    """Lists workers with PII/bank fields masked by default."""
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser, require_capability('workers.view_masked')]

    def get(self, request):
        qs = WorkerProfile.objects.select_related('user').order_by('-user__date_joined')
        pipeline = request.query_params.get('pipeline_status')
        verification = request.query_params.get('verification_status')
        expiring_days = request.query_params.get('expiring_days')

        if pipeline:
            qs = qs.filter(pipeline_status=pipeline)
        if verification:
            qs = qs.filter(verification_status=verification)
        if expiring_days:
            try:
                cutoff = timezone.localdate() + timedelta(days=int(expiring_days))
                qs = qs.filter(id_document_expiry__isnull=False, id_document_expiry__lte=cutoff)
            except ValueError:
                pass

        serializer = StaffWorkerMaskedSerializer(qs[:200], many=True)
        return Response({'results': serializer.data})


class StaffWorkerVerifyView(APIView):
    """Verifies or updates pipeline status for a worker."""
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser, require_capability('workers.verify')]

    def post(self, request, pk):
        worker = get_object_or_404(WorkerProfile, pk=pk)
        verification_status = request.data.get('verification_status')
        pipeline_status = request.data.get('pipeline_status')
        updated = []
        if verification_status in {c[0] for c in WorkerProfile.STATUS_CHOICES}:
            worker.verification_status = verification_status
            updated.append('verification_status')
        if pipeline_status in {c[0] for c in WorkerProfile.PIPELINE_STATUS_CHOICES}:
            worker.pipeline_status = pipeline_status
            updated.append('pipeline_status')
        if updated:
            worker.save(update_fields=updated)
            _log_staff_event(
                request, request.user, 'STAFF_WORKER_VERIFIED',
                category='HR', object_type='WorkerProfile', object_id=worker.id,
                details={'updated': updated, 'verification_status': worker.verification_status, 'pipeline_status': worker.pipeline_status},
            )
        return Response({
            'id': str(worker.id),
            'verification_status': worker.verification_status,
            'pipeline_status': worker.pipeline_status,
        })


class StaffWorkerDeviceApprovalView(ApproveWorkerDeviceView):
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser, require_capability('workers.verify')]


class StaffWorkerIssueLoginCodeView(IssueFallbackLoginCodeView):
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser, require_capability('workers.verify')]


class StaffWorkerRevokeSessionsView(RevokeWorkerSessionsView):
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser, require_capability('workers.verify')]


class StaffOpsControlRoomView(APIView):
    """Cross-client live operations control room for today."""
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser, require_capability('roster.view')]

    def get(self, request):
        today = timezone.localdate()
        roster_qs = DailyRoster.objects.select_related('society', 'post__site', 'post', 'shift', 'worker__user').filter(date=today)
        unfilled_critical = roster_qs.filter(
            post__criticality='CRITICAL',
            status__in=['UNFILLED', 'ABSENT', 'SCHEDULED'],
        ).filter(Q(worker__isnull=True) | Q(status__in=['UNFILLED', 'ABSENT']))

        replacements = ReplacementRequest.objects.select_related(
            'society', 'roster_entry__post', 'roster_entry__shift'
        ).filter(status__in=['OPEN', 'OFFERING', 'ESCALATED']).order_by('-opened_at')[:50]

        open_complaints = Complaint.objects.select_related('society').filter(
            status__in=['OPEN', 'IN_PROGRESS']
        ).order_by('-created_at')[:50]

        open_alerts = Alert.objects.select_related('society').exclude(status='RESOLVED').order_by('-created_at')[:50]

        return Response({
            'date': today.isoformat(),
            'summary': {
                'total_slots_today': roster_qs.count(),
                'critical_unfilled_count': unfilled_critical.count(),
                'open_replacements_count': replacements.count(),
                'open_complaints_count': open_complaints.count(),
                'open_alerts_count': open_alerts.count(),
            },
            'critical_unfilled': [
                {
                    'id': str(r.id),
                    'society_name': r.society.name,
                    'site_name': r.post.site.name if r.post and r.post.site else '',
                    'post_name': r.post.name,
                    'shift_name': r.shift.name,
                    'status': r.status,
                }
                for r in unfilled_critical[:50]
            ],
            'replacements': [
                {
                    'id': str(rr.id),
                    'society_name': rr.society.name,
                    'post_name': rr.roster_entry.post.name,
                    'criticality': rr.roster_entry.post.criticality,
                    'status': rr.status,
                    'reason': rr.reason,
                    'opened_at': rr.opened_at,
                }
                for rr in replacements
            ],
            'incidents': [
                {
                    'id': str(c.id),
                    'society_name': c.society.name,
                    'title': c.title,
                    'priority': c.priority,
                    'status': c.status,
                    'created_at': c.created_at,
                }
                for c in open_complaints
            ],
        })


class StaffSystemHealthView(APIView):
    """Read-only system health & security telemetry for TECH_ADMIN / SUPER_ADMIN."""
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser, IsStaffIPAllowed, require_capability('system.view')]

    def get(self, request):
        now = timezone.now()
        last_24h = now - timedelta(hours=24)
        db_ok = False
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                db_ok = True
        except Exception:
            db_ok = False

        active_staff_sessions = StaffSession.objects.filter(revoked_at__isnull=True, expires_at__gt=now).count()
        failed_logins_24h = AuditLog.objects.filter(
            action__in=['STAFF_LOGIN_FAILED', 'STAFF_MFA_VERIFY_FAILED'],
            created_at__gte=last_24h,
        ).count()
        active_break_glass = BreakGlassGrant.objects.filter(revoked_at__isnull=True, expires_at__gt=now).count()
        recent_jobs = [
            {
                'id': str(j.id),
                'command': j.command,
                'status': j.status,
                'duration_ms': j.duration_ms,
                'started_at': j.started_at,
                'error_summary': j.error_summary,
            }
            for j in JobRun.objects.all()[:15]
        ]
        last_backup = BackupCheck.objects.select_related('checked_by').first()

        return Response({
            'staff_console_enabled': getattr(settings, 'STAFF_CONSOLE_ENABLED', False),
            'db_ok': db_ok,
            'private_storage_configured': bool(getattr(settings, 'PRIVATE_STORAGE_BUCKET', '')),
            'ip_allowlist_configured': bool(getattr(settings, 'STAFF_IP_ALLOWLIST', [])),
            'active_staff_sessions': active_staff_sessions,
            'failed_staff_logins_24h': failed_logins_24h,
            'active_break_glass_grants': active_break_glass,
            'idle_timeout_minutes': getattr(settings, 'STAFF_IDLE_TIMEOUT_MINUTES', 30),
            'absolute_timeout_hours': getattr(settings, 'STAFF_ABSOLUTE_TIMEOUT_HOURS', 8),
            'recent_job_runs': recent_jobs,
            'last_backup_check': {
                'checked_at': last_backup.checked_at,
                'restore_tested': last_backup.restore_tested,
                'note': last_backup.note,
                'checked_by': last_backup.checked_by.username if last_backup.checked_by else None,
            } if last_backup else None,
        })


class StaffBackupCheckView(APIView):
    """Records and lists database backup & restore verification checks (TECH_ADMIN / SUPER_ADMIN)."""
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser, IsStaffIPAllowed]

    def get(self, request):
        if not has_capability(request.user, 'system.view'):
            return Response({'detail': 'Insufficient capability.'}, status=status.HTTP_403_FORBIDDEN)
        rows = [
            {
                'id': str(b.id),
                'checked_at': b.checked_at,
                'restore_tested': b.restore_tested,
                'note': b.note,
                'checked_by': b.checked_by.username if b.checked_by else None,
            }
            for b in BackupCheck.objects.select_related('checked_by').all()[:25]
        ]
        return Response({'results': rows})

    def post(self, request):
        if not has_capability(request.user, 'system.edit'):
            return Response({'detail': 'Insufficient capability.'}, status=status.HTTP_403_FORBIDDEN)
        b = BackupCheck.objects.create(
            restore_tested=bool(request.data.get('restore_tested', False)),
            note=(request.data.get('note') or '').strip(),
            checked_by=request.user,
        )
        _log_staff_event(
            request, request.user, 'STAFF_BACKUP_CHECK_RECORDED',
            category='SYSTEM', object_type='BackupCheck', object_id=b.id,
        )
        return Response({'id': str(b.id), 'checked_at': b.checked_at, 'restore_tested': b.restore_tested}, status=status.HTTP_201_CREATED)


class StaffExecutiveOverviewView(APIView):
    """Cross-client portfolio, revenue, SLA, and renewal overview for Console."""
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser, require_capability('contracts.view')]

    def get(self, request):
        from .models import Post, Site
        today = timezone.localdate()
        renewal_cutoff = today + timedelta(days=60)

        active_clients = Society.objects.filter(is_active=True)
        clients_by_type = {
            'SOCIETY': active_clients.filter(client_type='SOCIETY').count(),
            'HOSPITAL': active_clients.filter(client_type='HOSPITAL').count(),
            'OFFICE': active_clients.filter(client_type='OFFICE').count(),
        }
        renewals_due = active_clients.filter(
            Q(contract_status='RENEWAL_DUE') | Q(renewal_date__isnull=False, renewal_date__lte=renewal_cutoff)
        ).order_by('renewal_date')[:25]

        inv_agg = Invoice.objects.aggregate(
            draft_total=Sum('total_amount', filter=Q(status='DRAFT')),
            issued_total=Sum('total_amount', filter=Q(status='ISSUED')),
            paid_total=Sum('total_amount', filter=Q(status='PAID')),
        )

        total_complaints = Complaint.objects.count()
        resolved_complaints = Complaint.objects.filter(status__in=['RESOLVED', 'CLOSED']).count()
        sla_pct = round((resolved_complaints / total_complaints) * 100, 1) if total_complaints else 100.0

        return Response({
            'portfolio': {
                'total_active_clients': active_clients.count(),
                'clients_by_type': clients_by_type,
                'total_sites': Site.objects.filter(is_active=True).count(),
                'total_posts': Post.objects.count(),
            },
            'revenue': {
                'draft_total': str(inv_agg['draft_total'] or 0),
                'issued_total': str(inv_agg['issued_total'] or 0),
                'paid_total': str(inv_agg['paid_total'] or 0),
                'invoice_count': Invoice.objects.count(),
            },
            'operations': {
                'total_workers': WorkerProfile.objects.count(),
                'verified_workers': WorkerProfile.objects.filter(verification_status='VERIFIED').count(),
                'open_complaints': Complaint.objects.filter(status__in=['OPEN', 'IN_PROGRESS']).count(),
                'sla_compliance_pct': sla_pct,
            },
            'renewals_due_60d': [
                {
                    'id': str(s.id),
                    'name': s.name,
                    'client_type': s.client_type,
                    'contract_status': s.contract_status,
                    'renewal_date': s.renewal_date,
                }
                for s in renewals_due
            ],
        })


class StaffPayrollListCreateView(APIView):
    """
    Lists payroll runs (payroll.view) and prepares a DRAFT run from verified
    AttendanceEvent worked_minutes (payroll.prepare), excluding flagged attendance
    until approved and computing gross pay with Decimal precision.
    """
    permission_classes = [IsStaffConsoleEnabled, IsStaffPayrollEnabled, IsStaffUser]

    def get(self, request):
        if not has_capability(request.user, 'payroll.view'):
            return Response({'detail': 'Insufficient capability.'}, status=status.HTTP_403_FORBIDDEN)
        runs = PayrollRun.objects.select_related('prepared_by', 'approved_by').order_by('-created_at')[:50]
        return Response({
            'results': [
                {
                    'id': str(r.id),
                    'period_start': r.period_start,
                    'period_end': r.period_end,
                    'status': r.status,
                    'worker_count': r.worker_count,
                    'total_gross_amount': str(r.total_gross_amount),
                    'prepared_by': r.prepared_by.username if r.prepared_by else None,
                    'approved_by': r.approved_by.username if r.approved_by else None,
                    'created_at': r.created_at,
                }
                for r in runs
            ]
        })

    def post(self, request):
        if not has_capability(request.user, 'payroll.prepare'):
            return Response({'detail': 'Insufficient capability.'}, status=status.HTTP_403_FORBIDDEN)
        period_start = request.data.get('period_start')
        period_end = request.data.get('period_end')
        if not period_start or not period_end:
            return Response({'detail': 'period_start and period_end are required.'}, status=status.HTTP_400_BAD_REQUEST)

        events = AttendanceEvent.objects.select_related('worker__user', 'roster_entry').filter(
            roster_entry__date__gte=period_start,
            roster_entry__date__lte=period_end,
            clock_out_at__isnull=False,
            worked_minutes__gt=0,
        )
        per_worker = {}
        for ev in events:
            # Exclude flagged attendance unless explicitly approved
            has_unapproved_flag = (
                ev.time_mismatch_flag
                or ev.mock_location_flag
                or (bool((ev.flags or '').strip()) and 'APPROVED' not in ev.flags.upper())
            )
            if has_unapproved_flag:
                continue

            w = ev.worker
            wid = str(w.id)
            if wid not in per_worker:
                per_worker[wid] = {
                    'worker_id': wid,
                    'worker_name': w.user.get_full_name() or w.user.username,
                    'worked_minutes': 0,
                    'hourly_rate': Decimal(str(w.compensation_rate or '0.00')),
                }
            per_worker[wid]['worked_minutes'] += int(ev.worked_minutes)

        line_items = []
        total_gross = Decimal('0.00')
        for item in per_worker.values():
            hours = Decimal(item['worked_minutes']) / Decimal('60')
            gross = (hours * item['hourly_rate']).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
            total_gross += gross
            line_items.append({
                'worker_id': item['worker_id'],
                'worker_name': item['worker_name'],
                'worked_minutes': item['worked_minutes'],
                'hourly_rate': str(item['hourly_rate']),
                'gross_amount': str(gross),
            })

        total_gross = total_gross.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
        run = PayrollRun.objects.create(
            period_start=period_start,
            period_end=period_end,
            status='DRAFT',
            worker_count=len(line_items),
            total_gross_amount=total_gross,
            line_items=line_items,
            prepared_by=request.user,
        )
        _log_staff_event(
            request, request.user, 'STAFF_PAYROLL_PREPARED',
            category='FINANCE', object_type='PayrollRun', object_id=run.id,
            details={'worker_count': run.worker_count, 'total_gross_amount': str(run.total_gross_amount)},
        )
        return Response({
            'id': str(run.id),
            'status': run.status,
            'worker_count': run.worker_count,
            'total_gross_amount': str(run.total_gross_amount),
        }, status=status.HTTP_201_CREATED)


class StaffPayrollApproveView(APIView):
    """Approves a DRAFT PayrollRun, enforcing two-person maker/approver separation."""
    permission_classes = [
        IsStaffConsoleEnabled, IsStaffPayrollEnabled, IsStaffUser,
        IsStaffIPAllowed, require_capability('payroll.approve'),
    ]

    def post(self, request, pk):
        run = get_object_or_404(PayrollRun, pk=pk)
        if run.status != 'DRAFT':
            return Response({'detail': 'Only DRAFT payroll runs can be approved.'}, status=status.HTTP_400_BAD_REQUEST)
        require_maker_approver(run.prepared_by, request.user)
        run.approved_by = request.user
        run.status = 'APPROVED'
        run.save(update_fields=['approved_by', 'status'])
        _log_staff_event(
            request, request.user, 'STAFF_PAYROLL_APPROVED',
            category='FINANCE', object_type='PayrollRun', object_id=run.id,
        )
        return Response({'id': str(run.id), 'status': run.status, 'approved_by': request.user.username})


class StaffMeProfileView(APIView):
    """
    GET / PATCH /api/staff/me/
    Returns and updates the signed-in staff user's personalized profile
    (name, email, department) without allowing self-elevation of role or status.
    """
    permission_classes = [IsStaffConsoleEnabled, IsStaffUser]

    def _payload(self, user):
        profile = user.staff_profile
        eff_role = get_effective_staff_role(user)
        now = timezone.now()
        active_sessions = StaffSession.objects.filter(
            user=user, revoked_at__isnull=True, expires_at__gt=now
        ).count()
        return {
            **_serialize_staff_user(user),
            'first_name': user.first_name,
            'last_name': user.last_name,
            'last_access_review_at': profile.last_access_review_at,
            'created_at': profile.created_at,
            'capabilities': sorted(ROLE_CAPABILITIES.get(eff_role, set())),
            'active_sessions_count': active_sessions,
        }

    def get(self, request):
        return Response(self._payload(request.user))

    def patch(self, request):
        return Response(
            {'detail': 'Profile name, @altsan.com email, and department are allotted by Super Admin and cannot be self-changed.'},
            status=status.HTTP_403_FORBIDDEN,
        )
