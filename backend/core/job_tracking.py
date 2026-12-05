"""
Context manager recording management command executions into JobRun
without logging sensitive arguments or credentials.
"""

from contextlib import contextmanager
from django.utils import timezone


@contextmanager
def track_job_run(command_name: str):
    from core.models import JobRun

    started = timezone.now()
    run = JobRun.objects.create(
        command=command_name[:100],
        started_at=started,
        status='RUNNING',
    )
    try:
        yield run
        finished = timezone.now()
        run.finished_at = finished
        run.status = 'SUCCESS'
        run.duration_ms = max(0, int((finished - started).total_seconds() * 1000))
        run.save(update_fields=['finished_at', 'status', 'duration_ms'])
    except Exception as exc:
        finished = timezone.now()
        run.finished_at = finished
        run.status = 'FAILED'
        run.duration_ms = max(0, int((finished - started).total_seconds() * 1000))
        run.error_summary = f"{type(exc).__name__}"[:300]
        run.save(update_fields=['finished_at', 'status', 'duration_ms', 'error_summary'])
        raise

