from datetime import datetime, timedelta, timezone as dt_tz
from django.conf import settings
from django.utils import timezone
from rest_framework import exceptions
from rest_framework_simplejwt.authentication import JWTAuthentication


class WorkerAwareJWTAuthentication(JWTAuthentication):
    """
    Custom JWT Authentication extending SimpleJWT.
    1. Rejects inactive users.
    2. For workers: checks sessions_revoked_at and SUSPENDED/EXITED status.
    3. For staff (when STAFF_CONSOLE_ENABLED=True or STAFF role):
       - Rejects disabled StaffProfile.
       - Requires mfa_verified=True claim.
       - Enforces StaffSession revocation, 30-min idle timeout, and 8-hour absolute limit.
    """
    def get_user(self, validated_token):
        user = super().get_user(validated_token)

        if not user.is_active:
            raise exceptions.AuthenticationFailed("User account is inactive.", code='user_inactive')

        # Check worker status and session revocation
        if hasattr(user, 'worker_profile'):
            worker = user.worker_profile
            status = getattr(worker, 'verification_status', '') or ''
            if status in ['SUSPENDED', 'EXITED']:
                raise exceptions.AuthenticationFailed(
                    "Worker account is suspended or exited.",
                    code='worker_suspended'
                )

            revoked_at = getattr(worker, 'sessions_revoked_at', None)
            if revoked_at:
                iat = validated_token.get('iat')
                if iat:
                    token_issued_at = datetime.fromtimestamp(iat, tz=dt_tz.utc)
                    if token_issued_at <= revoked_at:
                        raise exceptions.AuthenticationFailed(
                            "Worker session has been revoked. Please log in again.",
                            code='session_revoked'
                        )

        # Staff Console session & MFA enforcement
        staff_jti = validated_token.get('staff_session_jti')
        is_staff_role = getattr(user, 'role', '') == 'STAFF'
        console_on = getattr(settings, 'STAFF_CONSOLE_ENABLED', False)

        if (is_staff_role or staff_jti) and console_on:
            profile = getattr(user, 'staff_profile', None)
            if not profile or profile.status != 'ACTIVE':
                raise exceptions.AuthenticationFailed(
                    "Staff account is disabled or missing profile.",
                    code='staff_disabled',
                )
            if validated_token.get('mfa_verified') is not True:
                raise exceptions.AuthenticationFailed(
                    "Staff token missing MFA verification.",
                    code='mfa_required',
                )
            if staff_jti:
                from .models import StaffSession
                session = StaffSession.objects.filter(jti=staff_jti, user=user).first()
                if not session or session.revoked_at is not None:
                    raise exceptions.AuthenticationFailed(
                        "Staff session has been revoked.",
                        code='session_revoked',
                    )
                now = timezone.now()
                if now >= session.expires_at:
                    raise exceptions.AuthenticationFailed(
                        "Staff session reached 8-hour absolute timeout.",
                        code='session_expired',
                    )
                idle_mins = getattr(settings, 'STAFF_IDLE_TIMEOUT_MINUTES', 30)
                if now - session.last_activity_at > timedelta(minutes=idle_mins):
                    raise exceptions.AuthenticationFailed(
                        "Staff session timed out due to inactivity.",
                        code='session_idle_timeout',
                    )
                session.last_activity_at = now
                session.save(update_fields=['last_activity_at'])

        return user
