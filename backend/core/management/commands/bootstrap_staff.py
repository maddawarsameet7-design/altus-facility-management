import getpass
import os
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from core.models import AuditLog, StaffProfile

User = get_user_model()


class Command(BaseCommand):
    help = (
        "Creates a named SUPER_ADMIN staff user for Altsan Console. "
        "Reads STAFF_BOOTSTRAP_EMAIL and STAFF_BOOTSTRAP_PASSWORD from environment "
        "or prompts interactively. Never prints or hardcodes passwords."
    )

    def handle(self, *args, **options):
        from core.job_tracking import track_job_run
        with track_job_run('bootstrap_staff'):
            return self._run(*args, **options)

    def _run(self, *args, **options):
        email = (os.environ.get('STAFF_BOOTSTRAP_EMAIL') or '').strip()
        password = os.environ.get('STAFF_BOOTSTRAP_PASSWORD') or ''

        if not email:
            email = input('Staff email: ').strip()
        if not email or '@' not in email:
            raise CommandError('A valid email address is required.')

        if not password:
            password = getpass.getpass('Staff password (min 12 chars): ')
            confirm = getpass.getpass('Confirm password: ')
            if password != confirm:
                raise CommandError('Passwords do not match.')

        if len(password) < 12:
            raise CommandError('Password must be at least 12 characters.')

        username = email.split('@')[0][:150]
        if User.objects.filter(email__iexact=email).exists() or User.objects.filter(username=username).exists():
            raise CommandError('A user with this email or username already exists.')

        with transaction.atomic():
            user = User.objects.create_user(
                username=username,
                email=email,
                password=password,
                role='STAFF',
                is_staff=True,
                is_superuser=True,
                is_active=True,
            )
            profile = StaffProfile.objects.create(
                user=user,
                staff_role='SUPER_ADMIN',
                department='Executive',
                status='ACTIVE',
                mfa_enrolled=False,
            )
            from core.staff_auth import create_enrollment_token
            enrollment_token = create_enrollment_token(profile, created_by=user, hours=24)
            AuditLog.objects.create(
                actor=user,
                action='STAFF_BOOTSTRAPPED',
                category='SYSTEM',
                object_type='User',
                object_id=str(user.id),
                changes={'staff_role': 'SUPER_ADMIN'},
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"Created SUPER_ADMIN staff account for {email}. "
                f"One-time 24h MFA enrollment token: {enrollment_token}"
            )
        )

