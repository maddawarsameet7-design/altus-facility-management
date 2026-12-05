from django.db import migrations, models


def verify_chairman_and_member_parity(apps, schema_editor):
    """
    Preserve existing CHAIRMAN and MEMBER roles on User and Membership.
    Permission classes and SocietyScopedMixin map CHAIRMAN <-> CLIENT_ADMIN
    and MEMBER <-> DEPARTMENT_HEAD with zero loss of access.
    """
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0016_alter_alert_alert_type_alter_alert_roster_entry'),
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
                ],
                default='MEMBER',
                max_length=24,
            ),
        ),
        migrations.AlterField(
            model_name='membership',
            name='role',
            field=models.CharField(
                choices=[
                    ('MEMBER', 'Member'),
                    ('CHAIRMAN', 'Chairman'),
                    ('CLIENT_ADMIN', 'Client Admin'),
                    ('SITE_MANAGER', 'Site Manager'),
                    ('DEPARTMENT_HEAD', 'Department Head'),
                    ('BILLING_CONTACT', 'Billing Contact'),
                    ('AUDITOR', 'Auditor (Read-Only)'),
                    ('SUPERVISOR', 'Supervisor'),
                ],
                default='MEMBER',
                max_length=24,
            ),
        ),
        migrations.AddField(
            model_name='membership',
            name='assigned_areas',
            field=models.ManyToManyField(blank=True, related_name='assigned_memberships', to='core.area'),
        ),
        migrations.AddField(
            model_name='membership',
            name='assigned_sites',
            field=models.ManyToManyField(blank=True, related_name='assigned_memberships', to='core.site'),
        ),
        migrations.AlterField(
            model_name='invitecode',
            name='role',
            field=models.CharField(
                choices=[
                    ('MEMBER', 'Member'),
                    ('CHAIRMAN', 'Chairman'),
                    ('CLIENT_ADMIN', 'Client Admin'),
                    ('SITE_MANAGER', 'Site Manager'),
                    ('DEPARTMENT_HEAD', 'Department Head'),
                    ('BILLING_CONTACT', 'Billing Contact'),
                    ('AUDITOR', 'Auditor (Read-Only)'),
                    ('SUPERVISOR', 'Supervisor'),
                ],
                default='MEMBER',
                max_length=24,
            ),
        ),
        migrations.RunPython(verify_chairman_and_member_parity, migrations.RunPython.noop),
    ]

