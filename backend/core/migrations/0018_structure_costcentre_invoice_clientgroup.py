from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion
import uuid


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0017_multitype_roles_and_scoping'),
    ]

    operations = [
        migrations.CreateModel(
            name='ClientGroup',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('name', models.CharField(max_length=255)),
                ('is_active', models.BooleanField(default=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('admins', models.ManyToManyField(blank=True, related_name='managed_client_groups', to=settings.AUTH_USER_MODEL)),
            ],
            options={'ordering': ['name']},
        ),
        migrations.AddField(
            model_name='society',
            name='client_group',
            field=models.ForeignKey(
                blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL,
                related_name='societies', to='core.clientgroup',
            ),
        ),
        migrations.CreateModel(
            name='CostCentre',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('name', models.CharField(max_length=255)),
                ('code', models.CharField(max_length=64)),
                ('po_number', models.CharField(blank=True, default='', max_length=100)),
                ('billing_email', models.EmailField(blank=True, default='', max_length=254)),
                ('gstin', models.CharField(blank=True, default='', max_length=20)),
                ('is_active', models.BooleanField(default=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('society', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='cost_centres', to='core.society')),
            ],
            options={
                'ordering': ['code', 'name'],
                'unique_together': {('society', 'code')},
            },
        ),
        migrations.CreateModel(
            name='Invoice',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('invoice_number', models.CharField(max_length=64, unique=True)),
                ('period_start', models.DateField()),
                ('period_end', models.DateField()),
                ('po_number', models.CharField(blank=True, default='', max_length=100)),
                ('subtotal', models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ('gst_amount', models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ('total_amount', models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ('attendance_annexure', models.JSONField(blank=True, default=dict)),
                ('status', models.CharField(choices=[('DRAFT', 'Draft'), ('ISSUED', 'Issued'), ('PAID', 'Paid')], default='ISSUED', max_length=20)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('cost_centre', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='invoices', to='core.costcentre')),
                ('society', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='invoices', to='core.society')),
            ],
            options={'ordering': ['-period_end', '-created_at']},
        ),
        migrations.AddField(
            model_name='area',
            name='area_type',
            field=models.CharField(
                choices=[
                    ('WING', 'Wing'), ('FLOOR', 'Floor'), ('WARD', 'Ward'),
                    ('DEPARTMENT', 'Department'), ('ZONE', 'Zone'), ('COMMON', 'Common Area'),
                ],
                default='COMMON',
                max_length=20,
            ),
        ),
        migrations.AddField(
            model_name='area',
            name='parent_area',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='sub_areas', to='core.area'),
        ),
        migrations.AddField(
            model_name='area',
            name='criticality',
            field=models.CharField(choices=[('STANDARD', 'Standard'), ('CRITICAL', 'Critical')], default='STANDARD', max_length=20),
        ),
        migrations.AddField(
            model_name='area',
            name='cost_centre',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='areas', to='core.costcentre'),
        ),
        migrations.AddField(
            model_name='post',
            name='criticality',
            field=models.CharField(choices=[('STANDARD', 'Standard'), ('CRITICAL', 'Critical')], default='STANDARD', max_length=20),
        ),
        migrations.AddField(
            model_name='post',
            name='cost_centre',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='posts', to='core.costcentre'),
        ),
    ]

