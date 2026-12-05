from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from core.models import AuditLog, StaffProfile, StaffSession

User = get_user_model()

SHARED_ACCOUNT_USERNAMES = ('admin', 'admin_altus', 'director')
SHARED_ACCOUNT_EMAILS = ('director@altsan.com',)


class Command(BaseCommand):
    help = (
        "Retires legacy shared/bootstrap accounts (admin, admin_altus, director). "
        "Dry-run by default; pass --apply to execute. Refuses to run unless at least "
        "2 named SUPER_ADMIN staff accounts have MFA enrolled."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            '--apply',
            action='store_true',
            help='Actually disable the shared accounts (default is dry-run).',
        )

    def handle(self, *args, **options):
        from core.job_tracking import track_job_run
        with track_job_run('retire_shared_accounts'):
            return self._run(*args, **options)

    def _run(self, *args, **options):
        apply_changes = options['apply']

        enrolled_named_super_admins = StaffProfile.objects.select_related('user').filter(
            staff_role='SUPER_ADMIN',
            status='ACTIVE',
            mfa_enrolled=True,
            user__is_active=True,
        ).exclude(
            user__username__in=SHARED_ACCOUNT_USERNAMES
        ).exclude(
            user__email__in=SHARED_ACCOUNT_EMAILS
        )

        count = enrolled_named_super_admins.count()
        if count < 2:
            raise CommandError(
                f"Refusing to retire shared accounts: found only {count} active, "
                f"MFA-enrolled named SUPER_ADMIN account(s); at least 2 are required."
            )

        targets = User.objects.filter(
            username__in=SHARED_ACCOUNT_USERNAMES
        ) | User.objects.filter(
            email__in=SHARED_ACCOUNT_EMAILS
        )
        targets = targets.distinct()

        if not apply_changes:
            names = [u.username for u in targets]
            self.stdout.write(
                f"[DRY RUN] {count} named MFA-enrolled SUPER_ADMINs verified. "
                f"Would disable shared accounts: {names}"
            )
            return

        now = timezone.now()
        disabled = []
        with transaction.atomic():
            for user in targets:
                user.is_active = False
                user.save(update_fields=['is_active'])
                StaffSession.objects.filter(user=user, revoked_at__isnull=True).update(revoked_at=now)
                if hasattr(user, 'staff_profile'):
                    user.staff_profile.status = 'DISABLED'
                    user.staff_profile.save(update_fields=['status', 'updated_at'])
                AuditLog.objects.create(
                    actor=None,
                    action='SHARED_ACCOUNT_RETIRED',
                    category='SECURITY',
                    object_type='User',
                    object_id=str(user.id),
                    changes={'username': user.username},
                )
                disabled.append(user.username)

        self.stdout.write(self.style.SUCCESS(f"Retired shared accounts: {disabled}"))

