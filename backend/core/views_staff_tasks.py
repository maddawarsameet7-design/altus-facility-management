from django.contrib.auth import get_user_model
from django.db.models import Case, Count, IntegerField, Q, Value, When
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from .capabilities import get_effective_staff_role, has_capability
from .models import AuditLog, RoutineRun, RoutineTemplate, StaffProfile, StaffTask
from .permissions import IsStaffTasksEnabled, IsStaffUser, require_capability
from .staff_auth import get_client_ip

User = get_user_model()

PRIORITY_ORDER = Case(
    When(priority='CRITICAL', then=Value(0)),
    When(priority='HIGH', then=Value(1)),
    When(priority='MEDIUM', then=Value(2)),
    When(priority='LOW', then=Value(3)),
    default=Value(4),
    output_field=IntegerField(),
)


def _log_task_event(request, action, task, details=None, reason=''):
    AuditLog.objects.create(
        actor=request.user,
        action=action,
        category='OPERATIONS',
        object_type='StaffTask',
        object_id=str(task.id),
        reason=reason,
        ip_address=get_client_ip(request),
        user_agent=(request.META.get('HTTP_USER_AGENT') or '')[:255],
        changes=details or {},
    )


def _serialize_task(t):
    return {
        'id': str(t.id),
        'task_type': t.task_type,
        'title': t.title,
        'description': t.description,
        'priority': t.priority,
        'source_model': t.source_model,
        'source_id': t.source_id,
        'due_at': t.due_at,
        'sla_minutes': t.sla_minutes,
        'owner_role': t.owner_role,
        'assigned_to_id': str(t.assigned_to_id) if t.assigned_to_id else None,
        'assigned_to_username': t.assigned_to.username if t.assigned_to else None,
        'status': t.status,
        'dismiss_reason': t.dismiss_reason,
        'snoozed_until': t.snoozed_until,
        'escalation_level': t.escalation_level,
        'created_by_system': t.created_by_system,
        'created_at': t.created_at,
        'resolved_at': t.resolved_at,
    }


def _can_access_task(user, task):
    eff_role = get_effective_staff_role(user)
    if eff_role in ('SUPER_ADMIN', 'AUDITOR'):
        return True
    if task.assigned_to_id and str(task.assigned_to_id) == str(user.id):
        return True
    return task.owner_role == eff_role


