from datetime import timedelta
import pytest
from django.contrib.auth import get_user_model
from django.core.exceptions import ImproperlyConfigured
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient, APIRequestFactory

from core.change_requests import verify_config_bundle
from core.models import AuditLog, BreakGlassGrant, ConfigBundle, StaffProfile, StaffTask
from core.security_checks import validate_production_settings
from core.staff_auth import encrypt_totp_secret, generate_totp_secret, issue_staff_tokens

User = get_user_model()
pytestmark = pytest.mark.django_db


def _make_staff(email, staff_role, password='StaffPass!123Change'):
    user = User.objects.create_user(
        username=email,
        email=email,
        password=password,
        role='STAFF',
        is_active=True,
    )
    StaffProfile.objects.create(
        user=user,
        staff_role=staff_role,
        department='Engineering' if staff_role == 'TECH_ADMIN' else 'Executive',
        status='ACTIVE',
        mfa_enrolled=True,
        totp_secret=encrypt_totp_secret(generate_totp_secret()),
    )
    tokens = issue_staff_tokens(user, APIRequestFactory().post('/api/staff/auth/mfa/verify/'))
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
    return user, client


def _make_client_user(role='SOCIETY_ADMIN', email='client_cr@example.com'):
    user = User.objects.create_user(username=email, email=email, password='ClientPass!123', role=role)
    client = APIClient()
    client.force_authenticate(user=user)
    return user, client


@override_settings(STAFF_CONSOLE_ENABLED=True, STAFF_CHANGE_REQUESTS_ENABLED=False)
def test_flag_off_returns_404_and_baseline_public_bundle():
    _, tech_client = _make_staff('tech_off@altsan.com', 'TECH_ADMIN')
    assert tech_client.get('/api/staff/change-requests/').status_code == 404
    assert tech_client.get('/api/staff/config-bundles/').status_code == 404
    assert tech_client.get('/api/staff/release-records/').status_code == 404
    pub = APIClient().get('/api/config/bundle/')
    assert pub.status_code == 200
    assert pub.json()['version'] == 0
    assert pub.json()['payload'] == {}


@override_settings(
    STAFF_CONSOLE_ENABLED=True,
    STAFF_CHANGE_REQUESTS_ENABLED=True,
    CONFIG_BUNDLE_SIGNING_KEY='b' * 40,
)
def test_denylisted_keys_and_html_script_injection_rejected():
    _, tech_client = _make_staff('tech_deny@altsan.com', 'TECH_ADMIN')

    for bad_key in (
        'permissions.matrix',
        'roles.super_admin',
        'capabilities.assign',
        'auth.mfa_required',
        'payroll.formula',
        'billing.rate',
        'security.csp',
        'secrets.api_key',
    ):
        resp = tech_client.post('/api/staff/change-requests/', {
            'title': 'Bad key test',
            'reason': 'Security test',
            'items': [{'key': bad_key, 'before': {}, 'after': {'x': 1}}],
        }, format='json')
        assert resp.status_code == 400, f'Expected 400 for denylisted key {bad_key}'

    # Script/HTML injection inside allowlisted banner or terminology
    for evil_val in (
        '<script>alert(1)</script>',
        '<img src=x onerror=alert(1)>',
        'Click [here](javascript:alert(1))',
        '<style>body{display:none}</style>',
    ):
        cr = tech_client.post('/api/staff/change-requests/', {
            'title': 'XSS probe',
            'reason': 'Probe',
            'items': [{
                'key': 'banners.announcements',
                'before': {},
                'after': {
                    'title_en': 'Notice',
                    'title_hi': 'सूचना',
                    'markdown_en': evil_val,
                    'markdown_hi': 'सुरक्षित पाठ',
                },
            }],
        }, format='json')
        assert cr.status_code == 201
        val_resp = tech_client.post(f"/api/staff/change-requests/{cr.json()['id']}/", {'action': 'validate'}, format='json')
        assert val_resp.status_code == 400
        sub_resp = tech_client.post(f"/api/staff/change-requests/{cr.json()['id']}/", {'action': 'submit'}, format='json')
        assert sub_resp.status_code == 400


