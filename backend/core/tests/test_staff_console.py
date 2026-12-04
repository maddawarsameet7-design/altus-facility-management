import io
import os
import uuid
from datetime import date, timedelta
from unittest.mock import patch

import pytest
from django.contrib.auth import get_user_model
from django.core.exceptions import ImproperlyConfigured, ValidationError
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import DatabaseError, connection
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from core.capabilities import ROLE_CAPABILITIES, has_capability, require_maker_approver
from core.models import (
    AuditLog,
    BreakGlassGrant,
    Invoice,
    Notification,
    Society,
    StaffProfile,
    StaffSession,
    WorkerProfile,
)
from core.staff_auth import generate_totp_secret, issue_staff_tokens
from core.staff_auth import _totp_at

User = get_user_model()


def _create_staff(username, staff_role='OPS_MANAGER', mfa_enrolled=True, status='ACTIVE'):
    user = User.objects.create_user(
        username=username,
        email=f'{username}@altsan.test',
        password='StrongStaffPassword!99',
        role='STAFF',
        is_staff=(staff_role in ('SUPER_ADMIN', 'TECH_ADMIN')),
        is_active=True,
    )
    secret = generate_totp_secret() if mfa_enrolled else ''
    profile = StaffProfile.objects.create(
        user=user,
        staff_role=staff_role,
        department='Operations',
        status=status,
        mfa_enrolled=mfa_enrolled,
        totp_secret=secret,
    )
    return user, profile


def _auth_client_for_staff(user):
    client = APIClient()
    from rest_framework.test import APIRequestFactory
    req = APIRequestFactory().post('/api/staff/auth/mfa/verify/')
    tokens = issue_staff_tokens(user, req)
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
    return client, tokens


@pytest.mark.django_db
class TestStaffConsoleFeatureFlagAndIsolation:
    @override_settings(STAFF_CONSOLE_ENABLED=False)
    def test_flag_off_blocks_staff_endpoints(self):
        user, _ = _create_staff('ops_flag_off', 'SUPER_ADMIN')
        client = APIClient()
        res = client.post('/api/staff/auth/login/', {
            'username': user.username,
            'password': 'StrongStaffPassword!99',
        }, format='json')
        assert res.status_code in (401, 403)

    @override_settings(STAFF_CONSOLE_ENABLED=True)
    @pytest.mark.parametrize('client_role', ['CHAIRMAN', 'MEMBER', 'CLIENT_ADMIN', 'DEPARTMENT_HEAD', 'BILLING_CONTACT', 'AUDITOR', 'SUPERVISOR', 'WORKER'])
    def test_client_roles_cannot_access_staff_endpoints(self, client_role):
        user = User.objects.create_user(
            username=f'client_{client_role.lower()}',
            email=f'{client_role.lower()}@client.test',
            password='ClientPassword!99',
            role=client_role,
        )
        client = APIClient()
        client.force_authenticate(user=user)
        res = client.get('/api/staff/ops/control-room/')
        assert res.status_code == 403

        login_res = APIClient().post('/api/staff/auth/login/', {
            'username': user.username,
            'password': 'ClientPassword!99',
        }, format='json')
        assert login_res.status_code == 401


