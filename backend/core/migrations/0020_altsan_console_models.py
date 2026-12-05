from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion
import uuid


def seed_super_admin_profiles_for_directors(apps, schema_editor):
    User = apps.get_model('core', 'User')
    StaffProfile = apps.get_model('core', 'StaffProfile')
    for u in User.objects.filter(role='DIRECTOR'):
        StaffProfile.objects.get_or_create(
            user=u,
            defaults={
                'staff_role': 'SUPER_ADMIN',
                'department': 'Executive',
                'status': 'ACTIVE',
                'mfa_enrolled': False,
            },
        )


def reverse_seed_super_admin_profiles(apps, schema_editor):
    StaffProfile = apps.get_model('core', 'StaffProfile')
    StaffProfile.objects.filter(staff_role='SUPER_ADMIN', user__role='DIRECTOR').delete()


def create_auditlog_trigger(apps, schema_editor):
    if schema_editor.connection.vendor != 'postgresql':
        return
    schema_editor.execute("""
        CREATE OR REPLACE FUNCTION core_auditlog_append_only()
        RETURNS trigger AS $$
        BEGIN
            RAISE EXCEPTION 'core_auditlog is append-only and cannot be modified or deleted';
        END;
        $$ LANGUAGE plpgsql;

        DROP TRIGGER IF EXISTS trg_core_auditlog_immutable ON core_auditlog;
        CREATE TRIGGER trg_core_auditlog_immutable
        BEFORE UPDATE OR DELETE ON core_auditlog
        FOR EACH ROW EXECUTE FUNCTION core_auditlog_append_only();
    """)


