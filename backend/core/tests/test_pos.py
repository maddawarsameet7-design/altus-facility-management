import hashlib
import hmac
import json
from decimal import Decimal
import pytest
from django.contrib.auth import get_user_model
from django.test import override_settings
from rest_framework.test import APIClient

from core.models import AuditLog, DiningTable, Membership, MenuCategory, MenuItem, POSKOT, POSOrder, Society

User = get_user_model()
pytestmark = pytest.mark.django_db


def _setup_outlet(name, username, role='CLIENT_ADMIN'):
    soc = Society.objects.create(name=name, client_type='OFFICE', address='12 MG Road')
    user = User.objects.create_user(username=username, email=f'{username}@example.com', password='Pw!123456', role=role)
    Membership.objects.create(user=user, society=soc, role=role, is_active=True)
    client = APIClient()
    client.force_authenticate(user=user)
    return soc, user, client


@override_settings(HOSPITALITY_POS_ENABLED=False)
def test_pos_flag_off_returns_404():
    soc, _, client = _setup_outlet('Bistro Off', 'bistro_off')
    assert client.get(f'/api/pos/menu/?society_id={soc.id}').status_code == 404
    assert client.get(f'/api/pos/tables/?society_id={soc.id}').status_code == 404
    assert client.get(f'/api/pos/orders/?society_id={soc.id}').status_code == 404
    assert client.get(f'/api/pos/kds/?society_id={soc.id}').status_code == 404
    assert client.get(f'/api/pos/reports/z/?society_id={soc.id}').status_code == 404


@override_settings(HOSPITALITY_POS_ENABLED=True)
def test_menu_table_kot_gst_discount_void_settle_and_z_report():
    soc, _, client = _setup_outlet('Spice Garden', 'spice_admin')

    cat = client.post('/api/pos/menu/', {'society_id': soc.id, 'kind': 'category', 'name': 'Mains'}, format='json')
    assert cat.status_code == 201
    cat_id = cat.json()['id']

    item1 = client.post('/api/pos/menu/', {
        'society_id': soc.id,
        'category_id': cat_id,
        'name': 'Paneer Tikka',
        'price': '200.00',
        'gst_rate': '5.00',
        'dietary_type': 'VEG',
    }, format='json').json()
    item2 = client.post('/api/pos/menu/', {
        'society_id': soc.id,
        'category_id': cat_id,
        'name': 'Butter Naan',
        'price': '50.00',
        'gst_rate': '5.00',
        'dietary_type': 'VEG',
    }, format='json').json()

    tbl = client.post('/api/pos/tables/', {'society_id': soc.id, 'section': 'Main', 'code': 'T1', 'capacity': 4}, format='json').json()

    # Create Dine-In order with 2x Paneer Tikka + 2x Naan = 500.00 subtotal + 25.00 GST (12.50 CGST + 12.50 SGST)
    ord_res = client.post('/api/pos/orders/', {
        'society_id': soc.id,
        'order_type': 'DINE_IN',
        'table_id': tbl['id'],
        'items': [
            {'menu_item_id': item1['id'], 'quantity': 2},
            {'menu_item_id': item2['id'], 'quantity': 2},
        ],
    }, format='json')
    assert ord_res.status_code == 201
    data = ord_res.json()
    oid = data['id']
    assert data['subtotal'] == '500.00'
    assert data['cgst_amount'] == '12.50'
    assert data['sgst_amount'] == '12.50'
    assert data['total_amount'] == '525.00'
    assert DiningTable.objects.get(pk=tbl['id']).status == 'OCCUPIED'

    # KDS shows KOT-001 as NEW and transitions NEW -> PREPARING -> READY -> SERVED
    kds = client.get(f'/api/pos/kds/?society_id={soc.id}').json()['results']
    assert len(kds) == 1
    assert kds[0]['kot_number'] == 'KOT-001'
    kot_id = kds[0]['id']
    for st in ('PREPARING', 'READY', 'SERVED'):
        assert client.post('/api/pos/kds/', {'society_id': soc.id, 'kot_id': kot_id, 'status': st}, format='json').status_code == 200

    # Void 2x Naan requires reason
    naan_row = next(i for i in data['items'] if i['item_name'] == 'Butter Naan')
    assert client.post(f'/api/pos/orders/{oid}/', {'society_id': soc.id, 'action': 'void_item', 'item_id': naan_row['id']}, format='json').status_code == 400
    voided = client.post(f'/api/pos/orders/{oid}/', {
        'society_id': soc.id,
        'action': 'void_item',
        'item_id': naan_row['id'],
        'reason': 'Guest changed mind',
    }, format='json').json()
    assert voided['subtotal'] == '400.00'
    assert voided['total_amount'] == '420.00'

    # Apply 100.00 discount -> 300.00 taxable + 15.00 GST = 315.00
    disc = client.post(f'/api/pos/orders/{oid}/', {
        'society_id': soc.id,
        'action': 'apply_discount',
        'amount': '100.00',
        'reason': 'VIP regular',
    }, format='json').json()
    assert disc['total_amount'] == '315.00'

    # Bill & settle via UPI -> table becomes VACANT
    assert client.post(f'/api/pos/orders/{oid}/', {'society_id': soc.id, 'action': 'bill'}, format='json').status_code == 200
    assert DiningTable.objects.get(pk=tbl['id']).status == 'BILLED'
    paid = client.post(f'/api/pos/orders/{oid}/', {'society_id': soc.id, 'action': 'settle', 'payment_mode': 'UPI'}, format='json').json()
    assert paid['status'] == 'PAID'
    assert DiningTable.objects.get(pk=tbl['id']).status == 'VACANT'

    # Audit trail recorded void, discount, settle
    actions = set(AuditLog.objects.values_list('action', flat=True))
    assert {'POS_ORDER_CREATED', 'POS_ITEM_VOIDED', 'POS_DISCOUNT_APPLIED', 'POS_ORDER_PAID'} <= actions

    # Day-end Z-report
    z = client.get(f'/api/pos/reports/z/?society_id={soc.id}').json()
    assert z['paid_orders_count'] == 1
    assert Decimal(z['net_total']) == Decimal('315.00')
    assert z['by_payment_mode']['UPI'] == '315.00'
    assert z['voided_items_count'] == 1


