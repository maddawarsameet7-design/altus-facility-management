from datetime import date, time, timedelta
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from core.models import (
    User, Society, Site, Area, Post, Shift, DailyRoster,
    Membership, TaskTemplate, TaskInstance, ReplacementRequest, Notification
)
from core.workflows import (
    handle_critical_post_gap, create_24x7_shift_templates,
    generate_round_tasks_for_shift, build_monthly_report, render_monthly_report_pdf
)


class HospitalAndOfficeWorkflowTests(APITestCase):
    def setUp(self):
        self.hospital = Society.objects.create(name='Ruby Care', client_type='HOSPITAL', address='Baner')
        self.office = Society.objects.create(name='TechPark One', client_type='OFFICE', address='Hinjawadi')
        self.h_site = Site.objects.create(society=self.hospital, name='ICU Block')
        self.o_site = Site.objects.create(society=self.office, name='Tower B')
        self.icu = Area.objects.create(society=self.hospital, site=self.h_site, name='ICU', area_type='WARD', criticality='CRITICAL')
        self.opd = Area.objects.create(society=self.hospital, site=self.h_site, name='OPD', area_type='DEPARTMENT')
        self.floor4 = Area.objects.create(society=self.office, site=self.o_site, name='Floor 4', area_type='FLOOR')

        self.h_admin = User.objects.create_user('h_admin', 'ha@test.com', 'pass1234', role='CLIENT_ADMIN')
        self.icu_head = User.objects.create_user('icu_head', 'ih@test.com', 'pass1234', role='DEPARTMENT_HEAD')
        Membership.objects.create(user=self.h_admin, society=self.hospital, role='CLIENT_ADMIN')
        m_ih = Membership.objects.create(user=self.icu_head, society=self.hospital, role='DEPARTMENT_HEAD')
        m_ih.assigned_areas.add(self.icu)

        self.critical_post = Post.objects.create(
            society=self.hospital, site=self.h_site, name='ICU Sterile Post', criticality='CRITICAL'
        )
        self.office_post = Post.objects.create(
            society=self.office, site=self.o_site, name='Floor 4 Upkeep', criticality='STANDARD'
        )

    def test_critical_post_opens_replacement_and_notifies_admin(self):
        shifts = create_24x7_shift_templates(self.critical_post)
        self.assertEqual(len(shifts), 3)
        now = timezone.now()
        slot = DailyRoster.objects.create(
            society=self.hospital, post=self.critical_post, shift=shifts[0],
            date=timezone.localdate(), slot_number=1, status='UNFILLED',
            shift_start_at=now, shift_end_at=now + timedelta(hours=8)
        )
        rep = handle_critical_post_gap(slot, trigger_reason='UNFILLED', actor=self.h_admin)
        self.assertIsNotNone(rep)
        self.assertIsNotNone(rep.escalated_at)
        self.assertTrue(
            Notification.objects.filter(recipient=self.h_admin, notification_type='CRITICAL_POST_GAP').exists()
        )

    def test_hospital_zone_department_head_signoff_and_empty_starter(self):
        self.assertEqual(TaskTemplate.objects.filter(society=self.hospital).count(), 0)
        shifts = create_24x7_shift_templates(self.critical_post)
        now = timezone.now()
        t_icu = TaskInstance.objects.create(
            society=self.hospital, post=self.critical_post, shift=shifts[0], area=self.icu,
            name='ICU Sanitization', due_date=timezone.localdate(),
            shift_start_at=now, shift_end_at=now, status='DONE'
        )
        t_opd = TaskInstance.objects.create(
            society=self.hospital, post=self.critical_post, shift=shifts[0], area=self.opd,
            name='OPD Mop', due_date=timezone.localdate(),
            shift_start_at=now, shift_end_at=now, status='DONE'
        )
        self.client.force_authenticate(self.icu_head)
        res_ok = self.client.post(f'/api/housekeeping/tasks/{t_icu.id}/signoff/', {'comment': 'Spotless'}, format='json')
        self.assertEqual(res_ok.status_code, status.HTTP_200_OK)
        res_other = self.client.post(f'/api/housekeeping/tasks/{t_opd.id}/signoff/', {'comment': 'Nope'}, format='json')
        self.assertEqual(res_other.status_code, status.HTTP_404_NOT_FOUND)

    def test_round_based_task_generation_for_offices(self):
        shift = Shift.objects.create(
            society=self.office, post=self.office_post, name='Day Shift',
            start_time=time(8, 0), end_time=time(16, 0)
        )
        tpl = TaskTemplate.objects.create(
            society=self.office, post=self.office_post, area=self.floor4, shift=shift,
            name='Washroom Round', interval_hours=2, photo_required='AFTER_ONLY',
            window_start=time(8, 0), window_end=time(16, 0)
        )
        instances = generate_round_tasks_for_shift(tpl, date(2026, 12, 4))
        self.assertEqual(len(instances), 4)
        self.assertEqual([i.round_number for i in instances], [1, 2, 3, 4])

    def test_monthly_report_and_pdf_export(self):
        report = build_monthly_report(self.hospital, 2026, 12)
        self.assertEqual(report['client_type'], 'HOSPITAL')
        self.assertIn('zone_coverage', report)
        pdf = render_monthly_report_pdf(report)
        self.assertTrue(pdf.startswith(b'%PDF-1.4'))

