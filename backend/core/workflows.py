"""
Hospital & Corporate Office workflow helpers:
- Critical post immediate replacement + faster escalation + admin notification
- 24x7 shift template generator (3 shifts + weekly-off rotation)
- Round-based task generator (every N hours within a shift)
- Client-type-aware Monthly Report builder + pure-Python PDF renderer
"""

import calendar
from datetime import datetime, time, timedelta
from django.utils import timezone
from django.db.models import Count, Q

from .models import (
    Shift, TaskInstance, ReplacementRequest, Notification, Membership,
    DailyRoster, Complaint, Area, Post
)
from .terminology import get_terms


DEFAULT_SLA_BY_TYPE = {
    'HOSPITAL': 15,
    'OFFICE': 30,
    'SOCIETY': 60,
}


def handle_critical_post_gap(roster_entry, trigger_reason='ABSENT', actor=None):
    """
    If a DailyRoster slot belongs to a CRITICAL Post and is unfilled/absent,
    immediately open a ReplacementRequest, mark faster escalation, and notify
    the client admin(s) in-app.
    """
    if not roster_entry or not roster_entry.post or roster_entry.post.criticality != 'CRITICAL':
        return None

    existing = ReplacementRequest.objects.filter(
        roster_entry=roster_entry,
        status__in=('OPEN', 'OFFERING', 'ESCALATED')
    ).first()
    if existing:
        return existing

    rep = ReplacementRequest.objects.create(
        society=roster_entry.society,
        roster_entry=roster_entry,
        reason=trigger_reason if trigger_reason in ('ABSENT', 'LEAVE', 'UNFILLED', 'MANUAL') else 'UNFILLED',
        status='OPEN',
        escalated_at=timezone.now(),
        created_by=actor,
    )

    admin_memberships = Membership.objects.filter(
        society=roster_entry.society,
        role__in=('CLIENT_ADMIN', 'CHAIRMAN'),
        is_active=True
    ).select_related('user')

    for mem in admin_memberships:
        Notification.objects.create(
            recipient=mem.user,
            society=roster_entry.society,
            notification_type='CRITICAL_POST_GAP',
            title=f"Critical Post Unfilled: {roster_entry.post.name}",
            body=(
                f"Immediate replacement opened for critical post {roster_entry.post.name} "
                f"({roster_entry.shift.name} on {roster_entry.date}). Fast-track escalation active."
            ),
            related_model='ReplacementRequest',
            related_id=rep.id,
        )
    return rep


def create_24x7_shift_templates(post):
    """
    Create standard 3-shift 24x7 coverage templates (Morning, Evening, Night)
    with staggered weekly-off rotation days for a Post.
    """
    specs = [
        ('Morning Shift (24x7)', time(6, 0), time(14, 0), False, [0, 1, 2, 3, 4, 5]),
        ('Evening Shift (24x7)', time(14, 0), time(22, 0), False, [1, 2, 3, 4, 5, 6]),
        ('Night Shift (24x7)', time(22, 0), time(6, 0), True, [0, 1, 2, 3, 4, 6]),
    ]
    created = []
    for name, st, et, crosses, days in specs:
        shift, _ = Shift.objects.get_or_create(
            society=post.society,
            post=post,
            name=name,
            defaults={
                'start_time': st,
                'end_time': et,
                'crosses_midnight': crosses,
                'days_of_week': days,
                'required_headcount': 1,
                'is_active': True,
            },
        )
        created.append(shift)
    return created


def generate_round_tasks_for_shift(template, target_date):
    """
    Generate N round-based TaskInstance records every `template.interval_hours`
    within the shift/template window for `target_date`.
    """
    interval = template.interval_hours or 0
    if interval <= 0:
        return []

    tz = timezone.get_current_timezone()
    start_t = template.window_start or template.shift.start_time
    end_t = template.window_end or template.shift.end_time

    start_dt = timezone.make_aware(datetime.combine(target_date, start_t), tz)
    end_dt = timezone.make_aware(datetime.combine(target_date, end_t), tz)
    if end_dt <= start_dt:
        end_dt += timedelta(days=1)

    instances = []
    cur = start_dt
    round_num = 1
    step = timedelta(hours=interval)
    while cur < end_dt:
        win_end = min(cur + step, end_dt)
        obj, _ = TaskInstance.objects.get_or_create(
            template=template,
            due_date=target_date,
            round_number=round_num,
            is_rework=False,
            defaults={
                'society': template.society,
                'post': template.post,
                'shift': template.shift,
                'area': template.area,
                'name': f"{template.name} (Round {round_num})",
                'photo_required': template.photo_required,
                'estimated_minutes': template.estimated_minutes,
                'shift_start_at': cur,
                'shift_end_at': win_end,
            },
        )
        instances.append(obj)
        cur = win_end
        round_num += 1
    return instances