class StaffTaskListCreateView(APIView):
    """
    GET: Role-isolated 'My Work' or team queue ordered by priority and due_at.
    POST: Create a manual task (or convert a chat message into a task).
    """
    permission_classes = [IsStaffTasksEnabled, IsStaffUser, require_capability('tasks.view')]

    def get(self, request):
        eff_role = get_effective_staff_role(request.user)
        scope = request.query_params.get('scope', 'my')
        status_filter = request.query_params.get('status')
        priority_filter = request.query_params.get('priority')

        qs = StaffTask.objects.select_related('assigned_to').annotate(
            prio_rank=PRIORITY_ORDER
        ).order_by('prio_rank', 'due_at', '-created_at')

        if scope == 'team' and eff_role in ('SUPER_ADMIN', 'AUDITOR'):
            pass
        elif scope == 'team' and has_capability(request.user, 'tasks.manage'):
            qs = qs.filter(owner_role=eff_role)
        else:
            qs = qs.filter(Q(assigned_to=request.user) | Q(owner_role=eff_role, assigned_to__isnull=True))

        if status_filter:
            qs = qs.filter(status=status_filter)
        else:
            qs = qs.filter(status__in=['OPEN', 'IN_PROGRESS', 'BLOCKED'])

        if priority_filter:
            qs = qs.filter(priority=priority_filter)

        return Response({'results': [_serialize_task(t) for t in qs[:100]]})

    def post(self, request):
        if not has_capability(request.user, 'tasks.create'):
            return Response({'detail': 'Insufficient capability.'}, status=status.HTTP_403_FORBIDDEN)

        title = (request.data.get('title') or '').strip()
        if not title:
            return Response({'detail': 'title is required.'}, status=status.HTTP_400_BAD_REQUEST)

        eff_role = get_effective_staff_role(request.user)
        owner_role = (request.data.get('owner_role') or eff_role).strip()
        valid_roles = {c[0] for c in StaffProfile.STAFF_ROLE_CHOICES}
        if owner_role not in valid_roles:
            return Response({'detail': 'Invalid owner_role.'}, status=status.HTTP_400_BAD_REQUEST)

        priority = (request.data.get('priority') or 'MEDIUM').strip()
        assigned_to = None
        if request.data.get('assigned_to_id'):
            assigned_to = get_object_or_404(User, pk=request.data['assigned_to_id'])
        elif request.data.get('auto_assign'):
            cand = (
                StaffProfile.objects.select_related('user')
                .filter(staff_role=owner_role, status='ACTIVE', user__is_active=True)
                .annotate(open_load=Count('user__assigned_staff_tasks', filter=Q(user__assigned_staff_tasks__status__in=['OPEN', 'IN_PROGRESS'])))
                .order_by('open_load', 'user__username')
                .first()
            )
            assigned_to = cand.user if cand else None

        task = StaffTask.objects.create(
            task_type=(request.data.get('task_type') or 'MANUAL').strip(),
            title=title[:255],
            description=(request.data.get('description') or '').strip(),
            priority=priority,
            source_model=(request.data.get('source_model') or '').strip(),
            source_id=str(request.data.get('source_id') or ''),
            sla_minutes=int(request.data.get('sla_minutes') or 120),
            due_at=request.data.get('due_at') or (timezone.now() + timezone.timedelta(minutes=int(request.data.get('sla_minutes') or 120))),
            owner_role=owner_role,
            assigned_to=assigned_to,
            created_by_system=False,
            created_by=request.user,
        )
        _log_task_event(request, 'STAFF_TASK_CREATED', task, details={'owner_role': owner_role, 'priority': priority})
        return Response(_serialize_task(task), status=status.HTTP_201_CREATED)


class StaffTaskActionView(APIView):
    """Performs audited actions on a StaffTask (claim, start, block, complete, dismiss, snooze, assign)."""
    permission_classes = [IsStaffTasksEnabled, IsStaffUser, require_capability('tasks.view')]

    def post(self, request, pk):
        task = get_object_or_404(StaffTask, pk=pk)
        if not _can_access_task(request.user, task):
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

        action = (request.data.get('action') or '').strip()
        if action == 'claim':
            task.assigned_to = request.user
            task.status = 'IN_PROGRESS'
            task.save(update_fields=['assigned_to', 'status', 'updated_at'])
        elif action == 'start':
            task.status = 'IN_PROGRESS'
            task.save(update_fields=['status', 'updated_at'])
        elif action == 'block':
            task.status = 'BLOCKED'
            task.save(update_fields=['status', 'updated_at'])
        elif action == 'complete':
            task.status = 'DONE'
            task.resolved_at = timezone.now()
            task.save(update_fields=['status', 'resolved_at', 'updated_at'])
        elif action == 'dismiss':
            reason = (request.data.get('reason') or '').strip()
            if len(reason) < 5:
                return Response({'detail': 'Dismiss reason (>=5 chars) is required.'}, status=status.HTTP_400_BAD_REQUEST)
            task.status = 'DISMISSED'
            task.dismiss_reason = reason
            task.resolved_at = timezone.now()
            task.save(update_fields=['status', 'dismiss_reason', 'resolved_at', 'updated_at'])
        elif action == 'snooze':
            mins = int(request.data.get('minutes') or 60)
            task.snoozed_until = timezone.now() + timezone.timedelta(minutes=mins)
            task.save(update_fields=['snoozed_until', 'updated_at'])
        elif action == 'assign':
            if not has_capability(request.user, 'tasks.manage'):
                return Response({'detail': 'Insufficient capability.'}, status=status.HTTP_403_FORBIDDEN)
            assignee = get_object_or_404(User, pk=request.data.get('assigned_to_id'))
            task.assigned_to = assignee
            task.save(update_fields=['assigned_to', 'updated_at'])
        else:
            return Response({'detail': 'Invalid task action.'}, status=status.HTTP_400_BAD_REQUEST)

        _log_task_event(request, f'STAFF_TASK_{action.upper()}', task, reason=(request.data.get('reason') or ''))
        return Response(_serialize_task(task))