@override_settings(HOSPITALITY_POS_ENABLED=True)
def test_cross_society_and_worker_role_isolation():
    soc_a, _, _ = _setup_outlet('Outlet A', 'admin_a')
    soc_b, _, client_b = _setup_outlet('Outlet B', 'admin_b')
    worker = User.objects.create_user(username='w_pos', email='w_pos@example.com', password='Pw!123456', role='WORKER')
    Membership.objects.create(user=worker, society=soc_a, role='WORKER', is_active=True)
    w_client = APIClient()
    w_client.force_authenticate(user=worker)

    # Outlet B admin cannot access Outlet A
    assert client_b.get(f'/api/pos/menu/?society_id={soc_a.id}').status_code == 403
    assert client_b.get(f'/api/pos/orders/?society_id={soc_a.id}').status_code == 403
    # Worker cannot access POS
    assert w_client.get(f'/api/pos/menu/?society_id={soc_a.id}').status_code == 403
    assert w_client.get(f'/api/pos/reports/z/?society_id={soc_b.id}').status_code == 403


@override_settings(HOSPITALITY_POS_ENABLED=True, POS_AGGREGATOR_WEBHOOK_SECRET='agg-secret-123')
def test_swiggy_zomato_webhook_hmac_and_idempotency():
    soc, _, _ = _setup_outlet('Cloud Kitchen', 'ck_admin')
    cat = MenuCategory.objects.create(society=soc, name='Bowls')
    item = MenuItem.objects.create(society=soc, category=cat, name='Dal Makhani Bowl', price=Decimal('180.00'))

    body = json.dumps({
        'society_id': str(soc.id),
        'external_order_id': 'SWG-998877',
        'items': [{'menu_item_id': str(item.id), 'quantity': 2}],
    }).encode('utf-8')
    bad = APIClient().post('/api/pos/webhooks/aggregator/swiggy/', data=body, content_type='application/json', HTTP_X_AGGREGATOR_SIGNATURE='bad')
    assert bad.status_code == 403

    sig = hmac.new(b'agg-secret-123', body, hashlib.sha256).hexdigest()
    ok1 = APIClient().post('/api/pos/webhooks/aggregator/swiggy/', data=body, content_type='application/json', HTTP_X_AGGREGATOR_SIGNATURE=sig)
    assert ok1.status_code == 201
    assert ok1.json()['order_type'] == 'SWIGGY'
    assert POSKOT.objects.filter(order_id=ok1.json()['id']).count() == 1

    # Duplicate webhook is idempotent
    ok2 = APIClient().post('/api/pos/webhooks/aggregator/swiggy/', data=body, content_type='application/json', HTTP_X_AGGREGATOR_SIGNATURE=sig)
    assert ok2.status_code == 200
    assert ok2.json()['id'] == ok1.json()['id']
    assert POSOrder.objects.filter(society=soc, external_order_id='SWG-998877').count() == 1


