from datetime import timedelta
from django.core.management.base import BaseCommand
from django.utils import timezone

from core.models import StaffProfile


class Command(BaseCommand):
    help = "Reports staff access review status and flags accounts overdue (>90 days or never reviewed)."

    def handle(self, *args, **options):
        from core.job_tracking import track_job_run
        with track_job_run('access_review'):
            return self._run(*args, **options)

    def _run(self, *args, **options):
        cutoff = timezone.now() - timedelta(days=90)
        profiles = StaffProfile.objects.select_related('user').filter(status='ACTIVE').order_by('staff_role')
        overdue = 0
        for p in profiles:
            is_overdue = p.last_access_review_at is None or p.last_access_review_at < cutoff
            if is_overdue:
                overdue += 1
            flag = 'OVERDUE' if is_overdue else 'OK'
            self.stdout.write(
                f"{p.user.username} | {p.staff_role} | mfa={p.mfa_enrolled} | "
                f"last_review={p.last_access_review_at} | {flag}"
            )
        self.stdout.write(self.style.WARNING(f"Total active staff: {profiles.count()}, overdue: {overdue}"))

