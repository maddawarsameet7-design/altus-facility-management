"""
RFC 6238 TOTP MFA, hashed recovery codes, and StaffSession management for Altsan Console.
"""

import base64
import hashlib
import hmac
import secrets
import struct
import time
from datetime import timedelta
from urllib.parse import quote

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.core import signing
from django.utils import timezone
from rest_framework_simplejwt.tokens import RefreshToken

from .models import AuditLog, StaffSession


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


def verify_totp(secret, code, window=1):
    if not secret or not code:
        return False
    clean = str(code).strip()
    if len(clean) != 6 or not clean.isdigit():
        return False
    counter = int(time.time() // 30)
    for delta in range(-window, window + 1):
        if hmac.compare_digest(_totp_at(secret, counter + delta), clean):
            return True
    return False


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


def make_mfa_challenge_token(user):
    return signing.dumps({'uid': str(user.id), 'purpose': 'staff_mfa'}, salt='altsan-staff-mfa')


def parse_mfa_challenge_token(token, max_age=300):
    data = signing.loads(token, salt='altsan-staff-mfa', max_age=max_age)
    if data.get('purpose') != 'staff_mfa':
        raise signing.BadSignature('Invalid challenge purpose')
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
