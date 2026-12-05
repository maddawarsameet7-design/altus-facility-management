from django.core.management.base import BaseCommand
from django.utils import timezone
from core.job_tracking import track_job_run
from core.models import ChangeRequest
from core.views_change_requests import _publish_bundle_atomic


class Command(BaseCommand):
    help = 'Publish scheduled ChangeRequests whose scheduled_for timestamp has passed.'

    def handle(self, *args, **options):
        with track_job_run('publish_scheduled_changes'):
            now = timezone.now()
            due = ChangeRequest.objects.filter(status='SCHEDULED', scheduled_for__lte=now)
            count = 0
            for cr in due:
                _publish_bundle_atomic(cr, actor=cr.author, request=None)
                count += 1
            self.stdout.write(f'Published {count} scheduled change requests.')
