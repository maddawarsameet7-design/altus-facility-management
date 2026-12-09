import io
import os
import time
from datetime import date, datetime, timedelta, timezone as dt_tz
from decimal import Decimal
from unittest.mock import patch

import pytest
from django.contrib.auth import get_user_model
from django.core import signing
from django.core.exceptions import ImproperlyConfigured, ValidationError
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import DatabaseError, connection
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient, APIRequestFactory

from core.capabilities import ROLE_CAPABILITIES, has_capability
from core.models import (
    AttendanceEvent,
    AuditLog,
    BreakGlassGrant,
    DailyRoster,
    Invoice,
    Notification,
    Post,
    Shift,
    Site,
    Society,
    StaffEnrollmentToken,
    StaffProfile,
    StaffSession,
    WorkerProfile,
)
from core.staff_auth import (
    _totp_at,
    create_enrollment_token,
    encrypt_totp_secret,
    generate_totp_secret,
    issue_staff_tokens,
    make_mfa_challenge_token,
    parse_mfa_challenge_token,
)

User = get_user_model()


def _create_staff(username, staff_role='OPS_MANAGER', mfa_enrolled=True, status='ACTIVE'):
    user = User.objects.create_user(
        username=username,
        email=f'{username}@altsan.com',
        password='StrongStaffPassword!99',
        role='STAFF',
        is_staff=(staff_role in ('SUPER_ADMIN', 'TECH_ADMIN')),
        is_active=True,
    )
    secret = encrypt_totp_secret(generate_totp_secret()) if mfa_enrolled else ''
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
class TestStaffMFAEnrollmentSecurityAndLockout:
    @override_settings(STAFF_CONSOLE_ENABLED=True)
    def test_password_alone_cannot_enroll_and_director_migrated_blocked(self):
        # Unenrolled STAFF user
        user, _ = _create_staff('unenrolled_staff', 'OPS_MANAGER', mfa_enrolled=False)
        client = APIClient()
        r1 = client.post('/api/staff/auth/login/', {
            'username': user.username,
            'password': 'StrongStaffPassword!99',
        }, format='json')
        assert r1.status_code == 403
        assert 'challenge_token' not in r1.data
        assert 'secret' not in r1.data
        assert 'otpauth_uri' not in r1.data
        assert 'Contact your administrator' in r1.data['detail']

        # DIRECTOR-migrated SUPER_ADMIN without MFA cannot enroll with password alone
        dir_user = User.objects.create_user(
            username='migrated_dir',
            email='migrated_dir@altsan.com',
            password='DirectorPassword!99',
            role='DIRECTOR',
            is_staff=True,
        )
        StaffProfile.objects.create(
            user=dir_user,
            staff_role='SUPER_ADMIN',
            status='ACTIVE',
            mfa_enrolled=False,
        )
        r_dir = client.post('/api/staff/auth/login/', {
            'username': dir_user.username,
            'password': 'DirectorPassword!99',
        }, format='json')
        assert r_dir.status_code == 403
        assert 'challenge_token' not in r_dir.data

        # Direct enrollment without token is rejected
        r_no_tok = client.post('/api/staff/auth/mfa/enroll/', {
            'email': user.email,
        }, format='json')
        assert r_no_tok.status_code == 400

    @override_settings(STAFF_CONSOLE_ENABLED=True)
    def test_invitation_token_enrollment_encryption_and_replay(self):
        sa, _ = _create_staff('sa_inviter', 'SUPER_ADMIN')
        c_sa, _ = _auth_client_for_staff(sa)

        # SUPER_ADMIN creates a new staff user -> receives one-time enrollment_token
        create_res = c_sa.post('/api/staff/users/', {
            'email': 'ananya.ops@altsan.com',
            'full_name': 'Ananya Rao',
            'staff_role': 'OPS_MANAGER',
            'password': 'AnanyaStrongPass!99',
        }, format='json')
        assert create_res.status_code == 201
        inv_token = create_res.data['enrollment_token']
        assert StaffEnrollmentToken.objects.filter(email='ananya.ops@altsan.com').exists()

        anon = APIClient()
        # Wrong email bound check
        bad_email = anon.post('/api/staff/auth/mfa/enroll/', {
            'enrollment_token': inv_token,
            'email': 'wrong@altsan.com',
        }, format='json')
        assert bad_email.status_code == 401

        # Valid token starts enrollment and returns secret once
        r2 = anon.post('/api/staff/auth/mfa/enroll/', {
            'enrollment_token': inv_token,
            'email': 'ananya.ops@altsan.com',
        }, format='json')
        assert r2.status_code == 200
        plain_secret = r2.data['secret']
        assert 'otpauth://' in r2.data['otpauth_uri']

        # DB stores encrypted secret, never plaintext
        stored = StaffProfile.objects.values_list('totp_secret', flat=True).get(user__email='ananya.ops@altsan.com')
        assert stored.startswith('enc:v1:')
        assert plain_secret not in stored

        # Confirm enrollment with valid TOTP
        step = int(time.time()) // 30
        code = _totp_at(plain_secret, step)
        r3 = anon.post('/api/staff/auth/mfa/enroll/', {
            'enrollment_token': inv_token,
            'email': 'ananya.ops@altsan.com',
            'code': code,
        }, format='json')
        assert r3.status_code == 200
        assert 'access' in r3.data
        assert len(r3.data['recovery_codes']) == 8

        # Reusing the same invitation token is rejected
        reused = anon.post('/api/staff/auth/mfa/enroll/', {
            'enrollment_token': inv_token,
            'email': 'ananya.ops@altsan.com',
        }, format='json')
        assert reused.status_code == 401

        # Expired invitation token is rejected
        user2, prof2 = _create_staff('exp_staff', 'OPS_MANAGER', mfa_enrolled=False)
        exp_tok = create_enrollment_token(prof2, created_by=sa, hours=24)
        StaffEnrollmentToken.objects.filter(staff_profile=prof2).update(
            expires_at=timezone.now() - timedelta(minutes=1)
        )
        assert anon.post('/api/staff/auth/mfa/enroll/', {
            'enrollment_token': exp_tok,
            'email': user2.email,
        }, format='json').status_code == 401

        # Login with TOTP: replay of same step code is rejected
        r4 = anon.post('/api/staff/auth/login/', {
            'username': 'ananya.ops@altsan.com'.split('@')[0],
            'password': 'AnanyaStrongPass!99',
        }, format='json')
        assert r4.status_code == 200
        replay = anon.post('/api/staff/auth/mfa/verify/', {
            'challenge_token': r4.data['challenge_token'],
            'code': code,
        }, format='json')
        assert replay.status_code == 401

        # Fresh login + recovery code works once, then fails on reuse
        r5 = anon.post('/api/staff/auth/login/', {
            'username': 'ananya.ops',
            'password': 'AnanyaStrongPass!99',
        }, format='json')
        rc = r3.data['recovery_codes'][0]
        r6 = anon.post('/api/staff/auth/mfa/verify/', {
            'challenge_token': r5.data['challenge_token'],
            'code': rc,
        }, format='json')
        assert r6.status_code == 200
        assert AuditLog.objects.filter(action='STAFF_RECOVERY_CODE_USED').exists()

        r7 = anon.post('/api/staff/auth/login/', {
            'email': 'ananya.ops@altsan.com',
            'password': 'AnanyaStrongPass!99',
        }, format='json')
        assert anon.post('/api/staff/auth/mfa/verify/', {
            'challenge_token': r7.data['challenge_token'],
            'code': rc,
        }, format='json').status_code == 401

    @override_settings(STAFF_CONSOLE_ENABLED=True)
    def test_totp_lockout_after_5_failures_and_super_admin_alert(self):
        sa, _ = _create_staff('sa_lock_watcher', 'SUPER_ADMIN')
        user, prof = _create_staff('lock_target', 'OPS_MANAGER', mfa_enrolled=True)
        anon = APIClient()

        for _ in range(5):
            ch = make_mfa_challenge_token(user)
            res = anon.post('/api/staff/auth/mfa/verify/', {
                'challenge_token': ch,
                'code': '000000',
            }, format='json')
            assert res.status_code == 401

        prof.refresh_from_db()
        assert prof.failed_mfa_attempts == 5
        assert prof.mfa_locked_until is not None and prof.mfa_locked_until > timezone.now()
        assert AuditLog.objects.filter(action='STAFF_MFA_LOCKED', object_id=str(prof.id)).exists()
        assert Notification.objects.filter(recipient=sa, notification_type='MFA_LOCKOUT').exists()

        # Subsequent login is blocked while locked
        locked_login = anon.post('/api/staff/auth/login/', {
            'username': user.username,
            'password': 'StrongStaffPassword!99',
        }, format='json')
        assert locked_login.status_code == 403

    @override_settings(STAFF_CONSOLE_ENABLED=True)
    def test_challenge_token_distinct_key_single_use_and_expiry(self):
        user, _ = _create_staff('chal_user', 'OPS_MANAGER', mfa_enrolled=True)
        # Token signed with SECRET_KEY instead of STAFF_CHALLENGE_SIGNING_KEY fails
        forged = signing.dumps(
            {'uid': str(user.id), 'jti': 'forged1', 'purpose': 'staff_mfa'},
            salt='altsan-staff-mfa-v2',
        )
        with pytest.raises(signing.BadSignature):
            parse_mfa_challenge_token(forged)

        # Valid challenge token is single-use
        tok = make_mfa_challenge_token(user)
        assert parse_mfa_challenge_token(tok, max_age=300, consume=True) == str(user.id)
        with pytest.raises(signing.BadSignature):
            parse_mfa_challenge_token(tok, max_age=300, consume=True)

        # Expired (> 5 min) fails
        tok2 = make_mfa_challenge_token(user)
        with pytest.raises(signing.SignatureExpired):
            parse_mfa_challenge_token(tok2, max_age=-1, consume=True)

    @override_settings(STAFF_CONSOLE_ENABLED=True)
    def test_token_without_mfa_claim_rejected_and_timeouts_enforced(self):
        from rest_framework_simplejwt.tokens import AccessToken
        user, _ = _create_staff('mfa_guard', 'OPS_MANAGER')

        raw_token = AccessToken.for_user(user)
        c = APIClient()
        c.credentials(HTTP_AUTHORIZATION=f'Bearer {str(raw_token)}')
        assert c.get('/api/staff/ops/control-room/').status_code == 401

        auth_client, _ = _auth_client_for_staff(user)
        assert auth_client.get('/api/staff/ops/control-room/').status_code == 200

        sess = StaffSession.objects.filter(user=user, revoked_at__isnull=True).latest('created_at')
        sess.last_activity_at = timezone.now() - timedelta(minutes=31)
        sess.save(update_fields=['last_activity_at'])
        assert auth_client.get('/api/staff/ops/control-room/').status_code == 401

        auth_client2, _ = _auth_client_for_staff(user)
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

        bad_reveal = client.post(f'/api/staff/workers/{worker.id}/reveal/', {
            'field': 'phone',
            'reason': 'hi',
        }, format='json')
        assert bad_reveal.status_code == 400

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

    @override_settings(STAFF_CONSOLE_ENABLED=True, STAFF_PAYROLL_ENABLED=False, STAFF_INVOICES_ENABLED=False)
    def test_payroll_and_invoices_return_404_when_flags_off(self):
        sa, _ = _create_staff('sa_flags_off', 'SUPER_ADMIN')
        c_sa, _ = _auth_client_for_staff(sa)
        assert c_sa.get('/api/staff/invoices/').status_code == 404
        assert c_sa.get('/api/staff/payroll/').status_code == 404

    @override_settings(STAFF_CONSOLE_ENABLED=True, STAFF_INVOICES_ENABLED=True)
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

        assert c1.post(f'/api/staff/invoices/{inv_id}/approve/', {}, format='json').status_code == 403
        other_approve = c2.post(f'/api/staff/invoices/{inv_id}/approve/', {}, format='json')
        assert other_approve.status_code == 200
        assert other_approve.data['status'] == 'ISSUED'

    @override_settings(STAFF_CONSOLE_ENABLED=True)
    def test_break_glass_grant_limits_and_notification(self):
        sa, _ = _create_staff('sa_bg', 'SUPER_ADMIN')
        ops, _ = _create_staff('ops_bg', 'OPS_MANAGER')
        c_sa, _ = _auth_client_for_staff(sa)

        too_long = c_sa.post('/api/staff/break-glass/', {
            'grantee_id': str(ops.id),
            'granted_role': 'TECH_ADMIN',
            'reason': 'Emergency production database investigation',
            'duration_hours': 6,
        }, format='json')
        assert too_long.status_code == 400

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

    @override_settings(STAFF_CONSOLE_ENABLED=True, STAFF_PAYROLL_ENABLED=True)
    def test_payroll_uses_attendance_worked_minutes_excludes_flagged_and_decimal(self):
        soc = Society.objects.create(name='Payroll Towers', client_type='OFFICE')
        site = Site.objects.create(society=soc, name='North Wing')
        post = Post.objects.create(society=soc, site=site, name='Reception')
        shift = Shift.objects.create(
            society=soc, post=post, name='Day',
            start_time='09:00:00', end_time='17:00:00', days_of_week=[0, 1, 2, 3, 4, 5, 6],
        )
        w_user = User.objects.create_user(username='pay_worker', email='pw@w.test', password='Pw!123456', role='WORKER')
        worker = WorkerProfile.objects.create(user=w_user, compensation_rate=Decimal('150.00'))

        t0 = datetime(2026, 11, 5, 9, 0, tzinfo=dt_tz.utc)
        for idx, (mins, tm_flag, mock_flag, flags_str) in enumerate([
            (90, False, False, ''),                   # 1.50h -> 225.00 (INCLUDED)
            (45, False, False, ''),                   # 0.75h -> 112.50 (INCLUDED)
            (120, True, False, ''),                   # time_mismatch (EXCLUDED)
            (60, False, True, ''),                    # mock_location (EXCLUDED)
            (60, False, False, 'OUTSIDE_GEOFENCE'),   # unapproved flag (EXCLUDED)
            (60, False, False, 'GEOFENCE_APPROVED'),  # approved flag -> 1.00h -> 150.00 (INCLUDED)
        ]):
            d = date(2026, 11, 5 + idx)
            r = DailyRoster.objects.create(
                society=soc, post=post, shift=shift, date=d, slot_number=1,
                worker=worker, status='PRESENT',
                shift_start_at=t0 + timedelta(days=idx),
                shift_end_at=t0 + timedelta(days=idx, hours=8),
            )
            AttendanceEvent.objects.create(
                society=soc, roster_entry=r, worker=worker,
                clock_in_at=t0 + timedelta(days=idx),
                clock_out_at=t0 + timedelta(days=idx, minutes=mins),
                client_timestamp=t0 + timedelta(days=idx),
                worked_minutes=mins,
                time_mismatch_flag=tm_flag,
                mock_location_flag=mock_flag,
                flags=flags_str,
            )

        hr, _ = _create_staff('hr_pay_maker', 'HR_PAYROLL')
        fin, _ = _create_staff('fin_pay_approver', 'FINANCE')
        c_hr, _ = _auth_client_for_staff(hr)
        c_fin, _ = _auth_client_for_staff(fin)

        prep = c_hr.post('/api/staff/payroll/', {
            'period_start': '2026-11-01',
            'period_end': '2026-11-30',
        }, format='json')
        assert prep.status_code == 201
        assert prep.data['worker_count'] == 1
        # (90 + 45 + 60) / 60 * 150.00 = 3.25 * 150.00 = 487.50
        assert Decimal(prep.data['total_gross_amount']) == Decimal('487.50')
        run_id = prep.data['id']

        assert c_hr.post(f'/api/staff/payroll/{run_id}/approve/', {}, format='json').status_code == 403
        app = c_fin.post(f'/api/staff/payroll/{run_id}/approve/', {}, format='json')
        assert app.status_code == 200
        assert app.data['status'] == 'APPROVED'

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

        if connection.vendor == 'postgresql':
            with pytest.raises(DatabaseError):
                with connection.cursor() as cursor:
                    cursor.execute("UPDATE core_auditlog SET action = 'TAMPERED' WHERE id = %s", [str(entry.id)])