def build_monthly_report(society, year, month):
    """
    Build a client_type-tailored monthly operational report + attendance annexure.
    """
    last_day = calendar.monthrange(year, month)[1]
    start_date = datetime(year, month, 1).date()
    end_date = datetime(year, month, last_day).date()

    rosters = DailyRoster.objects.filter(society=society, date__range=(start_date, end_date))
    total_slots = rosters.count()
    present_slots = rosters.filter(status__in=('PRESENT', 'LATE')).count()

    tasks = TaskInstance.objects.filter(society=society, due_date__range=(start_date, end_date))
    total_tasks = tasks.count()
    done_tasks = tasks.filter(status='DONE').count()
    signed_off_tasks = tasks.filter(signed_off_at__isnull=False).count()

    complaints = Complaint.objects.filter(society=society, created_at__date__range=(start_date, end_date))
    total_complaints = complaints.count()
    resolved_complaints = complaints.filter(status__in=('RESOLVED', 'VERIFIED')).count()

    terms = get_terms(society.client_type, 'en')
    report = {
        'client_name': society.name,
        'client_type': society.client_type,
        'report_title': terms['report'],
        'period': f"{year:04d}-{month:02d}",
        'attendance_annexure': {
            'total_scheduled_slots': total_slots,
            'verified_present_slots': present_slots,
            'coverage_pct': round((present_slots / total_slots) * 100, 1) if total_slots else 0.0,
        },
        'complaints_summary': {
            'total': total_complaints,
            'resolved': resolved_complaints,
        },
    }

    if society.client_type == 'HOSPITAL':
        areas = Area.objects.filter(society=society, is_active=True)
        report['zone_coverage'] = [
            {
                'area': a.name,
                'area_type': a.area_type,
                'criticality': a.criticality,
                'tasks_total': tasks.filter(area=a).count(),
                'tasks_done': tasks.filter(area=a, status='DONE').count(),
                'signed_off': tasks.filter(area=a, signed_off_at__isnull=False).count(),
            }
            for a in areas
        ]
        report['signoffs_count'] = signed_off_tasks
    elif society.client_type == 'OFFICE':
        floors = Area.objects.filter(society=society, is_active=True)
        report['floor_completion'] = [
            {
                'area': a.name,
                'area_type': a.area_type,
                'tasks_total': tasks.filter(area=a).count(),
                'tasks_done': tasks.filter(area=a, status='DONE').count(),
            }
            for a in floors
        ]
        report['sla_compliance_pct'] = (
            round((resolved_complaints / total_complaints) * 100, 1) if total_complaints else 100.0
        )
    else:
        report['tasks_summary'] = {'total': total_tasks, 'done': done_tasks}

    return report


def render_monthly_report_pdf(report):
    """
    Generate a clean, valid single-page PDF (%PDF-1.4) summarizing the monthly report
    without external binary dependencies.
    """
    lines = [
        f"Altsan - {report.get('report_title', 'Monthly Report')}",
        f"Client: {report.get('client_name')} ({report.get('client_type')})",
        f"Period: {report.get('period')}",
        f"Scheduled Slots: {report['attendance_annexure']['total_scheduled_slots']}",
        f"Verified Present: {report['attendance_annexure']['verified_present_slots']}",
        f"Coverage: {report['attendance_annexure']['coverage_pct']}%",
        f"Requests/Complaints: {report['complaints_summary']['resolved']} / {report['complaints_summary']['total']} resolved",
    ]

    def _esc(s):
        return str(s).replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')

    stream_cmds = ["BT", "/F1 12 Tf", "50 750 Td", "18 TL"]
    for idx, line in enumerate(lines):
        if idx == 0:
            stream_cmds.append(f"({_esc(line)}) Tj")
        else:
            stream_cmds.append(f"T* ({_esc(line)}) Tj")
    stream_cmds.append("ET")
    stream_data = "\n".join(stream_cmds).encode('latin-1', errors='replace')

    objs = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
        b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
        f"5 0 obj\n<< /Length {len(stream_data)} >>\nstream\n".encode('latin-1') + stream_data + b"\nendstream\nendobj\n",
    ]

    pdf = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objs:
        offsets.append(len(pdf))
        pdf.extend(obj)
    xref_start = len(pdf)
    pdf.extend(f"xref\n0 {len(objs) + 1}\n".encode('latin-1'))
    pdf.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        pdf.extend(f"{off:010d} 00000 n \n".encode('latin-1'))
    pdf.extend(
        f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref_start}\n%%EOF\n".encode('latin-1')
    )
    return bytes(pdf)
