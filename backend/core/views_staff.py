from django.contrib.auth import authenticate, get_user_model
from django.core.signing import BadSignature, SignatureExpired
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .capabilities import get_effective_staff_role, has_capability
from .models import AuditLog, StaffProfile, StaffSession
from .permissions import IsStaffConsoleEnabled, IsStaffUser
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
