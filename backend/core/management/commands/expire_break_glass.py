from django.core.management.base import BaseCommand
from django.utils import timezone

from core.models import AuditLog, BreakGlassGrant


class Command(BaseCommand):
    help = "Marks expired BreakGlassGrant records as revoked and logs expiration."

    def handle(self, *args, **options):
        from core.job_tracking import track_job_run
        with track_job_run('expire_break_glass'):
            return self._run(*args, **options)

    def _run(self, *args, **options):
        now = timezone.now()
        expired = BreakGlassGrant.objects.filter(revoked_at__isnull=True, expires_at__lte=now)
        count = 0
        for grant in expired:
            grant.revoked_at = now
            grant.save(update_fields=['revoked_at'])
            AuditLog.objects.create(
                actor=None,
                action='BREAK_GLASS_EXPIRED',
                category='SECURITY',
                object_type='BreakGlassGrant',
                object_id=str(grant.id),
            )
            count += 1
        self.stdout.write(self.style.SUCCESS(f"Expired {count} break-glass grant(s)."))

