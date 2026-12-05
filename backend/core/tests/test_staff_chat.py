import io
import logging
import os
import uuid
from datetime import timedelta
from unittest.mock import patch
import pytest
from PIL import Image
from django.contrib.auth import get_user_model
from django.core.exceptions import ImproperlyConfigured
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient, APIRequestFactory

from core.consumers import validate_staff_ws_session_sync
from core.models import (
    AuditLog,
    ChannelMember,
    ChatChannel,
    DeletedChatAudit,
    MessageAttachment,
    StaffChatMessage,
    StaffProfile,
    StaffSession,
    WorkerProfile,
)
from core.staff_auth import encrypt_totp_secret, generate_totp_secret, issue_staff_tokens

User = get_user_model()


def _staff(username, role='OPS_MANAGER'):
    u = User.objects.create_user(
        username=username, email=f'{username}@altsan.com', password='StrongPassword!99',
        role='STAFF', is_staff=(role in ('SUPER_ADMIN', 'TECH_ADMIN')), is_active=True,
    )
    StaffProfile.objects.create(
        user=u, staff_role=role, status='ACTIVE', mfa_enrolled=True,
        totp_secret=encrypt_totp_secret(generate_totp_secret()),
    )
    c = APIClient()
    tokens = issue_staff_tokens(u, APIRequestFactory().post('/api/staff/auth/mfa/verify/'))
    c.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
    return u, c, tokens