def drop_auditlog_trigger(apps, schema_editor):
    if schema_editor.connection.vendor != 'postgresql':
        return
    schema_editor.execute("""
        DROP TRIGGER IF EXISTS trg_core_auditlog_immutable ON core_auditlog;
        DROP FUNCTION IF EXISTS core_auditlog_append_only();
    """)


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0019_step4_workflows_sla_rounds_signoff'),
    ]

    operations = [
        migrations.AlterField(
            model_name='user',
            name='role',
            field=models.CharField(
                choices=[
                    ('MEMBER', 'Society Member'),
                    ('CHAIRMAN', 'Society Chairman'),
                    ('CLIENT_ADMIN', 'Client Admin'),
                    ('SITE_MANAGER', 'Site Manager'),
                    ('DEPARTMENT_HEAD', 'Department Head'),
                    ('BILLING_CONTACT', 'Billing Contact'),
                    ('AUDITOR', 'Auditor (Read-Only)'),
                    ('WORKER', 'Facility Worker'),
                    ('SUPERVISOR', 'Facility Supervisor'),
                    ('DIRECTOR', 'Platform Director'),
                    ('STAFF', 'Altsan Internal Staff'),
                ],
                default='MEMBER',
                max_length=24,
            ),
        ),
        migrations.AddField(
            model_name='society',
            name='contract_status',
            field=models.CharField(
                choices=[
                    ('TRIAL', 'Trial'), ('ACTIVE', 'Active'), ('RENEWAL_DUE', 'Renewal Due'),
                    ('SUSPENDED', 'Suspended'), ('TERMINATED', 'Terminated'),
                ],
                default='ACTIVE',
                max_length=20,
            ),
        ),
        migrations.AddField(
            model_name='society',
            name='rate_card',
            field=models.JSONField(blank=True, default=dict),
        ),
        migrations.AddField(
            model_name='society',
            name='renewal_date',
            field=models.DateField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='workerprofile',
            name='pipeline_status',
            field=models.CharField(
                choices=[
                    ('APPLICANT', 'Applicant'), ('VERIFIED', 'Verified'), ('ACTIVE', 'Active'),
                    ('BENCH', 'Bench'), ('SUSPENDED', 'Suspended'), ('EXITED', 'Exited'),
                ],
                default='APPLICANT',
                max_length=20,
            ),
        ),
        migrations.AddField(
            model_name='workerprofile',
            name='id_document_expiry',
            field=models.DateField(blank=True, null=True),
        ),
        migrations.AlterField(
            model_name='auditlog',
            name='society',
            field=models.ForeignKey(
                blank=True, null=True, on_delete=django.db.models.deletion.CASCADE,
                related_name='audit_logs', to='core.society',
            ),
        ),
        migrations.AlterField(
            model_name='auditlog',
            name='actor',
            field=models.ForeignKey(
                blank=True, null=True, on_delete=django.db.models.deletion.PROTECT,
                related_name='audit_logs', to=settings.AUTH_USER_MODEL,
            ),
        ),
        migrations.AlterField(
            model_name='auditlog',
            name='action',
            field=models.CharField(max_length=80),
        ),
        migrations.AlterField(
            model_name='auditlog',
            name='target_model',
            field=models.CharField(blank=True, default='', max_length=50),
        ),
        migrations.AlterField(
            model_name='auditlog',
            name='target_id',
            field=models.UUIDField(blank=True, null=True),
        ),
        migrations.AlterField(
            model_name='auditlog',
            name='changes',
            field=models.JSONField(blank=True, default=dict),
        ),
        migrations.AlterField(
            model_name='auditlog',
            name='reason',
            field=models.TextField(blank=True, default=''),
        ),
        migrations.AddField(
            model_name='auditlog',
            name='category',
            field=models.CharField(
                choices=[
                    ('OPERATIONS', 'Operations'), ('SECURITY', 'Security & Auth'),
                    ('STAFF', 'Staff & Roles'), ('DATA_ACCESS', 'PII / Data Reveal'),
                    ('FINANCE', 'Finance & Payroll'), ('SYSTEM', 'System & Config'),
                    ('EXPORT', 'Data Export'),
                ],
                default='OPERATIONS',
                max_length=24,
            ),
        ),
        migrations.AddField(
            model_name='auditlog',
            name='object_type',
            field=models.CharField(blank=True, default='', max_length=64),
        ),
        migrations.AddField(
            model_name='auditlog',
            name='object_id',
            field=models.CharField(blank=True, default='', max_length=64),
        ),
        migrations.AddField(
            model_name='auditlog',
            name='field_name',
            field=models.CharField(blank=True, default='', max_length=64),
        ),
        migrations.AddField(
            model_name='auditlog',
            name='ip_address',
            field=models.GenericIPAddressField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='auditlog',
            name='user_agent',
            field=models.CharField(blank=True, default='', max_length=255),
        ),
        migrations.CreateModel(
            name='StaffProfile',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('staff_role', models.CharField(
                    choices=[
                        ('SUPER_ADMIN', 'Super Admin'), ('TECH_ADMIN', 'Tech Admin'),
                        ('OPS_MANAGER', 'Operations Manager'), ('HR_PAYROLL', 'HR & Payroll'),
                        ('FINANCE', 'Finance'), ('SALES_SUPPORT', 'Sales & Support'),
                        ('AUDITOR', 'Internal Auditor'),
                    ],
                    max_length=24,
                )),
                ('department', models.CharField(blank=True, default='', max_length=100)),
                ('status', models.CharField(choices=[('ACTIVE', 'Active'), ('DISABLED', 'Disabled')], default='ACTIVE', max_length=20)),
                ('mfa_enrolled', models.BooleanField(default=False)),
                ('totp_secret', models.CharField(blank=True, default='', max_length=64)),
                ('recovery_codes_hashes', models.JSONField(blank=True, default=list)),
                ('last_access_review_at', models.DateTimeField(blank=True, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('created_by', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='created_staff_profiles', to=settings.AUTH_USER_MODEL)),
                ('user', models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name='staff_profile', to=settings.AUTH_USER_MODEL)),
            ],
            options={'ordering': ['user__username']},
        ),
        migrations.CreateModel(
            name='StaffSession',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('jti', models.CharField(db_index=True, max_length=64, unique=True)),
                ('ip_address', models.GenericIPAddressField(blank=True, null=True)),
                ('user_agent', models.CharField(blank=True, default='', max_length=255)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('last_activity_at', models.DateTimeField(auto_now_add=True)),
                ('expires_at', models.DateTimeField()),
                ('revoked_at', models.DateTimeField(blank=True, null=True)),
                ('user', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='staff_sessions', to=settings.AUTH_USER_MODEL)),
            ],
            options={'ordering': ['-created_at']},
        ),
        migrations.CreateModel(
            name='BreakGlassGrant',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('granted_role', models.CharField(
                    choices=[
                        ('SUPER_ADMIN', 'Super Admin'), ('TECH_ADMIN', 'Tech Admin'),
                        ('OPS_MANAGER', 'Operations Manager'), ('HR_PAYROLL', 'HR & Payroll'),
                        ('FINANCE', 'Finance'), ('SALES_SUPPORT', 'Sales & Support'),
                        ('AUDITOR', 'Internal Auditor'),
                    ],
                    max_length=24,
                )),
                ('reason', models.TextField()),
                ('expires_at', models.DateTimeField()),
                ('revoked_at', models.DateTimeField(blank=True, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('granted_by', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='issued_break_glass_grants', to=settings.AUTH_USER_MODEL)),
                ('grantee', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='break_glass_grants', to=settings.AUTH_USER_MODEL)),
            ],
            options={'ordering': ['-created_at']},
        ),
        migrations.RunPython(seed_super_admin_profiles_for_directors, reverse_seed_super_admin_profiles),
        migrations.RunPython(create_auditlog_trigger, drop_auditlog_trigger),
    ]