@override_settings(
    STAFF_CONSOLE_ENABLED=True,
    STAFF_CHANGE_REQUESTS_ENABLED=True,
    CONFIG_BUNDLE_SIGNING_KEY='b' * 40,
)
def test_validation_blocks_bad_contrast_missing_hindi_and_hidden_critical_nav():
    _, tech_client = _make_staff('tech_val@altsan.com', 'TECH_ADMIN')

    # 1. Low contrast theme
    bad_theme = tech_client.post('/api/staff/change-requests/', {
        'title': 'Low contrast',
        'reason': 'Brand update',
        'items': [{
            'key': 'theme.tokens',
            'before': {},
            'after': {'bg_page': '#FFFFFF', 'bg_surface': '#FFFFFF', 'text_primary': '#CBD5E1', 'text_secondary': '#CBD5E1', 'accent': '#E2E8F0'},
        }],
    }, format='json')
    assert bad_theme.status_code == 201
    assert tech_client.post(f"/api/staff/change-requests/{bad_theme.json()['id']}/", {'action': 'validate'}, format='json').status_code == 400

    # 2. Missing Hindi text
    missing_hi = tech_client.post('/api/staff/change-requests/', {
        'title': 'Missing Hindi',
        'reason': 'Label update',
        'items': [{
            'key': 'terminology.SOCIETY.labels',
            'before': {},
            'after': {'en': {'client': 'Community'}, 'hi': {'client': ''}},
        }],
    }, format='json')
    assert missing_hi.status_code == 201
    assert tech_client.post(f"/api/staff/change-requests/{missing_hi.json()['id']}/", {'action': 'validate'}, format='json').status_code == 400

    # 3. Hiding security-critical nav item
    bad_nav = tech_client.post('/api/staff/change-requests/', {
        'title': 'Hide audit nav',
        'reason': 'Cleanup',
        'items': [{
            'key': 'nav.items',
            'before': [],
            'after': [{'id': 'audit', 'label_en': 'Audit', 'label_hi': 'ऑडिट', 'visible': False, 'order': 1}],
        }],
    }, format='json')
    assert bad_nav.status_code == 201
    assert tech_client.post(f"/api/staff/change-requests/{bad_nav.json()['id']}/", {'action': 'validate'}, format='json').status_code == 400


@override_settings(
    STAFF_CONSOLE_ENABLED=True,
    STAFF_CHANGE_REQUESTS_ENABLED=True,
    CONFIG_BUNDLE_SIGNING_KEY='b' * 40,
)
def test_maker_approver_high_risk_two_approvers_and_audit_trail():
    sa1, sa1_client = _make_staff('sa1_cr@altsan.com', 'SUPER_ADMIN')
    sa2, sa2_client = _make_staff('sa2_cr@altsan.com', 'SUPER_ADMIN')
    _, sa3_client = _make_staff('sa3_cr@altsan.com', 'SUPER_ADMIN')

    cr_resp = sa1_client.post('/api/staff/change-requests/', {
        'title': 'High risk theme rollout',
        'reason': 'Accessible palette refresh',
        'risk_tier': 'HIGH',
        'items': [{
            'key': 'theme.tokens',
            'before': {},
            'after': {
                'bg_page': '#F8FAFC',
                'bg_surface': '#FFFFFF',
                'text_primary': '#0F172A',
                'text_secondary': '#334155',
                'accent': '#1D4ED8',
                'font_family': 'Inter',
            },
        }],
    }, format='json')
    assert cr_resp.status_code == 201
    cr_id = cr_resp.json()['id']

    assert sa1_client.post(f'/api/staff/change-requests/{cr_id}/', {'action': 'validate'}, format='json').status_code == 200
    assert sa1_client.post(f'/api/staff/change-requests/{cr_id}/', {'action': 'submit'}, format='json').status_code == 200

    # Author cannot approve own CR
    self_approve = sa1_client.post(f'/api/staff/change-requests/{cr_id}/', {'action': 'approve'}, format='json')
    assert self_approve.status_code == 400

    # First SUPER_ADMIN approval keeps status SUBMITTED (HIGH risk needs 2)
    app1 = sa2_client.post(f'/api/staff/change-requests/{cr_id}/', {'action': 'approve'}, format='json')
    assert app1.status_code == 200
    assert app1.json()['status'] == 'SUBMITTED'

    # Duplicate approval by sa2 rejected
    dup = sa2_client.post(f'/api/staff/change-requests/{cr_id}/', {'action': 'approve'}, format='json')
    assert dup.status_code == 400

    # Second distinct SUPER_ADMIN moves status to APPROVED
    app2 = sa3_client.post(f'/api/staff/change-requests/{cr_id}/', {'action': 'approve'}, format='json')
    assert app2.status_code == 200
    assert app2.json()['status'] == 'APPROVED'

    pub = sa2_client.post(f'/api/staff/change-requests/{cr_id}/', {'action': 'publish'}, format='json')
    assert pub.status_code == 200
    assert pub.json()['status'] == 'PUBLISHED'

    actions = set(AuditLog.objects.filter(object_id=cr_id).values_list('action', flat=True))
    assert {'CHANGE_REQUEST_CREATED', 'CHANGE_REQUEST_VALIDATED', 'CHANGE_REQUEST_SUBMITTED', 'CHANGE_REQUEST_APPROVED', 'CHANGE_REQUEST_PUBLISHED'} <= actions


