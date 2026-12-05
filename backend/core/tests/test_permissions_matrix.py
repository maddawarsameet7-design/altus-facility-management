from rest_framework import status
from rest_framework.test import APITestCase
from core.models import User, Society, Site, Area, Membership


class RolePermissionMatrixTests(APITestCase):
    def setUp(self):
        self.soc_a = Society.objects.create(name='Apex Hospital', client_type='HOSPITAL', address='Baner')
        self.soc_b = Society.objects.create(name='Other Society', client_type='SOCIETY', address='Wakad')
        self.site_a = Site.objects.create(society=self.soc_a, name='Main Block')
        self.area_icu = Area.objects.create(society=self.soc_a, site=self.site_a, name='ICU Wing')
        self.area_opd = Area.objects.create(society=self.soc_a, site=self.site_a, name='OPD Wing')

        self.chairman = User.objects.create_user('chair', 'chair@test.com', 'pass1234', role='CHAIRMAN')
        self.client_admin = User.objects.create_user('cadmin', 'cadmin@test.com', 'pass1234', role='CLIENT_ADMIN')
        self.member = User.objects.create_user('mem', 'mem@test.com', 'pass1234', role='MEMBER')
        self.dept_head = User.objects.create_user('dhead', 'dhead@test.com', 'pass1234', role='DEPARTMENT_HEAD')
        self.billing = User.objects.create_user('bill', 'bill@test.com', 'pass1234', role='BILLING_CONTACT')
        self.auditor = User.objects.create_user('aud', 'aud@test.com', 'pass1234', role='AUDITOR')

        Membership.objects.create(user=self.chairman, society=self.soc_a, role='CHAIRMAN')
        Membership.objects.create(user=self.client_admin, society=self.soc_a, role='CLIENT_ADMIN')
        Membership.objects.create(user=self.member, society=self.soc_a, role='MEMBER')
        m_dh = Membership.objects.create(user=self.dept_head, society=self.soc_a, role='DEPARTMENT_HEAD')
        m_dh.assigned_areas.add(self.area_icu)
        Membership.objects.create(user=self.billing, society=self.soc_a, role='BILLING_CONTACT')
        Membership.objects.create(user=self.auditor, society=self.soc_a, role='AUDITOR')

    def test_auditor_is_read_only(self):
        self.client.force_authenticate(self.auditor)
        res_get = self.client.get('/api/housekeeping/areas/')
        self.assertEqual(res_get.status_code, status.HTTP_200_OK)
        res_post = self.client.post('/api/housekeeping/complaints/', {'title': 'Test'}, format='json')
        self.assertEqual(res_post.status_code, status.HTTP_403_FORBIDDEN)

    def test_billing_contact_cannot_access_worker_pii_or_photos(self):
        self.client.force_authenticate(self.billing)
        res_workers = self.client.get('/api/workers/')
        self.assertEqual(res_workers.status_code, status.HTTP_403_FORBIDDEN)
        res_tasks = self.client.get('/api/housekeeping/tasks/')
        self.assertEqual(res_tasks.status_code, status.HTTP_403_FORBIDDEN)

    def test_department_head_sees_only_assigned_areas(self):
        self.client.force_authenticate(self.dept_head)
        res = self.client.get('/api/housekeeping/areas/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        ids = [item['id'] for item in res.data.get('results', res.data)]
        self.assertIn(str(self.area_icu.id), ids)
        self.assertNotIn(str(self.area_opd.id), ids)

        res_other = self.client.get(f'/api/housekeeping/areas/{self.area_opd.id}/')
        self.assertEqual(res_other.status_code, status.HTTP_404_NOT_FOUND)

    def test_cross_client_returns_404(self):
        self.client.force_authenticate(self.client_admin)
        res = self.client.get(f'/api/societies/{self.soc_b.id}/')
        self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)

