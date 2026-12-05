from datetime import date, timedelta
import pytest
from django.contrib.auth import get_user_model
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient, APIRequestFactory

from core.models import AuditLog, Society, StaffProfile, SupportViewAsSession
from core.staff_auth import encrypt_totp_secret, generate_totp_secret, issue_staff_tokens

User = get_user_model()


def _staff(username, role):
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
    return u, c


@pytest.mark.django_db
class TestStaffSuperAdminAdditions:
    @override_settings(STAFF_CONSOLE_ENABLED=True, STAFF_PAYROLL_ENABLED=False, STAFF_INVOICES_ENABLED=False)
    def test_approvals_maker_approver_and_flags(self):
        sa1, c1 = _staff('sa_app_1', 'SUPER_ADMIN')
        sa2, c2 = _staff('sa_app_2', 'SUPER_ADMIN')

        req = c1.post('/api/staff/admin/approvals/', {
            'approval_type': 'DISCOUNT',
            'reason': 'Annual contract volume discount 5%',
        }, format='json')
        assert req.status_code == 201
        aid = req.data['id']

        # Maker cannot self-approve
        assert c1.post(f'/api/staff/admin/approvals/{aid}/decide/', {'decision': 'APPROVED'}, format='json').status_code == 403
        # Second SUPER_ADMIN approves
        assert c2.post(f'/api/staff/admin/approvals/{aid}/decide/', {'decision': 'APPROVED'}, format='json').status_code == 200

    @override_settings(STAFF_CONSOLE_ENABLED=True, STAFF_CHAT_ENABLED=True, STAFF_TASKS_ENABLED=True)
    def test_risk_business_incidents_privacy_org_sop_delegation_and_view_as(self):
        sa, c_sa = _staff('sa_suite', 'SUPER_ADMIN')
        ops, _ = _staff('ops_suite', 'OPS_MANAGER')
        soc = Society.objects.create(name='Tech Park One', client_type='OFFICE')

        assert c_sa.get('/api/staff/admin/risk-centre/').status_code == 200
        assert c_sa.get('/api/staff/admin/business/').status_code == 200

        inc = c_sa.post('/api/staff/incidents/', {'title': 'Water pump failure', 'severity': 'SEV1'}, format='json')
        assert inc.status_code == 201
        assert inc.data['chat_channel_id'] is not None
        assert c_sa.post(f"/api/staff/incidents/{inc.data['id']}/review/", {
            'status': 'RESOLVED',
            'timeline_note': 'Pump replaced',
            'post_incident_review': {'root_cause': 'Valve seal'},
        }, format='json').status_code == 200

        assert c_sa.post('/api/staff/admin/privacy/', {
            'kind': 'data_request',
            'requester_ref': 'REQ-100',
            'due_date': (date.today() + timedelta(days=3)).isoformat(),
        }, format='json').status_code == 201

        assert c_sa.patch('/api/staff/admin/org-settings/', {'complaint_sla_hours': 12}, format='json').status_code == 200
        assert c_sa.post('/api/staff/admin/sops/', {
            'title': 'Hospital ICU Cleaning', 'version': '1.0', 'content': 'Step 1',
        }, format='json').status_code == 201

        assert c_sa.post('/api/staff/admin/delegations/', {
            'deputy_id': str(ops.id),
            'start_date': date.today().isoformat(),
            'end_date': (date.today() + timedelta(days=2)).isoformat(),
        }, format='json').status_code == 201

        # Support View-As: read-only, audited, expires
        va = c_sa.post('/api/staff/admin/view-as/', {'society_id': str(soc.id), 'ticket_ref': 'TKT-901'}, format='json')
        assert va.status_code == 201
        sid = va.data['session_id']
        assert c_sa.get(f'/api/staff/admin/view-as/{sid}/').status_code == 200
        assert c_sa.post(f'/api/staff/admin/view-as/{sid}/', {}, format='json').status_code == 403
        assert c_sa.patch(f'/api/staff/admin/view-as/{sid}/', {}, format='json').status_code == 403
        assert c_sa.delete(f'/api/staff/admin/view-as/{sid}/').status_code == 403
        assert AuditLog.objects.filter(action='STAFF_VIEW_AS_STARTED', object_id=str(soc.id)).exists()

        SupportViewAsSession.objects.filter(id=sid).update(expires_at=timezone.now() - timedelta(minutes=1))
        assert c_sa.get(f'/api/staff/admin/view-as/{sid}/').status_code == 403