@override_settings(
    STAFF_CONSOLE_ENABLED=True,
    STAFF_CHANGE_REQUESTS_ENABLED=True,
    CONFIG_BUNDLE_SIGNING_KEY='b' * 40,
)
def test_preview_staff_only_and_client_roles_blocked():
    _, tech_client = _make_staff('tech_prev@altsan.com', 'TECH_ADMIN')
    _, sa_client = _make_staff('sa_prev@altsan.com', 'SUPER_ADMIN')
    _, ops_client = _make_staff('ops_prev@altsan.com', 'OPS_MANAGER')
    _, client_api = _make_client_user('SOCIETY_ADMIN', 'soc_prev@example.com')

    cr = tech_client.post('/api/staff/change-requests/', {
        'title': 'Banner preview',
        'reason': 'Holiday notice',
        'items': [{
            'key': 'banners.announcements',
            'before': {},
            'after': {'title_en': 'Hi', 'title_hi': 'नमस्ते', 'markdown_en': '**Safe** update', 'markdown_hi': '**सुरक्षित** अपडेट', 'active': True},
        }],
    }, format='json')
    cr_id = cr.json()['id']

    assert tech_client.get(f'/api/staff/change-requests/{cr_id}/preview/').status_code == 200
    assert sa_client.get(f'/api/staff/change-requests/{cr_id}/preview/').status_code == 200
    assert ops_client.get(f'/api/staff/change-requests/{cr_id}/preview/').status_code == 403

    # Client roles blocked on every staff change-request endpoint
    for path in (
        '/api/staff/change-requests/',
        f'/api/staff/change-requests/{cr_id}/',
        f'/api/staff/change-requests/{cr_id}/preview/',
        '/api/staff/config-bundles/',
        '/api/staff/release-records/',
    ):
        assert client_api.get(path).status_code in (403, 404)

    # Public bundle does NOT include unpublished draft
    pub = client_api.get('/api/config/bundle/')
    assert pub.status_code == 200
    assert pub.json()['version'] == 0


@override_settings(
    STAFF_CONSOLE_ENABLED=True,
    STAFF_CHANGE_REQUESTS_ENABLED=True,
    CONFIG_BUNDLE_SIGNING_KEY='b' * 40,
)
def test_signed_bundle_verification_and_rollback():
    _, tech_client = _make_staff('tech_pub@altsan.com', 'TECH_ADMIN')
    _, sa_client = _make_staff('sa_pub@altsan.com', 'SUPER_ADMIN')

    # Publish v1
    cr1 = tech_client.post('/api/staff/change-requests/', {
        'title': 'Flag v1',
        'reason': 'Enable dark mode',
        'items': [{'key': 'flags.non_security', 'before': {}, 'after': {'enable_dark_mode': True}}],
    }, format='json').json()['id']
    tech_client.post(f'/api/staff/change-requests/{cr1}/', {'action': 'submit'}, format='json')
    sa_client.post(f'/api/staff/change-requests/{cr1}/', {'action': 'approve'}, format='json')
    sa_client.post(f'/api/staff/change-requests/{cr1}/', {'action': 'publish'}, format='json')

    # Publish v2
    cr2 = tech_client.post('/api/staff/change-requests/', {
        'title': 'Flag v2',
        'reason': 'Compact density',
        'items': [{'key': 'flags.non_security', 'before': {}, 'after': {'enable_dark_mode': False, 'compact_density': True}}],
    }, format='json').json()['id']
    tech_client.post(f'/api/staff/change-requests/{cr2}/', {'action': 'submit'}, format='json')
    sa_client.post(f'/api/staff/change-requests/{cr2}/', {'action': 'approve'}, format='json')
    sa_client.post(f'/api/staff/change-requests/{cr2}/', {'action': 'publish'}, format='json')

    pub = APIClient().get('/api/config/bundle/').json()
    assert pub['version'] == 2
    assert pub['verified'] is True
    assert verify_config_bundle(pub) is True

    # Tampered / unsigned bundle rejected by verifier
    tampered = dict(pub)
    tampered['payload'] = {'flags.non_security': {'enable_dark_mode': True}}
    assert verify_config_bundle(tampered) is False
    unsigned = dict(pub)
    unsigned['signature'] = ''
    assert verify_config_bundle(unsigned) is False

    # Rollback restores v1 payload as new monotonic v3
    rb = sa_client.post('/api/staff/config-bundles/', {'target_version': 1, 'reason': 'Revert v2'}, format='json')
    assert rb.status_code == 200
    assert rb.json()['version'] == 3
    assert rb.json()['payload']['flags.non_security'] == {'enable_dark_mode': True}


