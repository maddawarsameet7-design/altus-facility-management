"""
RFC 6238 TOTP MFA, encrypted TOTP secrets, single-use enrollment & challenge tokens,
hashed recovery codes, and StaffSession management for Altsan Console.
"""

import base64
import hashlib
import hmac
import secrets
import struct
import time
from datetime import timedelta
from urllib.parse import quote

from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.core import signing
from django.core.exceptions import ImproperlyConfigured
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework_simplejwt.tokens import RefreshToken

from .models import AuditLog, StaffChallengeConsumption, StaffEnrollmentToken, StaffSession

ENC_PREFIX = 'enc:v1:'


def _get_totp_fernet():
    raw_key = (getattr(settings, 'STAFF_TOTP_KEY', '') or '').strip()
    if not raw_key:
        if getattr(settings, 'DEBUG', False):
            raw_key = f"dev-totp-key-{getattr(settings, 'SECRET_KEY', 'local')}"
        else:
            raise ImproperlyConfigured('STAFF_TOTP_KEY must be configured when DEBUG=False.')
    digest = hashlib.sha256(raw_key.encode('utf-8')).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


def encrypt_totp_secret(secret: str) -> str:
    if not secret:
        return ''
    if secret.startswith(ENC_PREFIX):
        return secret
    token = _get_totp_fernet().encrypt(secret.encode('utf-8')).decode('ascii')
    return f"{ENC_PREFIX}{token}"


def decrypt_totp_secret(stored_secret: str) -> str:
    if not stored_secret:
        return ''
    if not stored_secret.startswith(ENC_PREFIX):
        return stored_secret
    token = stored_secret[len(ENC_PREFIX):].encode('ascii')
    try:
        return _get_totp_fernet().decrypt(token).decode('utf-8')
    except InvalidToken as exc:
        raise ValueError('Unable to decrypt TOTP secret.') from exc


def _get_challenge_signing_key() -> str:
    key = (getattr(settings, 'STAFF_CHALLENGE_SIGNING_KEY', '') or '').strip()
    secret_key = getattr(settings, 'SECRET_KEY', '') or ''
    jwt_key = getattr(settings, 'SIMPLE_JWT', {}).get('SIGNING_KEY') or secret_key
    if not key:
        if getattr(settings, 'DEBUG', False):
            return hashlib.sha256(f"dev-challenge::{secret_key}".encode('utf-8')).hexdigest()
        raise ImproperlyConfigured('STAFF_CHALLENGE_SIGNING_KEY must be configured.')
    if key == secret_key or key == jwt_key:
        raise ImproperlyConfigured('STAFF_CHALLENGE_SIGNING_KEY must differ from SECRET_KEY and JWT signing key.')
    return key


def generate_totp_secret():
    return base64.b32encode(secrets.token_bytes(20)).decode('ascii').rstrip('=')


def _totp_at(secret, counter):
    padded = secret.upper() + '=' * ((8 - len(secret) % 8) % 8)
    key = base64.b32decode(padded, casefold=True)
    msg = struct.pack('>Q', counter)
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    code_int = struct.unpack('>I', digest[offset:offset + 4])[0] & 0x7FFFFFFF
    return f"{code_int % 1000000:06d}"


def get_totp_uri(secret, username, issuer=None):
    iss = issuer or getattr(settings, 'STAFF_MFA_ISSUER', 'Altsan Console')
    return f"otpauth://totp/{quote(iss)}:{quote(username)}?secret={secret}&issuer={quote(iss)}"


