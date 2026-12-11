import pytest
from django.contrib.auth import get_user_model
from django.test import override_settings
from rest_framework.test import APIClient

from core.auth_context import compute_home_route
from core.models import DiningTable, Membership, MenuCategory, MenuItem, Society, UserPreference

User = get_user_model()
pytestmark = pytest.mark.django_db


@pytest.mark.parametrize(
    'client_type,roles,enabled_modules,expected',
    [
        ('SOCIETY', ['CHAIRMAN'], ['society_portal'], '/chairman'),
        ('SOCIETY', ['CLIENT_ADMIN'], ['society_portal'], '/chairman'),
        ('SOCIETY', ['MEMBER'], ['society_portal'], '/'),
        ('SOCIETY', ['SUPERVISOR'], ['society_portal'], '/supervisor'),
        ('SOCIETY', ['BILLING_CONTACT'], ['society_portal'], '/billing'),
        ('SOCIETY', ['AUDITOR'], ['society_portal'], '/auditor'),
        ('SOCIETY', ['SITE_MANAGER'], ['society_portal'], '/board'),
        ('HOSPITAL', ['CLIENT_ADMIN'], [], '/not-available?reason=portal_unbuilt'),
        ('OFFICE', ['CLIENT_ADMIN'], [], '/not-available?reason=portal_unbuilt'),
        ('RESTAURANT', ['CASHIER'], ['pos'], '/pos'),
        ('RESTAURANT', ['CLIENT_ADMIN'], ['pos'], '/pos'),
        ('RESTAURANT', ['KITCHEN'], ['pos'], '/pos/kds'),
        ('HOTEL', ['CASHIER'], ['pos'], '/pos'),
        ('HOTEL', ['KITCHEN'], ['pos'], '/pos/kds'),
        ('RESTAURANT', ['CASHIER'], [], '/not-available?reason=module_disabled'),
        ('HOTEL', ['KITCHEN'], [], '/not-available?reason=module_disabled'),
    ],
)
def test_compute_home_route_table(client_type, roles, enabled_modules, expected):
    assert compute_home_route(client_type, roles, enabled_modules) == expected


@override_settings(HOSPITALITY_POS_ENABLED=True)
def test_auth_context_all_types_excludes_inactive_and_suspended():
    user = User.objects.create_user(username='multi_u', email='multi_u@example.com', password='Pw!123456', role='MEMBER')
    soc = Society.objects.create(name='Green Woods', client_type='SOCIETY', address='Pune')
    hosp = Society.objects.create(name='City Care', client_type='HOSPITAL', address='Pune')
    rest = Society.objects.create(name='Spice Hub', client_type='RESTAURANT', address='Pune')
    susp = Society.objects.create(name='Suspended Cafe', client_type='RESTAURANT', contract_status='SUSPENDED', address='Pune')
    inact_soc = Society.objects.create(name='Inactive Soc', client_type='SOCIETY', address='Pune')

    Membership.objects.create(user=user, society=soc, role='CHAIRMAN', is_active=True)
    Membership.objects.create(user=user, society=hosp, role='CLIENT_ADMIN', is_active=True)
    Membership.objects.create(user=user, society=rest, role='KITCHEN', is_active=True)
    Membership.objects.create(user=user, society=susp, role='CASHIER', is_active=True)
    Membership.objects.create(user=user, society=inact_soc, role='MEMBER', is_active=False)

    client = APIClient()
    client.force_authenticate(user=user)
    res = client.get('/api/auth/context/')
    assert res.status_code == 200
    items = {m['name']: m for m in res.json()['memberships']}
    assert set(items.keys()) == {'Green Woods', 'City Care', 'Spice Hub'}
    assert items['Green Woods']['home_route'] == '/chairman'
    assert items['City Care']['home_route'] == '/org'
    assert '/org' in items['City Care']['allowed_routes']
    assert items['Spice Hub']['home_route'] == '/pos/kds'

    # With HOSPITALITY_POS_ENABLED=False, restaurant goes to module_disabled
    with override_settings(HOSPITALITY_POS_ENABLED=False):
        off_res = client.get('/api/auth/context/')
        off_items = {m['name']: m for m in off_res.json()['memberships']}
        assert off_items['Spice Hub']['home_route'] == '/not-available?reason=module_disabled'


def test_auth_context_staff_and_worker_responses():
    staff = User.objects.create_user(username='ctx_staff', email='ctx_staff@altsan.com', password='Pw!123456', role='STAFF')
    director = User.objects.create_user(username='ctx_dir', email='ctx_dir@altsan.com', password='Pw!123456', role='DIRECTOR')
    worker = User.objects.create_user(username='ctx_work', email='ctx_work@example.com', password='Pw!123456', role='WORKER')

    for u, expected_portal in ((staff, 'console'), (director, 'console'), (worker, 'worker_app')):
        c = APIClient()
        c.force_authenticate(user=u)
        res = c.get('/api/auth/context/')
        assert res.status_code == 403
        assert res.json()['portal'] == expected_portal


def test_auth_context_select_and_preference_404_on_non_member():
    user = User.objects.create_user(username='sel_u', email='sel_u@example.com', password='Pw!123456', role='MEMBER')
    soc1 = Society.objects.create(name='Alpha', client_type='SOCIETY', address='Pune')
    soc2 = Society.objects.create(name='Beta', client_type='SOCIETY', address='Pune')
    other = Society.objects.create(name='Gamma', client_type='SOCIETY', address='Pune')
    Membership.objects.create(user=user, society=soc1, role='MEMBER', is_active=True)
    Membership.objects.create(user=user, society=soc2, role='BILLING_CONTACT', is_active=True)

    c = APIClient()
    c.force_authenticate(user=user)
    assert c.post('/api/auth/context/select/', {'client_id': str(other.id)}, format='json').status_code == 404

    ok = c.post('/api/auth/context/select/', {'client_id': str(soc2.id)}, format='json')
    assert ok.status_code == 200
    assert ok.json()['default_client_id'] == str(soc2.id)
    assert UserPreference.objects.get(user=user).last_used_client_id == soc2.id


@override_settings(HOSPITALITY_POS_ENABLED=True)
def test_kitchen_role_restricted_to_kds_only_and_cross_tenant_404():
    rest = Society.objects.create(name='Tandoor House', client_type='RESTAURANT', address='Pune')
    other = Society.objects.create(name='Other Bistro', client_type='RESTAURANT', address='Pune')
    cat = MenuCategory.objects.create(society=rest, name='Starters')
    MenuItem.objects.create(society=rest, category=cat, name='Kebab', price='150.00')
    DiningTable.objects.create(society=rest, code='T1')

    kitchen_u = User.objects.create_user(username='kds_u', email='kds@example.com', password='Pw!123456', role='KITCHEN')
    Membership.objects.create(user=kitchen_u, society=rest, role='KITCHEN', is_active=True)
    kc = APIClient()
    kc.force_authenticate(user=kitchen_u)

    # KITCHEN can read KDS
    assert kc.get(f'/api/pos/kds/?society_id={rest.id}').status_code == 200
    # KITCHEN blocked from menu, tables, orders, Z-report
    assert kc.get(f'/api/pos/menu/?society_id={rest.id}').status_code == 403
    assert kc.get(f'/api/pos/tables/?society_id={rest.id}').status_code == 403
    assert kc.get(f'/api/pos/orders/?society_id={rest.id}').status_code == 403
    assert kc.get(f'/api/pos/reports/z/?society_id={rest.id}').status_code == 403
    # Cross-tenant KDS blocked
    assert kc.get(f'/api/pos/kds/?society_id={other.id}').status_code == 403
