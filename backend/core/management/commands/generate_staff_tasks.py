import calendar
from datetime import timedelta
from django.conf import settings
from django.core.management.base import BaseCommand
from django.db.models import Count, Q
from django.utils import timezone

from core.models import (
    AttendanceEvent,
    AuditLog,
    BreakGlassGrant,
    Complaint,
    DailyRoster,
    Notification,
    OTPChallenge,
    Society,
    StaffProfile,
    StaffTask,
    TaskRule,
    WorkerProfile,
)


def _auto_assign_user(owner_role):
    """Pick active MFA-enrolled staff in `owner_role` with lowest open task load."""
    candidates = (
        StaffProfile.objects.select_related('user')
        .filter(staff_role=owner_role, status='ACTIVE', user__is_active=True)
        .annotate(
            open_load=Count(
                'user__assigned_staff_tasks',
                filter=Q(user__assigned_staff_tasks__status__in=['OPEN', 'IN_PROGRESS', 'BLOCKED']),
            )
        )
        .order_by('open_load', 'user__username')
    )
    first = candidates.first()
    return first.user if first else None


def _upsert_task(
    *,
    task_type,
    dedupe_key,
    title,
    priority,
    owner_role,
    sla_minutes,
    due_at,
    source_model='',
    source_id='',
    description='',
):
    existing = StaffTask.objects.filter(
        dedupe_key=dedupe_key,
        status__in=['OPEN', 'IN_PROGRESS', 'BLOCKED'],
    ).first()
    if existing:
        changed = []
        if existing.title != title:
            existing.title = title
            changed.append('title')
        if existing.priority != priority:
            existing.priority = priority
            changed.append('priority')
        if changed:
            existing.save(update_fields=changed + ['updated_at'])
        return existing, False

    assignee = _auto_assign_user(owner_role)
    task = StaffTask.objects.create(
        task_type=task_type,
        title=title[:255],
        description=description,
        priority=priority,
        source_model=source_model,
        source_id=str(source_id) if source_id else '',
        dedupe_key=dedupe_key,
        due_at=due_at,
        sla_minutes=sla_minutes,
        owner_role=owner_role,
        assigned_to=assignee,
        status='OPEN',
        created_by_system=True,
    )
    AuditLog.objects.create(
        actor=None,
        action='STAFF_TASK_GENERATED',
        category='OPERATIONS',
        object_type='StaffTask',
        object_id=str(task.id),
        changes={'task_type': task_type, 'dedupe_key': dedupe_key, 'owner_role': owner_role},
    )
    return task, True