@override_settings(
    STAFF_CONSOLE_ENABLED=True,
    STAFF_CHANGE_REQUESTS_ENABLED=True,
    STAFF_CHANGE_AUTO_ROLLBACK_ENABLED=True,
    CONFIG_ERROR_SPIKE_THRESHOLD=3,
    CONFIG_BUNDLE_SIGNING_KEY='b' * 40,
)
def test_emergency_break_glass_and_error_spike_auto_rollback():
    sa1, sa1_client = _make_staff('sa_emg@altsan.com', 'SUPER_ADMIN')
    sa2, sa2_client = _make_staff('sa_emg2@altsan.com', 'SUPER_ADMIN')
    BreakGlassGrant.objects.create(
        grantee=sa1,
        granted_by=sa2,
        granted_role='SUPER_ADMIN',
        reason='Urgent banner update',
        expires_at=timezone.now() + timedelta(hours=2),
    )
    # Publish baseline v1 first
    cr1 = sa1_client.post('/api/staff/change-requests/', {
        'title': 'Baseline',
        'reason': 'Base',
        'items': [{'key': 'flags.non_security', 'before': {}, 'after': {'show_quick_tips': True}}],
    }, format='json').json()['id']
    sa1_client.post(f'/api/staff/change-requests/{cr1}/', {'action': 'submit'}, format='json')
    sa2_client.post(f'/api/staff/change-requests/{cr1}/', {'action': 'approve'}, format='json')
    sa2_client.post(f'/api/staff/change-requests/{cr1}/', {'action': 'publish'}, format='json')

    # Emergency publish v2
    cr2 = sa1_client.post('/api/staff/change-requests/', {
        'title': 'Emergency Notice',
        'reason': 'Outage banner',
        'items': [{'key': 'flags.non_security', 'before': {}, 'after': {'show_quick_tips': False}}],
    }, format='json').json()['id']
    emg = sa1_client.post(f'/api/staff/change-requests/{cr2}/', {'action': 'emergency_publish', 'reason': 'Urgent outage banner'}, format='json')
    assert emg.status_code == 200
    assert StaffTask.objects.filter(task_type='CHANGE_POST_REVIEW', source_id=cr2).exists()

    # Error spike triggers task + auto rollback to v1
    anon = APIClient()
    for _ in range(3):
        res = anon.post('/api/config/error/', {'bundle_version': 2, 'client_app': 'frontend-web', 'error_code': 'BAD_SIG'}, format='json')
        assert res.status_code == 201
    assert res.json()['auto_rolled_back'] is True
    assert StaffTask.objects.filter(task_type='CONFIG_ERROR_SPIKE').exists()
    active = ConfigBundle.objects.filter(is_active=True).first()
    assert active.version == 3
    assert active.payload['flags.non_security'] == {'show_quick_tips': True}


@override_settings(
    DEBUG=False,
    SECRET_KEY='s' * 40,
    DATABASE_URL='postgres://u:p@localhost:5432/db',
    DATABASES={'default': {'ENGINE': 'django.db.backends.postgresql', 'NAME': 'db'}},
    OTP_HMAC_SECRET='h' * 40,
    REDIS_URL='redis://localhost:6379/1',
    PRIVATE_STORAGE_BUCKET='bucket',
    SMS_PROVIDER='TWILIO',
    TWILIO_ACCOUNT_SID='AC123',
    TWILIO_AUTH_TOKEN='tok',
    TWILIO_PHONE_NUMBER='+15550000',
    STAFF_CONSOLE_ENABLED=True,
    STAFF_MFA_ISSUER='Altsan Console',
    STAFF_TOTP_KEY='t' * 40,
    STAFF_CHALLENGE_SIGNING_KEY='c' * 40,
    STAFF_CHANGE_REQUESTS_ENABLED=True,
    CONFIG_BUNDLE_SIGNING_KEY='',
)
def test_startup_requires_config_bundle_signing_key_and_release_record_maker_approver():
    with pytest.raises(ImproperlyConfigured, match='CONFIG_BUNDLE_SIGNING_KEY'):
        validate_production_settings()

    with override_settings(CONFIG_BUNDLE_SIGNING_KEY='b' * 40):
        validate_production_settings()
        _, tech_client = _make_staff('tech_rel@altsan.com', 'TECH_ADMIN')
        _, sa_client = _make_staff('sa_rel@altsan.com', 'SUPER_ADMIN')
        rec = tech_client.post('/api/staff/release-records/', {
            'pr_number': 42,
            'pr_url': 'https://github.com/maddawarsameet7-design/altus-facility-management/pull/42',
            'commit_sha': 'abcdef1234567890',
            'ci_status': 'PASSED',
            'summary': 'Deploy via protected main branch',
        }, format='json')
        assert rec.status_code == 201
        rid = rec.json()['id']
        assert tech_client.post('/api/staff/release-records/', {'action': 'approve', 'id': rid}, format='json').status_code == 403
        assert sa_client.post('/api/staff/release-records/', {'action': 'approve', 'id': rid}, format='json').status_code == 200