@override_settings(HOSPITALITY_POS_ENABLED=True)
def test_variants_addons_edit_delete_transfer_customer_and_split_payments():
    soc, _, client = _setup_outlet('Dilz Bistro', 'dilz_ops')
    cat_id = client.post('/api/pos/menu/', {'society_id': soc.id, 'kind': 'category', 'name': 'Biryani'}, format='json').json()['id']

    item = client.post('/api/pos/menu/', {
        'society_id': soc.id,
        'category_id': cat_id,
        'name': 'Veg Biryani',
        'price': '180.00',
        'gst_rate': '5.00',
        'variants': [{'name': 'Half', 'price': '140.00'}, {'name': 'Full', 'price': '240.00'}],
        'addons': [{'name': 'Extra Raita', 'price': '30.00'}],
    }, format='json').json()

    # Edit and soft-delete second item
    temp = client.post('/api/pos/menu/', {
        'society_id': soc.id, 'category_id': cat_id, 'name': 'Papad', 'price': '20.00', 'gst_rate': '5.00',
    }, format='json').json()
    assert client.post('/api/pos/menu/', {'society_id': soc.id, 'kind': 'edit_item', 'item_id': temp['id'], 'price': '25.00'}, format='json').json()['price'] == '25.00'
    assert client.post('/api/pos/menu/', {'society_id': soc.id, 'kind': 'delete_item', 'item_id': temp['id']}, format='json').json()['deleted'] is True

    t1 = client.post('/api/pos/tables/', {'society_id': soc.id, 'code': 'T1'}, format='json').json()
    t2 = client.post('/api/pos/tables/', {'society_id': soc.id, 'code': 'T2'}, format='json').json()

    # Order Full (240) + Extra Raita (30) = 270.00 + 5% GST (13.50 -> 6.75 + 6.75) = 283.50
    ord_res = client.post('/api/pos/orders/', {
        'society_id': soc.id,
        'order_type': 'DINE_IN',
        'table_id': t1['id'],
        'customer_name': 'Rahul',
        'customer_phone': '9876543210',
        'customer_gstin': '27AABCU9603R1ZM',
        'items': [{'menu_item_id': item['id'], 'quantity': 1, 'variant_name': 'Full', 'addons': ['Extra Raita']}],
    }, format='json')
    assert ord_res.status_code == 201
    oid = ord_res.json()['id']
    assert ord_res.json()['total_amount'] == '283.50'

    # Transfer table T1 -> T2
    tr = client.post(f'/api/pos/orders/{oid}/', {'society_id': soc.id, 'action': 'transfer_table', 'target_table_id': t2['id']}, format='json')
    assert tr.status_code == 200
    assert tr.json()['table_code'] == 'T2'
    assert DiningTable.objects.get(pk=t1['id']).status == 'VACANT'
    assert DiningTable.objects.get(pk=t2['id']).status == 'OCCUPIED'

    # Reject mismatched split total, accept exact split total (100.00 CASH + 183.50 UPI)
    bad_split = client.post(f'/api/pos/orders/{oid}/', {
        'society_id': soc.id,
        'action': 'settle',
        'payment_splits': [{'mode': 'CASH', 'amount': '100.00'}, {'mode': 'UPI', 'amount': '100.00'}],
    }, format='json')
    assert bad_split.status_code == 400

    ok_split = client.post(f'/api/pos/orders/{oid}/', {
        'society_id': soc.id,
        'action': 'settle',
        'payment_splits': [{'mode': 'CASH', 'amount': '100.00'}, {'mode': 'UPI', 'amount': '183.50'}],
    }, format='json')
    assert ok_split.status_code == 200
    assert ok_split.json()['payment_mode'] == 'SPLIT'

    # Search order history by phone
    hist = client.get(f'/api/pos/orders/?society_id={soc.id}&search=9876543210').json()['results']
    assert len(hist) == 1
    assert hist[0]['customer_gstin'] == '27AABCU9603R1ZM'

    # Z-report splits CASH & UPI accurately
    z = client.get(f'/api/pos/reports/z/?society_id={soc.id}').json()
    assert z['by_payment_mode']['CASH'] == '100.00'
    assert z['by_payment_mode']['UPI'] == '183.50'


