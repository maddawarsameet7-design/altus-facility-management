from datetime import timedelta
import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient, APIRequestFactory

from core.models import AuditLog, BackupCheck, JobRun, Notification, RoutineTemplate, StaffProfile, StaffTask, WorkerProfile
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
class TestStaffTaskEngine:
    @override_settings(STAFF_CONSOLE_ENABLED=True, STAFF_TASKS_ENABLED=False)
    def test_flag_off_returns_404(self):
        _, c = _staff('task_flag_off', 'SUPER_ADMIN')
        assert c.get('/api/staff/tasks/').status_code == 404

    @override_settings(STAFF_CONSOLE_ENABLED=True, STAFF_TASKS_ENABLED=True)
    def test_generation_idempotent_autoclose_escalation_and_role_isolation(self):
        sa, _ = _staff('task_sa', 'SUPER_ADMIN')
        ops, c_ops = _staff('task_ops', 'OPS_MANAGER')
        hr, c_hr = _staff('task_hr', 'HR_PAYROLL')
        sales, c_sales = _staff('task_sales', 'SALES_SUPPORT')

        # Worker pending verification > 3 days triggers HR_PAYROLL task
        wu = User.objects.create_user(
            username='pending_w', email='pw@w.test', password='Pw!123456', role='WORKER',
            date_joined=timezone.now() - timedelta(days=5),
        )
        wp = WorkerProfile.objects.create(user=wu, verification_status='PENDING')

        call_command('generate_staff_tasks')
        call_command('generate_staff_tasks')  # idempotent
        hr_tasks = StaffTask.objects.filter(task_type='WORKER_VERIFICATION_PENDING_3D', status='OPEN')
        assert hr_tasks.count() == 1
        t = hr_tasks.first()
        assert t.owner_role == 'HR_PAYROLL'
        assert t.assigned_to == hr

        # OPS_MANAGER cannot see HR_PAYROLL task
        ops_list = c_ops.get('/api/staff/tasks/').data['results']
        assert all(row['id'] != str(t.id) for row in ops_list)

        # HR_PAYROLL sees it
        hr_list = c_hr.get('/api/staff/tasks/').data['results']
        assert any(row['id'] == str(t.id) for row in hr_list)

        # Client role blocked
        cli_u = User.objects.create_user(username='cli_t', email='cli@t.test', password='Cli!12345', role='CLIENT_ADMIN')
        c_cli = APIClient()
        c_cli.force_authenticate(user=cli_u)
        assert c_cli.get('/api/staff/tasks/').status_code == 403

        # Escalation when overdue
        t.due_at = timezone.now() - timedelta(minutes=10)
        t.escalation_level = 1
        t.save(update_fields=['due_at', 'escalation_level'])
        call_command('generate_staff_tasks')
        t.refresh_from_db()
        assert t.escalation_level == 2
        assert t.owner_role == 'SUPER_ADMIN'
        assert Notification.objects.filter(recipient=sa, notification_type='TASK_ESCALATED').exists()

        # Auto-close when resolved
        wp.verification_status = 'VERIFIED'
        wp.save(update_fields=['verification_status'])
        call_command('generate_staff_tasks')
        t.refresh_from_db()
        assert t.status == 'DONE'
        assert t.resolved_at is not None

        # Manual task, dismiss requires reason, metrics isolated
        m = c_ops.post('/api/staff/tasks/', {'title': 'Check Gate 2', 'priority': 'HIGH'}, format='json')
        assert m.status_code == 201
        tid = m.data['id']
        assert c_ops.post(f'/api/staff/tasks/{tid}/action/', {'action': 'dismiss', 'reason': 'no'}, format='json').status_code == 400
        assert c_ops.post(f'/api/staff/tasks/{tid}/action/', {'action': 'dismiss', 'reason': 'Duplicate check resolved'}, format='json').status_code == 200
        assert AuditLog.objects.filter(action='STAFF_TASK_DISMISS', object_id=tid).exists()

        assert c_sales.get('/api/staff/tasks/metrics/').status_code == 403
        assert c_ops.get('/api/staff/tasks/metrics/').status_code == 200

        # Routine checklist
        tpl = RoutineTemplate.objects.create(name='Morning Handover', schedule='DAILY', checklist_items=['Check roster'], owner_role='OPS_MANAGER')
        assert c_ops.get('/api/staff/tasks/routines/').status_code == 200
        assert c_ops.post('/api/staff/tasks/routines/', {'template_id': str(tpl.id)}, format='json').status_code == 200

    @override_settings(STAFF_CONSOLE_ENABLED=True, STAFF_TASKS_ENABLED=True)
    def test_job_run_tracking_and_backup_check_rules(self):
        tech, c_tech = _staff('job_tech', 'TECH_ADMIN')
        JobRun.objects.create(
            command='generate_roster',
            started_at=timezone.now(),
            finished_at=timezone.now(),
            status='FAILED',
            error_summary='OperationalError',
        )
        call_command('generate_staff_tasks')
        assert StaffTask.objects.filter(task_type='SCHEDULED_JOB_FAILED', owner_role='TECH_ADMIN', status='OPEN').exists()
        assert StaffTask.objects.filter(task_type='BACKUP_NOT_VERIFIED_7D', owner_role='TECH_ADMIN', status='OPEN').exists()

        # Recording a BackupCheck closes BACKUP_NOT_VERIFIED_7D on next run
        assert c_tech.post('/api/staff/system/backup-checks/', {'restore_tested': True, 'note': 'Verified locally'}, format='json').status_code == 201
        assert BackupCheck.objects.exists()
        call_command('generate_staff_tasks')
        assert StaffTask.objects.filter(task_type='BACKUP_NOT_VERIFIED_7D', status='DONE').exists()
        assert c_tech.get('/api/staff/system/health/').data['last_backup_check']['restore_tested'] is True

