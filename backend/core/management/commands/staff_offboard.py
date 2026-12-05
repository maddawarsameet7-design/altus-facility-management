from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from core.models import AuditLog, BreakGlassGrant, StaffSession

User = get_user_model()


class Command(BaseCommand):
    help = "Offboards a staff user: disables StaffProfile and User, revokes all sessions and break-glass grants."

    def add_arguments(self, parser):
        parser.add_argument('--username', type=str, help='Username of staff member to offboard')
        parser.add_argument('--email', type=str, help='Email of staff member to offboard')

    def handle(self, *args, **options):
        from core.job_tracking import track_job_run
        with track_job_run('staff_offboard'):
            return self._run(*args, **options)

    def _run(self, *args, **options):
        username = options.get('username')
        email = options.get('email')
        if not username and not email:
            raise CommandError('Provide --username or --email.')

        user = (
            User.objects.filter(username=username).first()
            if username
            else User.objects.filter(email__iexact=email).first()
        )
        if not user or not hasattr(user, 'staff_profile'):
            raise CommandError('Staff user not found.')

        now = timezone.now()
        with transaction.atomic():
            user.is_active = False
            user.save(update_fields=['is_active'])
            user.staff_profile.status = 'DISABLED'
            user.staff_profile.save(update_fields=['status', 'updated_at'])
            StaffSession.objects.filter(user=user, revoked_at__isnull=True).update(revoked_at=now)
            BreakGlassGrant.objects.filter(grantee=user, revoked_at__isnull=True).update(revoked_at=now)
            AuditLog.objects.create(
                actor=None,
                action='STAFF_OFFBOARDED',
                category='SECURITY',
                object_type='User',
                object_id=str(user.id),
                changes={'username': user.username},
            )

        self.stdout.write(self.style.SUCCESS(f"Offboarded staff user {user.username}."))