class StaffTaskMetricsView(APIView):
    """Time-to-resolve and missed-deadline metrics per role and per person."""
    permission_classes = [IsStaffTasksEnabled, IsStaffUser, require_capability('tasks.metrics')]

    def get(self, request):
        eff_role = get_effective_staff_role(request.user)
        qs = StaffTask.objects.select_related('assigned_to')
        if eff_role not in ('SUPER_ADMIN', 'AUDITOR'):
            qs = qs.filter(Q(assigned_to=request.user) | Q(owner_role=eff_role))

        by_role = {}
        by_person = {}
        for t in qs:
            role_bucket = by_role.setdefault(t.owner_role, {'total': 0, 'resolved': 0, 'missed_sla': 0, 'resolve_mins': []})
            role_bucket['total'] += 1
            missed = bool(t.due_at and ((t.resolved_at and t.resolved_at > t.due_at) or (not t.resolved_at and timezone.now() > t.due_at)))
            if missed:
                role_bucket['missed_sla'] += 1
            if t.resolved_at:
                role_bucket['resolved'] += 1
                role_bucket['resolve_mins'].append((t.resolved_at - t.created_at).total_seconds() / 60.0)

            if t.assigned_to:
                uname = t.assigned_to.username
                pb = by_person.setdefault(uname, {'total': 0, 'resolved': 0, 'missed_sla': 0, 'resolve_mins': []})
                pb['total'] += 1
                if missed:
                    pb['missed_sla'] += 1
                if t.resolved_at:
                    pb['resolved'] += 1
                    pb['resolve_mins'].append((t.resolved_at - t.created_at).total_seconds() / 60.0)

        def _fmt(buckets):
            return {
                k: {
                    'total': v['total'],
                    'resolved': v['resolved'],
                    'missed_sla': v['missed_sla'],
                    'avg_resolve_minutes': round(sum(v['resolve_mins']) / len(v['resolve_mins']), 1) if v['resolve_mins'] else 0.0,
                }
                for k, v in buckets.items()
            }

        return Response({'by_role': _fmt(by_role), 'by_person': _fmt(by_person)})


class StaffRoutineListCompleteView(APIView):
    """Lists role routine checklists and records completion for today."""
    permission_classes = [IsStaffTasksEnabled, IsStaffUser, require_capability('tasks.view')]

    def get(self, request):
        eff_role = get_effective_staff_role(request.user)
        today = timezone.localdate()
        templates = RoutineTemplate.objects.filter(is_active=True)
        if eff_role != 'SUPER_ADMIN':
            templates = templates.filter(owner_role=eff_role)
        runs = {
            str(r.template_id): r
            for r in RoutineRun.objects.filter(run_date=today, template__in=templates)
        }
        return Response({
            'results': [
                {
                    'id': str(tpl.id),
                    'name': tpl.name,
                    'schedule': tpl.schedule,
                    'owner_role': tpl.owner_role,
                    'checklist_items': tpl.checklist_items,
                    'completed_today': str(tpl.id) in runs and runs[str(tpl.id)].completed_at is not None,
                    'completed_items': runs[str(tpl.id)].completed_items if str(tpl.id) in runs else [],
                }
                for tpl in templates
            ]
        })

    def post(self, request):
        tpl = get_object_or_404(RoutineTemplate, pk=request.data.get('template_id'), is_active=True)
        today = timezone.localdate()
        run, _ = RoutineRun.objects.update_or_create(
            template=tpl,
            run_date=today,
            defaults={
                'completed_items': request.data.get('completed_items', tpl.checklist_items),
                'completed_by': request.user,
                'completed_at': timezone.now(),
            },
        )
        AuditLog.objects.create(
            actor=request.user,
            action='STAFF_ROUTINE_COMPLETED',
            category='OPERATIONS',
            object_type='RoutineTemplate',
            object_id=str(tpl.id),
            ip_address=get_client_ip(request),
        )
        return Response({'id': str(run.id), 'completed_at': run.completed_at})