def verify_totp_step(secret, code, last_step=None, window=1):
    """
    Verifies a 6-digit TOTP code within +/- `window` 30-second steps and enforces
    replay protection (step must be strictly greater than `last_step`).
    Returns (is_valid, matched_step).
    """
    if not secret or not code:
        return False, None
    clean = str(code).strip()
    if len(clean) != 6 or not clean.isdigit():
        return False, None
    plain_secret = decrypt_totp_secret(secret)
    counter = int(time.time() // 30)
    for delta in range(-window, window + 1):
        step = counter + delta
        if hmac.compare_digest(_totp_at(plain_secret, step), clean):
            if last_step is not None and step <= last_step:
                return False, None
            return True, step
    return False, None


def verify_totp(secret, code, window=1):
    valid, _ = verify_totp_step(secret, code, last_step=None, window=window)
    return valid


def generate_recovery_codes(count=8):
    plain = [f"{secrets.token_hex(3)}-{secrets.token_hex(3)}" for _ in range(count)]
    hashed = [make_password(c) for c in plain]
    return plain, hashed


def verify_and_consume_recovery_code(staff_profile, code):
    clean = (code or '').strip()
    if not clean:
        return False
    hashes = list(staff_profile.recovery_codes_hashes or [])
    for idx, h in enumerate(hashes):
        if check_password(clean, h):
            hashes.pop(idx)
            staff_profile.recovery_codes_hashes = hashes
            staff_profile.save(update_fields=['recovery_codes_hashes', 'updated_at'])
            return True
    return False


def _hash_enrollment_token(raw_token: str) -> str:
    key = _get_challenge_signing_key().encode('utf-8')
    return hmac.new(key, raw_token.encode('utf-8'), hashlib.sha256).hexdigest()


def create_enrollment_token(staff_profile, created_by=None, hours=24) -> str:
    raw_token = secrets.token_urlsafe(32)
    now = timezone.now()
    with transaction.atomic():
        StaffEnrollmentToken.objects.filter(
            staff_profile=staff_profile,
            used_at__isnull=True,
        ).update(used_at=now)
        StaffEnrollmentToken.objects.create(
            staff_profile=staff_profile,
            email=staff_profile.user.email,
            token_hash=_hash_enrollment_token(raw_token),
            expires_at=now + timedelta(hours=hours),
            created_by=created_by,
        )
    return raw_token


def get_valid_enrollment_token(raw_token: str, email: str):
    if not raw_token or not email:
        return None
    token_hash = _hash_enrollment_token(raw_token.strip())
    now = timezone.now()
    return (
        StaffEnrollmentToken.objects.select_related('staff_profile__user')
        .filter(
            token_hash=token_hash,
            email__iexact=email.strip(),
            used_at__isnull=True,
            expires_at__gt=now,
        )
        .first()
    )


def make_mfa_challenge_token(user):
    payload = {
        'uid': str(user.id),
        'jti': secrets.token_hex(16),
        'purpose': 'staff_mfa',
    }
    return signing.dumps(
        payload,
        key=_get_challenge_signing_key(),
        salt='altsan-staff-mfa-v2',
    )


def parse_mfa_challenge_token(token, max_age=300, consume=True):
    if max_age > 300:
        max_age = 300
    data = signing.loads(
        token,
        key=_get_challenge_signing_key(),
        salt='altsan-staff-mfa-v2',
        max_age=max_age,
    )
    if data.get('purpose') != 'staff_mfa' or not data.get('jti') or not data.get('uid'):
        raise signing.BadSignature('Invalid challenge payload')
    if consume:
        try:
            with transaction.atomic():
                StaffChallengeConsumption.objects.create(
                    jti=data['jti'],
                    user_id=data['uid'],
                )
        except IntegrityError as exc:
            raise signing.BadSignature('Challenge token already consumed') from exc
    return data['uid']


def get_client_ip(request):
    xff = request.META.get('HTTP_X_FORWARDED_FOR')
    if xff:
        return xff.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR')


def issue_staff_tokens(user, request):
    now = timezone.now()
    abs_hours = getattr(settings, 'STAFF_ABSOLUTE_TIMEOUT_HOURS', 8)
    jti = secrets.token_hex(16)
    ip = get_client_ip(request)
    ua = (request.META.get('HTTP_USER_AGENT') or '')[:255]

    session = StaffSession.objects.create(
        user=user,
        jti=jti,
        ip_address=ip,
        user_agent=ua,
        last_activity_at=now,
        expires_at=now + timedelta(hours=abs_hours),
    )

    refresh = RefreshToken.for_user(user)
    refresh['mfa_verified'] = True
    refresh['staff_session_jti'] = session.jti
    refresh.access_token['mfa_verified'] = True
    refresh.access_token['staff_session_jti'] = session.jti

    AuditLog.objects.create(
        actor=user,
        action='STAFF_LOGIN',
        category='SECURITY',
        target_model='StaffSession',
        target_id=session.id,
        object_type='StaffSession',
        object_id=str(session.id),
        reason='Staff TOTP MFA verified login',
        ip_address=ip,
        user_agent=ua,
    )
    return {
        'access': str(refresh.access_token),
        'refresh': str(refresh),
        'session_id': str(session.id),
        'expires_at': session.expires_at.isoformat(),
    }