@pytest.mark.django_db
def test_aggregator_live_autosync_store_id_sku_masking_and_cancel(settings):
    settings.HOSPITALITY_POS_ENABLED = True
    settings.POS_AGGREGATOR_WEBHOOK_SECRET = ''
    soc, admin, _ = _setup_outlet('Dilz Bistro', 'dilz_agg_admin')
    client = APIClient()
    client.force_authenticate(user=admin)

    # Configure per-outlet Swiggy integration
    cfg = client.post('/api/pos/aggregators/', {
        'society_id': soc.id,
        'action': 'save_config',
        'provider': 'SWIGGY',
        'store_id': 'SWG-DILZ-01',
        'webhook_secret': 'outlet-secret-999',
        'auto_accept': True,
        'is_active': True,
    }, format='json')
    assert cfg.status_code == 200

    # Secret must be masked on GET
    listed = client.get(f'/api/pos/aggregators/?society_id={soc.id}')
    assert listed.status_code == 200
    swiggy_cfg = [x for x in listed.json()['integrations'] if x['provider'] == 'SWIGGY'][0]
    assert swiggy_cfg['store_id'] == 'SWG-DILZ-01'
    assert swiggy_cfg['webhook_secret_masked'] == '****-999'
    assert 'outlet-secret-999' not in json.dumps(listed.json())

    # Create item with Swiggy external SKU
    cat = client.post('/api/pos/menu/', {'society_id': soc.id, 'kind': 'category', 'name': 'Biryani'}, format='json').json()
    item = client.post('/api/pos/menu/', {
        'society_id': soc.id,
        'category_id': cat['id'],
        'name': 'Dum Biryani',
        'price': '250.00',
        'gst_rate': '5.00',
        'external_codes': {'SWIGGY': 'SWG-BIRYANI'},
    }, format='json').json()

    # Incoming webhook resolved via store_id + SKU, verified with per-outlet secret
    anon = APIClient()
    payload = json.dumps({
        'store_id': 'SWG-DILZ-01',
        'external_order_id': 'SWG-LIVE-101',
        'customer_name': 'Aarav',
        'customer_phone': '9988776655',
        'items': [{'sku': 'SWG-BIRYANI', 'quantity': 2}],
    })
    bad = anon.post('/api/pos/webhooks/aggregator/swiggy/', data=payload, content_type='application/json', HTTP_X_AGGREGATOR_SIGNATURE='bad')
    assert bad.status_code == 403

    sig = hmac.new(b'outlet-secret-999', payload.encode('utf-8'), hashlib.sha256).hexdigest()
    ok = anon.post('/api/pos/webhooks/aggregator/swiggy/', data=payload, content_type='application/json', HTTP_X_AGGREGATOR_SIGNATURE=sig)
    assert ok.status_code == 201
    oid = ok.json()['id']
    assert ok.json()['order_type'] == 'SWIGGY'
    assert ok.json()['aggregator_status'] == 'ACCEPTED'
    assert ok.json()['payment_mode'] == 'AGGREGATOR'
    assert ok.json()['total_amount'] == '525.00'

    # Idempotent replay
    replay = anon.post('/api/pos/webhooks/aggregator/swiggy/', data=payload, content_type='application/json', HTTP_X_AGGREGATOR_SIGNATURE=sig)
    assert replay.status_code == 200
    assert replay.json()['id'] == oid

    # Sync menu & update order status to READY
    sync_res = client.post('/api/pos/aggregators/', {'society_id': soc.id, 'action': 'sync_menu_stock'}, format='json')
    assert sync_res.status_code == 200
    assert sync_res.json()['items_synced'] == 1

    st_res = client.post('/api/pos/aggregators/', {'society_id': soc.id, 'action': 'update_order_status', 'order_id': oid, 'aggregator_status': 'READY'}, format='json')
    assert st_res.status_code == 200
    assert st_res.json()['aggregator_status'] == 'READY'

    # Cancellation webhook voids KOT and cancels order
    cancel_payload = json.dumps({
        'store_id': 'SWG-DILZ-01',
        'external_order_id': 'SWG-LIVE-101',
        'event_type': 'ORDER_CANCELLED',
    })
    cancel_sig = hmac.new(b'outlet-secret-999', cancel_payload.encode('utf-8'), hashlib.sha256).hexdigest()
    can_res = anon.post('/api/pos/webhooks/aggregator/swiggy/', data=cancel_payload, content_type='application/json', HTTP_X_AGGREGATOR_SIGNATURE=cancel_sig)
    assert can_res.status_code == 200
    assert can_res.json()['status'] == 'CANCELLED'

    # Simulate test Zomato order
    sim = client.post('/api/pos/aggregators/', {'society_id': soc.id, 'action': 'simulate_test_order', 'provider': 'ZOMATO'}, format='json')
    assert sim.status_code == 201
    assert sim.json()['order_type'] == 'ZOMATO'