@pytest.mark.django_db
class TestInternalStaffChat:
    @override_settings(STAFF_CONSOLE_ENABLED=True, STAFF_CHAT_ENABLED=False)
    def test_chat_flag_off_returns_404(self):
        _, c, _ = _staff('chat_off', 'OPS_MANAGER')
        assert c.get('/api/staff/chat/channels/').status_code == 404

    @override_settings(STAFF_CONSOLE_ENABLED=True, STAFF_CHAT_ENABLED=True)
    def test_ws_auth_membership_and_session_revocation(self):
        from rest_framework_simplejwt.tokens import AccessToken
        u1, _, tok1 = _staff('ws_u1', 'OPS_MANAGER')
        u2, _, _ = _staff('ws_u2', 'OPS_MANAGER')
        ch = ChatChannel.objects.create(channel_type='GROUP', name='ops-desk', created_by=u1)
        ChannelMember.objects.create(channel=ch, user=u1)

        # Token without mfa_verified rejected
        raw_no_mfa = str(AccessToken.for_user(u1))
        assert validate_staff_ws_session_sync({'query_string': f'token={raw_no_mfa}'.encode(), 'headers': []}, str(ch.id)) is None

        # Non-member rejected
        _, _, tok2 = _staff('ws_u3', 'OPS_MANAGER')
        assert validate_staff_ws_session_sync({'query_string': f"token={tok2['access']}".encode(), 'headers': []}, str(ch.id)) is None

        # Valid member accepted
        assert validate_staff_ws_session_sync({'query_string': f"token={tok1['access']}".encode(), 'headers': []}, str(ch.id)) == u1

        # Revoked session disconnected
        StaffSession.objects.filter(user=u1).update(revoked_at=timezone.now())
        assert validate_staff_ws_session_sync({'query_string': f"token={tok1['access']}".encode(), 'headers': []}, str(ch.id)) is None

        # Idle-timed-out or expired session rejected
        u4, _, tok4 = _staff('ws_u4', 'OPS_MANAGER')
        ChannelMember.objects.create(channel=ch, user=u4)
        StaffSession.objects.filter(user=u4).update(last_activity_at=timezone.now() - timedelta(minutes=31))
        assert validate_staff_ws_session_sync({'query_string': f"token={tok4['access']}".encode(), 'headers': []}, str(ch.id)) is None

        u5, _, tok5 = _staff('ws_u5', 'OPS_MANAGER')
        ChannelMember.objects.create(channel=ch, user=u5)
        StaffSession.objects.filter(user=u5).update(expires_at=timezone.now() - timedelta(minutes=1))
        assert validate_staff_ws_session_sync({'query_string': f"token={tok5['access']}".encode(), 'headers': []}, str(ch.id)) is None

    @override_settings(
        STAFF_CONSOLE_ENABLED=True,
        STAFF_CHAT_ENABLED=True,
        STAFF_CHAT_ATTACHMENTS_ENABLED=True,
        STAFF_CHAT_MAX_ATTACHMENT_BYTES=50000,
    )
    def test_privacy_redaction_idempotency_attachments_edit_delete_and_dm_access(self, caplog):
        u1, c1, _ = _staff('chat_u1', 'OPS_MANAGER')
        u2, c2, _ = _staff('chat_u2', 'OPS_MANAGER')
        sa1, c_sa1, _ = _staff('chat_sa1', 'SUPER_ADMIN')
        sa2, c_sa2, _ = _staff('chat_sa2', 'SUPER_ADMIN')
        sa3, c_sa3, _ = _staff('chat_sa3', 'SUPER_ADMIN')

        wu = User.objects.create_user(username='cw', email='cw@w.test', password='Pw!123456', role='WORKER')
        wp = WorkerProfile.objects.create(user=wu, phone='+919876543210')

        ch_res = c1.post('/api/staff/chat/channels/', {
            'channel_type': 'GROUP', 'name': 'ops-general', 'member_ids': [str(u2.id)],
        }, format='json')
        assert ch_res.status_code == 201
        cid = ch_res.data['id']

        # Non-member sa1 blocked
        assert c_sa1.get(f'/api/staff/chat/channels/{cid}/messages/').status_code == 403

        # Redaction of Aadhaar-like 12-digit, IFSC, bank account, phone, and masked #worker card
        client_uuid = str(uuid.uuid4())
        secret_phrase = 'TOP_SECRET_CHAT_BODY_XYZ99'
        with caplog.at_level(logging.DEBUG):
            m1 = c1.post(f'/api/staff/chat/channels/{cid}/messages/', {
                'body': f'{secret_phrase} Aadhaar 1234 5678 9012 IFSC HDFC0001234 Acct 99887766554433 Phone 9876543210 #worker:{wp.id}',
                'client_uuid': client_uuid,
            }, format='json')
        assert m1.status_code == 201
        assert '[REDACTED-ID]' in m1.data['body']
        assert '[REDACTED-IFSC]' in m1.data['body']
        assert '[REDACTED-BANK]' in m1.data['body']
        assert '[REDACTED-PHONE]' in m1.data['body']
        assert m1.data['record_cards'][0]['phone_masked'].endswith('3210')
        assert '987654' not in str(m1.data)
        assert secret_phrase not in caplog.text

        # Removed member cannot post
        ChannelMember.objects.filter(channel_id=cid, user=u2).delete()
        assert c2.post(f'/api/staff/chat/channels/{cid}/messages/', {'body': 'hello'}, format='json').status_code == 403

        # Idempotent retry with same client_uuid returns existing message
        m1_dup = c1.post(f'/api/staff/chat/channels/{cid}/messages/', {
            'body': 'duplicate', 'client_uuid': client_uuid,
        }, format='json')
        assert m1_dup.status_code == 200
        assert m1_dup.data['id'] == m1.data['id']

        # Edit within 10 minutes keeps history; after 10 minutes fails
        mid = m1.data['id']
        assert c1.patch(f'/api/staff/chat/messages/{mid}/', {'body': 'Updated note'}, format='json').status_code == 200
        StaffChatMessage.objects.filter(id=mid).update(created_at=timezone.now() - timedelta(minutes=11))
        assert c1.patch(f'/api/staff/chat/messages/{mid}/', {'body': 'Too late'}, format='json').status_code == 400

        # Attachment validation: bad MIME, oversized, ID doc outside HR, EXIF strip, pending scan cannot download
        bad_file = SimpleUploadedFile('evil.exe', b'MZ', content_type='application/x-msdownload')
        assert c1.post(f'/api/staff/chat/attachments/{mid}/', {'file': bad_file}).status_code == 400

        huge_pdf = SimpleUploadedFile('huge.pdf', b'%PDF-1.4' + b'0' * 60000, content_type='application/pdf')
        assert c1.post(f'/api/staff/chat/attachments/{mid}/', {'file': huge_pdf}).status_code == 400

        buf = io.BytesIO()
        Image.new('RGB', (16, 16), color='blue').save(buf, format='PNG')
        img = SimpleUploadedFile('private_secret_filename_99.png', buf.getvalue(), content_type='image/png')
        assert c1.post(f'/api/staff/chat/attachments/{mid}/', {'file': img, 'is_id_document': 'true'}).status_code == 403

        with caplog.at_level(logging.DEBUG):
            img_ok = SimpleUploadedFile('private_secret_filename_99.png', buf.getvalue(), content_type='image/png')
            att_img = c1.post(f'/api/staff/chat/attachments/{mid}/', {'file': img_ok})
        assert att_img.status_code == 201
        assert 'private_secret_filename_99' not in caplog.text

        pdf = SimpleUploadedFile('report.pdf', b'%PDF-1.4', content_type='application/pdf')
        att_res = c1.post(f'/api/staff/chat/attachments/{mid}/', {'file': pdf}).status_code
        assert att_res == 201
        att = MessageAttachment.objects.filter(message_id=mid, content_type='application/pdf').first()
        assert c1.get(f'/api/staff/chat/attachments/{att.id}/').status_code == 403  # PENDING scan

        # Delete moves to DeletedChatAudit
        assert c1.delete(f'/api/staff/chat/messages/{mid}/').status_code == 200
        assert DeletedChatAudit.objects.filter(original_message_id=mid).exists()

        # DM access requires reason + 2 distinct SUPER_ADMIN approvals
        ChannelMember.objects.create(channel_id=cid, user=u2)
        dm = c1.post('/api/staff/chat/channels/', {'channel_type': 'DM', 'peer_user_id': str(u2.id)}, format='json')
        dm_id = dm.data['id']
        assert c_sa1.get(f'/api/staff/chat/channels/{dm_id}/messages/').status_code == 403

        req = c_sa1.post('/api/staff/chat/dm-access/', {
            'action': 'request', 'channel_id': dm_id, 'reason': 'Compliance audit investigation #44',
        }, format='json')
        gid = req.data['id']
        assert c_sa1.post('/api/staff/chat/dm-access/', {'action': 'approve', 'grant_id': gid}, format='json').status_code == 403
        assert c_sa2.post('/api/staff/chat/dm-access/', {'action': 'approve', 'grant_id': gid}, format='json').status_code == 200
        assert c_sa2.post('/api/staff/chat/dm-access/', {'action': 'approve', 'grant_id': gid}, format='json').status_code == 403
        assert c_sa3.post('/api/staff/chat/dm-access/', {'action': 'approve', 'grant_id': gid}, format='json').status_code == 200
        assert c_sa1.get(f'/api/staff/chat/channels/{dm_id}/messages/').status_code == 200
        assert AuditLog.objects.filter(action='STAFF_DM_ADMIN_READ', object_id=dm_id).exists()

    @override_settings(
        DEBUG=False,
        STAFF_CONSOLE_ENABLED=True,
        STAFF_MFA_ISSUER='Altsan Console',
        SECRET_KEY='x' * 40,
        STAFF_TOTP_KEY='y' * 40,
        STAFF_CHALLENGE_SIGNING_KEY='z' * 40,
        STAFF_CHAT_ENABLED=True,
        STAFF_CHAT_ATTACHMENTS_ENABLED=True,
        STAFF_CHAT_SCANNER_URL='',
        STAFF_CHAT_CLAMAV_ENABLED=False,
        REDIS_URL='',
    )
    def test_chat_redis_and_attachment_scanner_startup_checks(self):
        from core.security_checks import validate_production_settings
        with patch.dict(os.environ, {
            'TESTING': 'False',
            'ALLOWED_HOSTS': 'api.altsan.com',
            'CORS_ALLOWED_ORIGINS': 'https://console.altsan.com',
            'DATABASE_URL': 'postgres://user:pass@localhost:5432/db',
            'OTP_HMAC_SECRET': 'o' * 40,
            'SMS_PROVIDER': 'TWILIO',
            'TWILIO_ACCOUNT_SID': 'AC123',
            'TWILIO_AUTH_TOKEN': 'tok',
            'TWILIO_PHONE_NUMBER': '+1234567890',
            'PRIVATE_STORAGE_BUCKET': 'bucket',
        }, clear=False):
            os.environ.pop('REDIS_URL', None)
            with pytest.raises(ImproperlyConfigured):
                validate_production_settings()

