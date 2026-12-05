from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0018_structure_costcentre_invoice_clientgroup'),
    ]

    operations = [
        migrations.AddField(
            model_name='societysettings',
            name='on_demand_sla_minutes',
            field=models.IntegerField(default=60),
        ),
        migrations.AddField(
            model_name='tasktemplate',
            name='interval_hours',
            field=models.PositiveIntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='tasktemplate',
            name='window_start',
            field=models.TimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='tasktemplate',
            name='window_end',
            field=models.TimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='taskinstance',
            name='round_number',
            field=models.PositiveIntegerField(default=1),
        ),
        migrations.AddField(
            model_name='taskinstance',
            name='signed_off_by',
            field=models.ForeignKey(
                blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL,
                related_name='signed_off_tasks', to=settings.AUTH_USER_MODEL,
            ),
        ),
        migrations.AddField(
            model_name='taskinstance',
            name='signed_off_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='taskinstance',
            name='signoff_comment',
            field=models.TextField(blank=True, default=''),
        ),
        migrations.RemoveConstraint(
            model_name='taskinstance',
            name='unique_task_template_due_date',
        ),
        migrations.AddConstraint(
            model_name='taskinstance',
            constraint=models.UniqueConstraint(
                condition=models.Q(('is_rework', False), ('template__isnull', False)),
                fields=('template', 'due_date', 'round_number'),
                name='unique_task_template_due_date',
            ),
        ),
        migrations.AddField(
            model_name='complaint',
            name='priority',
            field=models.CharField(
                choices=[('LOW', 'Low'), ('MEDIUM', 'Medium'), ('HIGH', 'High'), ('CRITICAL', 'Critical')],
                default='MEDIUM',
                max_length=20,
            ),
        ),
        migrations.AddField(
            model_name='complaint',
            name='response_target_minutes',
            field=models.IntegerField(default=60),
        ),
    ]