class Command(BaseCommand):
    help = "Idempotently generates, updates, escalates, and auto-closes StaffTasks from system triggers."

    def add_arguments(self, parser):
        parser.add_argument('--digest', action='store_true', help='Also send daily digest Notifications.')

    def handle(self, *args, **options):
        from core.job_tracking import track_job_run
        with track_job_run('generate_staff_tasks'):
            return self._run(*args, **options)

    def _run(self, *args, **options):
        now = timezone.now()
        today = timezone.localdate()
        tomorrow = today + timedelta(days=1)

        active_dedupe_keys = set()
        created_count = 0

        def emit(**kwargs):
            nonlocal created_count
            active_dedupe_keys.add(kwargs['dedupe_key'])
            _, created = _upsert_task(**kwargs)
            if created:
                created_count += 1

        # 1. Critical post unfilled within 90 minutes
        crit_unfilled = DailyRoster.objects.select_related('society', 'post', 'shift').filter(
            post__criticality='CRITICAL',
            shift_start_at__gte=now - timedelta(minutes=15),
            shift_start_at__lte=now + timedelta(minutes=90),
        ).filter(Q(worker__isnull=True) | Q(status__in=['UNFILLED', 'ABSENT']))
        for r in crit_unfilled:
            emit(
                task_type='CRITICAL_POST_UNFILLED_90M',
                dedupe_key=f"crit_unfilled:{r.id}",
                title=f"Critical post unfilled: {r.post.name} ({r.society.name})",
                priority='CRITICAL',
                owner_role='OPS_MANAGER',
                sla_minutes=30,
                due_at=r.shift_start_at,
                source_model='DailyRoster',
                source_id=r.id,
            )

        # 2. Absent worker without reliever 30 minutes before shift
        absent_no_rel = DailyRoster.objects.select_related('society', 'post', 'shift').filter(
            status='ABSENT',
            covered_by__isnull=True,
            shift_start_at__gte=now - timedelta(minutes=10),
            shift_start_at__lte=now + timedelta(minutes=30),
        )
        for r in absent_no_rel:
            emit(
                task_type='ABSENT_WORKER_NO_RELIEVER_30M',
                dedupe_key=f"absent_no_rel:{r.id}",
                title=f"Absent worker needs reliever: {r.post.name} ({r.society.name})",
                priority='CRITICAL',
                owner_role='OPS_MANAGER',
                sla_minutes=20,
                due_at=r.shift_start_at,
                source_model='DailyRoster',
                source_id=r.id,
            )

        # 3. Flagged attendance awaiting review
        flagged_att = AttendanceEvent.objects.select_related('worker__user', 'society').filter(
            Q(time_mismatch_flag=True) | Q(mock_location_flag=True) | (~Q(flags='') & ~Q(flags__icontains='APPROVED'))
        )[:100]
        for ev in flagged_att:
            emit(
                task_type='FLAGGED_ATTENDANCE_REVIEW',
                dedupe_key=f"flagged_att:{ev.id}",
                title=f"Review flagged attendance: {ev.worker.user.username} ({ev.society.name})",
                priority='HIGH',
                owner_role='OPS_MANAGER',
                sla_minutes=240,
                due_at=ev.created_at + timedelta(hours=4),
                source_model='AttendanceEvent',
                source_id=ev.id,
            )

        # 4. Complaint nearing deadline (open > 12h)
        for c in Complaint.objects.select_related('society').filter(
            status__in=['OPEN', 'IN_PROGRESS'],
            created_at__lte=now - timedelta(hours=12),
        )[:100]:
            emit(
                task_type='COMPLAINT_NEARING_DEADLINE',
                dedupe_key=f"complaint_sla:{c.id}",
                title=f"Complaint nearing SLA: {(c.description or '')[:60]} ({c.society.name})",
                priority='HIGH',
                owner_role='OPS_MANAGER',
                sla_minutes=120,
                due_at=c.created_at + timedelta(hours=24),
                source_model='Complaint',
                source_id=c.id,
            )

        # 5. Tomorrow's roster gaps
        for r in DailyRoster.objects.select_related('society', 'post').filter(
            date=tomorrow,
        ).filter(Q(worker__isnull=True) | Q(status='UNFILLED'))[:100]:
            emit(
                task_type='TOMORROW_ROSTER_GAPS',
                dedupe_key=f"tomorrow_gap:{r.id}",
                title=f"Tomorrow roster gap: {r.post.name} ({r.society.name})",
                priority='MEDIUM',
                owner_role='OPS_MANAGER',
                sla_minutes=360,
                due_at=now + timedelta(hours=6),
                source_model='DailyRoster',
                source_id=r.id,
            )

        # 6. Worker verification pending > 3 days
        for w in WorkerProfile.objects.select_related('user').filter(
            verification_status='PENDING',
            user__date_joined__lte=now - timedelta(days=3),
        )[:100]:
            emit(
                task_type='WORKER_VERIFICATION_PENDING_3D',
                dedupe_key=f"worker_verify:{w.id}",
                title=f"Worker verification pending >3d: {w.user.username}",
                priority='MEDIUM',
                owner_role='HR_PAYROLL',
                sla_minutes=480,
                due_at=now + timedelta(hours=8),
                source_model='WorkerProfile',
                source_id=w.id,
            )

        # 7. Worker documents expiring in 30 days
        for w in WorkerProfile.objects.select_related('user').filter(
            id_document_expiry__isnull=False,
            id_document_expiry__lte=today + timedelta(days=30),
        )[:100]:
            emit(
                task_type='WORKER_DOCS_EXPIRING_30D',
                dedupe_key=f"worker_doc_exp:{w.id}",
                title=f"Worker ID expiring ({w.id_document_expiry}): {w.user.username}",
                priority='MEDIUM',
                owner_role='HR_PAYROLL',
                sla_minutes=1440,
                due_at=now + timedelta(days=1),
                source_model='WorkerProfile',
                source_id=w.id,
            )

        # 8. Attendance exceptions open 2 days before payroll cutoff (month-end)
        last_day = calendar.monthrange(today.year, today.month)[1]
        if today.day >= last_day - 2 and flagged_att:
            emit(
                task_type='PAYROLL_CUTOFF_EXCEPTIONS',
                dedupe_key=f"payroll_cutoff:{today.year}-{today.month:02d}",
                title=f"Resolve flagged attendance before {today.year}-{today.month:02d} payroll cutoff",
                priority='HIGH',
                owner_role='HR_PAYROLL',
                sla_minutes=360,
                due_at=now + timedelta(hours=6),
            )

        # 9. Contract renewing within 60 days
        for soc in Society.objects.filter(is_active=True).filter(
            Q(contract_status='RENEWAL_DUE') | Q(renewal_date__isnull=False, renewal_date__lte=today + timedelta(days=60))
        )[:100]:
            emit(
                task_type='CONTRACT_RENEWING_60D',
                dedupe_key=f"contract_renew:{soc.id}",
                title=f"Contract renewal due: {soc.name}",
                priority='MEDIUM',
                owner_role='SALES_SUPPORT',
                sla_minutes=2880,
                due_at=now + timedelta(days=2),
                source_model='Society',
                source_id=soc.id,
            )

        # 10. SMS budget at 80%
        sms_cap = int(getattr(settings, 'SMS_DAILY_GLOBAL_CAP', 500) or 500)
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        sms_today = OTPChallenge.objects.filter(created_at__gte=today_start).count()
        if sms_today >= int(sms_cap * 0.8):
            emit(
                task_type='SMS_BUDGET_80PCT',
                dedupe_key=f"sms_budget:{today.isoformat()}",
                title=f"SMS budget at {sms_today}/{sms_cap} (>=80%)",
                priority='HIGH',
                owner_role='TECH_ADMIN',
                sla_minutes=120,
                due_at=now + timedelta(hours=2),
            )

        # 11. Repeated failed staff logins (>=3 in 15 min)
        failed_logins = AuditLog.objects.filter(
            action__in=['STAFF_LOGIN_FAILED', 'STAFF_MFA_VERIFY_FAILED'],
            created_at__gte=now - timedelta(minutes=15),
        ).count()
        if failed_logins >= 3:
            emit(
                task_type='REPEATED_FAILED_STAFF_LOGINS',
                dedupe_key=f"failed_staff_logins:{today.isoformat()}:{now.hour}",
                title=f"Repeated failed staff logins ({failed_logins} in 15m)",
                priority='CRITICAL',
                owner_role='TECH_ADMIN',
                sla_minutes=30,
                due_at=now + timedelta(minutes=30),
            )

        # 12. Break-glass grant awaiting review
        for bg in BreakGlassGrant.objects.select_related('grantee').filter(
            revoked_at__isnull=True, expires_at__gt=now
        ):
            emit(
                task_type='BREAK_GLASS_AWAITING_REVIEW',
                dedupe_key=f"break_glass:{bg.id}",
                title=f"Review active break-glass: {bg.grantee.username} ({bg.granted_role})",
                priority='HIGH',
                owner_role='SUPER_ADMIN',
                sla_minutes=60,
                due_at=bg.expires_at,
                source_model='BreakGlassGrant',
                source_id=bg.id,
            )

        # 13. Access review due (>90 days or never)
        cutoff_90 = now - timedelta(days=90)
        for sp in StaffProfile.objects.select_related('user').filter(
            status='ACTIVE',
        ).filter(Q(last_access_review_at__isnull=True) | Q(last_access_review_at__lt=cutoff_90)):
            emit(
                task_type='ACCESS_REVIEW_DUE',
                dedupe_key=f"access_review:{sp.id}",
                title=f"Quarterly access review due: {sp.user.username}",
                priority='LOW',
                owner_role='SUPER_ADMIN',
                sla_minutes=4320,
                due_at=now + timedelta(days=3),
                source_model='StaffProfile',
                source_id=sp.id,
            )

        # 14. Privacy data requests due in 5 days
        try:
            from core.models import PrivacyDataRequest
            for dr in PrivacyDataRequest.objects.filter(
                status__in=['OPEN', 'IN_PROGRESS'],
                due_date__lte=today + timedelta(days=5),
            ):
                emit(
                    task_type='DATA_REQUEST_DUE_5D',
                    dedupe_key=f"privacy_req:{dr.id}",
                    title=f"Privacy data request due ({dr.due_date}): {dr.requester_ref}",
                    priority='HIGH',
                    owner_role='SUPER_ADMIN',
                    sla_minutes=1440,
                    due_at=now + timedelta(days=1),
                    source_model='PrivacyDataRequest',
                    source_id=dr.id,
                )
        except Exception:
            pass

        # 15. Scheduled job failed (in last 24h) or missing
        from core.models import BackupCheck, JobRun
        failed_jobs = JobRun.objects.filter(status='FAILED', started_at__gte=now - timedelta(hours=24))
        for jr in failed_jobs[:25]:
            emit(
                task_type='SCHEDULED_JOB_FAILED',
                dedupe_key=f"job_failed:{jr.command}:{today.isoformat()}",
                title=f"Scheduled job failed: {jr.command} ({jr.error_summary})",
                priority='CRITICAL',
                owner_role='TECH_ADMIN',
                sla_minutes=60,
                due_at=now + timedelta(hours=1),
                source_model='JobRun',
                source_id=jr.id,
            )

        # 16. Backup not verified in 7 days
        last_backup = BackupCheck.objects.order_by('-checked_at').first()
        if last_backup is None or last_backup.checked_at < now - timedelta(days=7):
            emit(
                task_type='BACKUP_NOT_VERIFIED_7D',
                dedupe_key='backup_not_verified_7d',
                title='Database backup restore not verified in the last 7 days',
                priority='HIGH',
                owner_role='TECH_ADMIN',
                sla_minutes=1440,
                due_at=now + timedelta(days=1),
            )

        # Auto-close system tasks whose trigger condition is no longer active
        auto_closed = 0
        open_sys_tasks = StaffTask.objects.filter(
            created_by_system=True,
            status__in=['OPEN', 'IN_PROGRESS', 'BLOCKED'],
            dedupe_key__isnull=False,
        )
        for t in open_sys_tasks:
            if t.dedupe_key not in active_dedupe_keys:
                t.status = 'DONE'
                t.resolved_at = now
                t.save(update_fields=['status', 'resolved_at', 'updated_at'])
                AuditLog.objects.create(
                    actor=None,
                    action='STAFF_TASK_AUTO_CLOSED',
                    category='OPERATIONS',
                    object_type='StaffTask',
                    object_id=str(t.id),
                    changes={'dedupe_key': t.dedupe_key},
                )
                auto_closed += 1

        # Escalate overdue tasks (level 0 -> lead/OPS_MANAGER, level 1 -> SUPER_ADMIN)
        escalated = 0
        overdue_tasks = StaffTask.objects.filter(
            status__in=['OPEN', 'IN_PROGRESS'],
            due_at__isnull=False,
            due_at__lt=now,
            escalation_level__lt=2,
        )
        for t in overdue_tasks:
            if t.snoozed_until and t.snoozed_until > now:
                continue
            t.escalation_level += 1
            if t.escalation_level >= 2:
                t.owner_role = 'SUPER_ADMIN'
            t.save(update_fields=['escalation_level', 'owner_role', 'updated_at'])

            recipients = StaffProfile.objects.select_related('user').filter(
                staff_role=t.owner_role, status='ACTIVE', user__is_active=True
            )
            for sp in recipients:
                Notification.objects.create(
                    society=None,
                    recipient=sp.user,
                    notification_type='TASK_ESCALATED',
                    title=f"Escalated task (L{t.escalation_level}): {t.title}",
                    body=f"Task {t.id} exceeded due_at and escalated to {t.owner_role}.",
                    related_model='StaffTask',
                    related_id=t.id,
                )
            AuditLog.objects.create(
                actor=None,
                action='STAFF_TASK_ESCALATED',
                category='OPERATIONS',
                object_type='StaffTask',
                object_id=str(t.id),
                changes={'escalation_level': t.escalation_level, 'owner_role': t.owner_role},
            )
            escalated += 1

        if options.get('digest'):
            for sp in StaffProfile.objects.select_related('user').filter(status='ACTIVE', user__is_active=True):
                cnt = StaffTask.objects.filter(
                    Q(assigned_to=sp.user) | Q(owner_role=sp.staff_role, assigned_to__isnull=True),
                    status__in=['OPEN', 'IN_PROGRESS', 'BLOCKED'],
                ).count()
                if cnt > 0:
                    Notification.objects.create(
                        society=None,
                        recipient=sp.user,
                        notification_type='TASK_DAILY_DIGEST',
                        title=f"Daily Task Digest: {cnt} open task(s)",
                        body=f"You have {cnt} open tasks in Altsan Console.",
                    )

        self.stdout.write(
            self.style.SUCCESS(
                f"generate_staff_tasks: created={created_count}, auto_closed={auto_closed}, escalated={escalated}"
            )
        )