@pytest.mark.django_db
class TestStaffMFAAndSessions:
    @override_settings(STAFF_CONSOLE_ENABLED=True)
    def test_full_totp_enrollment_and_verify_flow(self):
        user, profile = _create_staff('new_staff', 'OPS_MANAGER', mfa_enrolled=False)
        client = APIClient()

        # Step 1: password only -> returns challenge_token, no JWT
        r1 = client.post('/api/staff/auth/login/', {
            'username': user.username,
            'password': 'StrongStaffPassword!99',
        }, format='json')
        assert r1.status_code == 200
        assert r1.data['mfa_required'] is True
        assert r1.data['mfa_enrolled'] is False
        assert 'access' not in r1.data
        challenge = r1.data['challenge_token']

        # Step 2a: start enrollment
        r2 = client.post('/api/staff/auth/mfa/enroll/', {'challenge_token': challenge}, format='json')
        assert r2.status_code == 200
        secret = r2.data['secret']
        assert 'otpauth://' in r2.data['otpauth_uri']

        # Step 2b: confirm enrollment with valid TOTP
        import time
        code = _totp_at(secret, int(time.time()) // 30)
        r3 = client.post('/api/staff/auth/mfa/enroll/', {
            'challenge_token': challenge,
            'code': code,
        }, format='json')
        assert r3.status_code == 200
        assert 'access' in r3.data
        assert len(r3.data['recovery_codes']) == 8

        profile.refresh_from_db()
        assert profile.mfa_enrolled is True
        # Recovery codes stored hashed, never plaintext
        for plain in r3.data['recovery_codes']:
            assert plain not in profile.recovery_codes_hashes

        # Subsequent login uses /mfa/verify/ with a recovery code (single-use)
        r4 = client.post('/api/staff/auth/login/', {
            'username': user.username,
            'password': 'StrongStaffPassword!99',
        }, format='json')
        rc = r3.data['recovery_codes'][0]
        r5 = client.post('/api/staff/auth/mfa/verify/', {
            'challenge_token': r4.data['challenge_token'],
            'code': rc,
        }, format='json')
        assert r5.status_code == 200
        assert 'access' in r5.data

        # Reusing same recovery code fails
        r6 = client.post('/api/staff/auth/mfa/verify/', {
            'challenge_token': r4.data['challenge_token'],
            'code': rc,
        }, format='json')
        assert r6.status_code == 401

    @override_settings(STAFF_CONSOLE_ENABLED=True)
    def test_token_without_mfa_claim_rejected_and_timeouts_enforced(self):
        from rest_framework_simplejwt.tokens import AccessToken
        user, _ = _create_staff('mfa_guard', 'OPS_MANAGER')

        # Token without mfa_verified=True is rejected
        raw_token = AccessToken.for_user(user)
        c = APIClient()
        c.credentials(HTTP_AUTHORIZATION=f'Bearer {str(raw_token)}')
        assert c.get('/api/staff/ops/control-room/').status_code == 401

        # Valid MFA session works
        auth_client, tokens = _auth_client_for_staff(user)
        assert auth_client.get('/api/staff/ops/control-room/').status_code == 200

        # Idle timeout (> 30 min) rejected
        sess = StaffSession.objects.filter(user=user, revoked_at__isnull=True).latest('created_at')
        sess.last_activity_at = timezone.now() - timedelta(minutes=31)
        sess.save(update_fields=['last_activity_at'])
        assert auth_client.get('/api/staff/ops/control-room/').status_code == 401

        # Fresh session revoked -> rejected
        auth_client2, tokens2 = _auth_client_for_staff(user)
        assert auth_client2.get('/api/staff/ops/control-room/').status_code == 200
        auth_client2.post('/api/staff/auth/sessions/revoke-all/', {}, format='json')
        assert auth_client2.get('/api/staff/ops/control-room/').status_code == 401


@pytest.mark.django_db
class TestCapabilityMatrixAndGovernance:
    @override_settings(STAFF_CONSOLE_ENABLED=True)
    def test_capability_matrix_all_roles(self):
        for role_name, expected_caps in ROLE_CAPABILITIES.items():
            user, _ = _create_staff(f'cap_{role_name.lower()}', role_name)
            for cap in expected_caps:
                assert has_capability(user, cap) is True
            assert has_capability(user, 'nonexistent.cap') is False

        auditor, _ = _create_staff('cap_auditor_check', 'AUDITOR')
        assert has_capability(auditor, 'audit.view_all') is True
        assert has_capability(auditor, 'staff.manage') is False
        assert has_capability(auditor, 'invoices.approve') is False

    @override_settings(STAFF_CONSOLE_ENABLED=True)
    def test_worker_masking_and_reasoned_reveal(self):
        w_user = User.objects.create_user(
            username='worker_masked_1',
            email='wm1@worker.test',
            password='WorkerPass!99',
            role='WORKER',
        )
        worker = WorkerProfile.objects.create(
            user=w_user,
            phone='+919876543210',
            bank_account_number='123456789012',
            bank_ifsc='HDFC0001234',
            compensation_rate=18500,
        )

        hr_user, _ = _create_staff('hr_mask_test', 'HR_PAYROLL')
        client, _ = _auth_client_for_staff(hr_user)

        list_res = client.get('/api/staff/workers/')
        assert list_res.status_code == 200
        row = next(r for r in list_res.data['results'] if r['id'] == str(worker.id))
        assert row['phone_masked'].endswith('3210')
        assert '987654' not in row['phone_masked']
        assert row['bank_account_masked'].endswith('9012')
        assert '12345678' not in row['bank_account_masked']
        assert row['compensation_rate_masked'] == '***'

        # Reveal requires reason
        bad_reveal = client.post(f'/api/staff/workers/{worker.id}/reveal/', {
            'field': 'phone',
            'reason': 'hi',
        }, format='json')
        assert bad_reveal.status_code == 400

        # Valid reveal logs AuditLog
        good_reveal = client.post(f'/api/staff/workers/{worker.id}/reveal/', {
            'field': 'phone',
            'reason': 'Verifying emergency contact after shift absence',
        }, format='json')
        assert good_reveal.status_code == 200
        assert good_reveal.data['value'] == '+919876543210'
        assert AuditLog.objects.filter(
            actor=hr_user,
            action='STAFF_PII_REVEAL',
            category='DATA_ACCESS',
            object_id=str(worker.id),
            field_name='phone',
        ).exists()

    @override_settings(STAFF_CONSOLE_ENABLED=True)
    def test_maker_approver_separation_on_invoice(self):
        soc = Society.objects.create(name='Acme Corp', client_type='OFFICE')
        fin1, _ = _create_staff('fin_maker', 'FINANCE')
        fin2, _ = _create_staff('fin_approver', 'FINANCE')

        c1, _ = _auth_client_for_staff(fin1)
        c2, _ = _auth_client_for_staff(fin2)

        create_res = c1.post('/api/staff/invoices/', {
            'society_id': str(soc.id),
            'invoice_number': 'INV-CON-001',
            'period_start': '2026-11-01',
            'period_end': '2026-11-30',
            'subtotal': '10000.00',
            'gst_amount': '1800.00',
            'total_amount': '11800.00',
        }, format='json')
        assert create_res.status_code == 201
        inv_id = create_res.data['id']

        # Same maker cannot approve
        self_approve = c1.post(f'/api/staff/invoices/{inv_id}/approve/', {}, format='json')
        assert self_approve.status_code == 403

        # Different approver succeeds
        other_approve = c2.post(f'/api/staff/invoices/{inv_id}/approve/', {}, format='json')
        assert other_approve.status_code == 200
        assert other_approve.data['status'] == 'ISSUED'

    @override_settings(STAFF_CONSOLE_ENABLED=True)
    def test_break_glass_grant_limits_and_notification(self):
        sa, _ = _create_staff('sa_bg', 'SUPER_ADMIN')
        ops, _ = _create_staff('ops_bg', 'OPS_MANAGER')
        c_sa, _ = _auth_client_for_staff(sa)

        # > 4 hours rejected
        too_long = c_sa.post('/api/staff/break-glass/', {
            'grantee_id': str(ops.id),
            'granted_role': 'TECH_ADMIN',
            'reason': 'Emergency production database investigation',
            'duration_hours': 6,
        }, format='json')
        assert too_long.status_code == 400

        # Valid 2-hour grant elevates ops temporarily & notifies super_admins
        ok = c_sa.post('/api/staff/break-glass/', {
            'grantee_id': str(ops.id),
            'granted_role': 'TECH_ADMIN',
            'reason': 'Emergency production telemetry investigation',
            'duration_hours': 2,
        }, format='json')
        assert ok.status_code == 201
        assert has_capability(ops, 'system.view') is True
        assert Notification.objects.filter(recipient=sa, notification_type='BREAK_GLASS').exists()

    @override_settings(STAFF_CONSOLE_ENABLED=True)
    def test_staff_email_domain_and_readonly_profile(self):
        sa, _ = _create_staff('sa_domain', 'SUPER_ADMIN')
        c_sa, _ = _auth_client_for_staff(sa)

        bad_email = c_sa.post('/api/staff/users/', {
            'email': 'outsider@gmail.com',
            'full_name': 'Outsider User',
            'staff_role': 'OPS_MANAGER',
            'password': 'StrongPassword!1234',
        }, format='json')
        assert bad_email.status_code == 400

        good_email = c_sa.post('/api/staff/users/', {
            'email': 'riya.ops@altsan.com',
            'full_name': 'Riya Sharma',
            'staff_role': 'OPS_MANAGER',
            'password': 'StrongPassword!1234',
        }, format='json')
        assert good_email.status_code == 201

        # Employees cannot self-change allotted profile name/email
        ops = User.objects.get(email='riya.ops@altsan.com')
        c_ops, _ = _auth_client_for_staff(ops)
        me_get = c_ops.get('/api/staff/me/')
        assert me_get.status_code == 200
        assert 'staff.manage' not in me_get.data['capabilities']

        me_patch = c_ops.patch('/api/staff/me/', {'full_name': 'Hacked Name'}, format='json')
        assert me_patch.status_code == 403

    @override_settings(STAFF_CONSOLE_ENABLED=True)
    def test_client_contract_edit_and_invite_admin(self):
        sa, _ = _create_staff('sa_client_admin', 'SUPER_ADMIN')
        c_sa, _ = _auth_client_for_staff(sa)

        soc_res = c_sa.post('/api/staff/clients/', {
            'name': 'Sahyadri Hospital',
            'client_type': 'HOSPITAL',
            'billing_email': 'billing@sahyadri.test',
            'site_name': 'Main Wing',
        }, format='json')
        assert soc_res.status_code == 201
        soc_id = soc_res.data['id']

        patch_res = c_sa.patch(f'/api/staff/clients/{soc_id}/contract/', {
            'contract_status': 'RENEWAL_DUE',
            'renewal_date': '2027-03-31',
            'rate_card': {'notes': 'Standard 24x7 hospital rate'},
        }, format='json')
        assert patch_res.status_code == 200
        assert patch_res.data['contract_status'] == 'RENEWAL_DUE'

        inv_res = c_sa.post(f'/api/staff/clients/{soc_id}/invite-admin/', {
            'email': 'head@sahyadri.test',
            'full_name': 'Dr. Kulkarni',
            'role': 'CLIENT_ADMIN',
            'password': 'ClientAdminPass!1',
        }, format='json')
        assert inv_res.status_code == 201
        assert inv_res.data['role'] == 'CLIENT_ADMIN'

    @override_settings(STAFF_CONSOLE_ENABLED=True)
    def test_executive_overview_and_payroll_maker_approver(self):
        hr, _ = _create_staff('hr_pay_maker', 'HR_PAYROLL')
        fin, _ = _create_staff('fin_pay_approver', 'FINANCE')
        c_hr, _ = _auth_client_for_staff(hr)
        c_fin, _ = _auth_client_for_staff(fin)

        # HR prepares payroll run
        prep = c_hr.post('/api/staff/payroll/', {
            'period_start': '2026-11-01',
            'period_end': '2026-11-30',
        }, format='json')
        assert prep.status_code == 201
        run_id = prep.data['id']

        # HR cannot approve (lacks payroll.approve + same maker)
        assert c_hr.post(f'/api/staff/payroll/{run_id}/approve/', {}, format='json').status_code == 403

        # Finance (different user with payroll.approve) approves
        app = c_fin.post(f'/api/staff/payroll/{run_id}/approve/', {}, format='json')
        assert app.status_code == 200
        assert app.data['status'] == 'APPROVED'

        # Executive overview works for FINANCE (contracts.view)
        ov = c_fin.get('/api/staff/executive/overview/')
        assert ov.status_code == 200
        assert 'portfolio' in ov.data and 'revenue' in ov.data and 'operations' in ov.data

    def test_audit_log_append_only_orm_and_db_trigger(self):
        entry = AuditLog.objects.create(
            action='IMMUTABILITY_TEST',
            category='SYSTEM',
            object_type='Test',
            object_id='1',
        )
        with pytest.raises(ValidationError):
            entry.action = 'TAMPERED'
            entry.save()

        with pytest.raises(ValidationError):
            entry.delete()

        with pytest.raises(ValidationError):
            AuditLog.objects.filter(id=entry.id).update(action='TAMPERED')

        with pytest.raises(ValidationError):
            AuditLog.objects.filter(id=entry.id).delete()

        # PostgreSQL trigger blocks raw SQL UPDATE/DELETE too
        if connection.vendor == 'postgresql':
            with pytest.raises(DatabaseError):
                with connection.cursor() as cursor:
                    cursor.execute("UPDATE core_auditlog SET action = 'TAMPERED' WHERE id = %s", [str(entry.id)])


@pytest.mark.django_db
class TestManagementCommandsAndSecurityChecks:
    def test_bootstrap_staff_and_retire_shared_accounts(self):
        # Create legacy shared account
        shared = User.objects.create_user(
            username='admin_altus',
            email='admin_altus@altsan.test',
            password='LegacyTempPassword!1',
            role='DIRECTOR',
            is_staff=True,
        )

        # Retire refuses when < 2 MFA-enrolled named SUPER_ADMINs exist
        with pytest.raises(CommandError):
            call_command('retire_shared_accounts', '--apply')

        # Bootstrap 2 named SUPER_ADMINs via env vars
        out = io.StringIO()
        with patch.dict(os.environ, {
            'STAFF_BOOTSTRAP_EMAIL': 'alice.ops@altsan.com',
            'STAFF_BOOTSTRAP_PASSWORD': 'AliceSuperSecret!123',
        }):
            call_command('bootstrap_staff', stdout=out)
        assert 'AliceSuperSecret' not in out.getvalue()

        with patch.dict(os.environ, {
            'STAFF_BOOTSTRAP_EMAIL': 'bob.sec@altsan.com',
            'STAFF_BOOTSTRAP_PASSWORD': 'BobSuperSecret!123',
        }):
            call_command('bootstrap_staff', stdout=out)

        # Still refuses until both have mfa_enrolled=True
        with pytest.raises(CommandError):
            call_command('retire_shared_accounts', '--apply')

        StaffProfile.objects.filter(user__email__in=['alice.ops@altsan.com', 'bob.sec@altsan.com']).update(mfa_enrolled=True)

        # Dry run succeeds without disabling
        dry_out = io.StringIO()
        call_command('retire_shared_accounts', stdout=dry_out)
        shared.refresh_from_db()
        assert shared.is_active is True

        # --apply disables shared account
        call_command('retire_shared_accounts', '--apply', stdout=dry_out)
        shared.refresh_from_db()
        assert shared.is_active is False

    @override_settings(DEBUG=False, STAFF_CONSOLE_ENABLED=True, STAFF_MFA_ISSUER='', SECRET_KEY='short')
    def test_security_checks_enforce_console_prod_config(self):
        from core.security_checks import validate_production_settings
        with patch.dict(os.environ, {
            'TESTING': 'False',
            'ALLOWED_HOSTS': 'api.altsan.com',
            'CORS_ALLOWED_ORIGINS': 'https://console.altsan.com',
            'DATABASE_URL': 'postgres://user:pass@localhost:5432/db',
            'OTP_HMAC_SECRET': 'a' * 40,
            'REDIS_URL': 'redis://localhost:6379/0',
            'SMS_PROVIDER': 'TWILIO',
            'TWILIO_ACCOUNT_SID': 'AC123',
            'TWILIO_AUTH_TOKEN': 'tok',
            'TWILIO_PHONE_NUMBER': '+1234567890',
            'PRIVATE_STORAGE_BUCKET': 'bucket',
        }):
            with pytest.raises(ImproperlyConfigured):
                validate_production_settings()