@pytest.mark.django_db
def test_short_code_and_merge_table(settings):
    settings.HOSPITALITY_POS_ENABLED = True
    soc, admin, _ = _setup_outlet('Dilz Express', 'dilz_merge_admin')
    client = APIClient()
    client.force_authenticate(user=admin)

    cat = client.post('/api/pos/menu/', {'society_id': soc.id, 'kind': 'category', 'name': 'Breads'}, format='json').json()
    item = client.post('/api/pos/menu/', {
        'society_id': soc.id,
        'category_id': cat['id'],
        'name': 'Butter Naan',
        'short_code': 'bn1',
        'price': '50.00',
        'gst_rate': '5.00',
    }, format='json').json()

    menu_res = client.get(f'/api/pos/menu/?society_id={soc.id}').json()
    assert menu_res['items'][0]['short_code'] == 'BN1'

    t1 = client.post('/api/pos/tables/', {'society_id': soc.id, 'code': 'T1', 'capacity': 4}, format='json').json()
    t2 = client.post('/api/pos/tables/', {'society_id': soc.id, 'code': 'T2', 'capacity': 4}, format='json').json()

    o1 = client.post('/api/pos/orders/', {
        'society_id': soc.id,
        'order_type': 'DINE_IN',
        'table_id': t1['id'],
        'items': [{'menu_item_id': item['id'], 'quantity': 2}],
    }, format='json').json()
    o2 = client.post('/api/pos/orders/', {
        'society_id': soc.id,
        'order_type': 'DINE_IN',
        'table_id': t2['id'],
        'items': [{'menu_item_id': item['id'], 'quantity': 1}],
    }, format='json').json()

    merged = client.post(f"/api/pos/orders/{o1['id']}/", {
        'society_id': soc.id,
        'action': 'merge_table',
        'source_table_id': t2['id'],
    }, format='json')
    assert merged.status_code == 200
    assert merged.json()['subtotal'] == '150.00'
    assert DiningTable.objects.get(pk=t2['id']).status == 'VACANT'
    assert POSOrder.objects.get(pk=o2['id']).status == 'CANCELLED'