@pytest.mark.django_db
class TestManagementCommandsAndSecurityChecks:
    def test_bootstrap_staff_and_retire_shared_accounts(self):
        shared = User.objects.create_user(
            username='admin_altus',
            email='admin_altus@altsan.test',
            password='LegacyTempPassword!1',
            role='DIRECTOR',
            is_staff=True,
        )

        with pytest.raises(CommandError):
            call_command('retire_shared_accounts', '--apply')

        out = io.StringIO()
        with patch.dict(os.environ, {
            'STAFF_BOOTSTRAP_EMAIL': 'alice.ops@altsan.com',
            'STAFF_BOOTSTRAP_PASSWORD': 'AliceSuperSecret!123',
        }):
            call_command('bootstrap_staff', stdout=out)
        assert 'AliceSuperSecret' not in out.getvalue()
        assert 'enrollment token' in out.getvalue().lower()

        with patch.dict(os.environ, {
            'STAFF_BOOTSTRAP_EMAIL': 'bob.sec@altsan.com',
            'STAFF_BOOTSTRAP_PASSWORD': 'BobSuperSecret!123',
        }):
            call_command('bootstrap_staff', stdout=out)

        with pytest.raises(CommandError):
            call_command('retire_shared_accounts', '--apply')

        StaffProfile.objects.filter(user__email__in=['alice.ops@altsan.com', 'bob.sec@altsan.com']).update(mfa_enrolled=True)

        dry_out = io.StringIO()
        call_command('retire_shared_accounts', stdout=dry_out)
        shared.refresh_from_db()
        assert shared.is_active is True

        call_command('retire_shared_accounts', '--apply', stdout=dry_out)
        shared.refresh_from_db()
        assert shared.is_active is False

    @override_settings(DEBUG=False, STAFF_CONSOLE_ENABLED=True, STAFF_MFA_ISSUER='Altsan Console', SECRET_KEY='a' * 40, STAFF_TOTP_KEY='', STAFF_CHALLENGE_SIGNING_KEY='a' * 40)
    def test_security_checks_enforce_totp_and_challenge_keys(self):
        from core.security_checks import validate_production_settings
        with patch.dict(os.environ, {
            'TESTING': 'False',
            'ALLOWED_HOSTS': 'api.altsan.com',
            'CORS_ALLOWED_ORIGINS': 'https://console.altsan.com',
            'DATABASE_URL': 'postgres://user:pass@localhost:5432/db',
            'OTP_HMAC_SECRET': 'b' * 40,
            'REDIS_URL': 'redis://localhost:6379/0',
            'SMS_PROVIDER': 'TWILIO',
            'TWILIO_ACCOUNT_SID': 'AC123',
            'TWILIO_AUTH_TOKEN': 'tok',
            'TWILIO_PHONE_NUMBER': '+1234567890',
            'PRIVATE_STORAGE_BUCKET': 'bucket',
        }):
            with pytest.raises(ImproperlyConfigured):
                validate_production_settings()

    @override_settings(
        STAFF_CONSOLE_ENABLED=True,
        EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    )
    def test_staff_enrollment_and_reissue_emails_sent_from_admin_altsan_com(self):
        from django.core import mail
        sa_user, _ = _create_staff('sa_mail', 'SUPER_ADMIN')
        sa_client, _ = _auth_client_for_staff(sa_user)
        mail.outbox.clear()
        res = sa_client.post('/api/staff/users/', {
            'email': 'new_ops@altsan.com',
            'full_name': 'New Ops',
            'staff_role': 'OPS_MANAGER',
            'department': 'Operations',
            'password': 'StrongPassword!99',
        }, format='json')
        assert res.status_code == 201
        assert len(mail.outbox) == 1
        assert mail.outbox[0].from_email == 'admin@altsan.com'
        assert mail.outbox[0].to == ['new_ops@altsan.com']
        assert 'https://console.altsan.com' in mail.outbox[0].body
        assert 'OPS_MANAGER' in mail.outbox[0].body
        assert 'Operations' in mail.outbox[0].body
        assert res.data['enrollment_token'] in mail.outbox[0].body
        assert 'StrongPassword!99' not in mail.outbox[0].body

        uid = res.data['id']
        reissue = sa_client.post(f'/api/staff/users/{uid}/reissue-enrollment/', {}, format='json')
        assert reissue.status_code == 200
        assert len(mail.outbox) == 2
        assert mail.outbox[1].from_email == 'admin@altsan.com'
        assert mail.outbox[1].to == ['new_ops@altsan.com']
