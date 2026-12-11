import hashlib
import hmac
import json
import urllib.error
import urllib.request
from decimal import Decimal, ROUND_HALF_UP
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.conf import settings
from django.db import transaction
from django.db.models import Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions as drf_permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    AggregatorIntegration,
    AuditLog,
    DiningTable,
    Membership,
    MenuCategory,
    MenuItem,
    POSKOT,
    POSOrder,
    POSOrderItem,
    Society,
)
from .permissions import IsHospitalityPOSEnabled
from .staff_auth import get_client_ip

TWO_PLACES = Decimal('0.01')
ALLOWED_POS_ROLES = ('CLIENT_ADMIN', 'CHAIRMAN', 'SUPERVISOR', 'SITE_MANAGER', 'BILLING_CONTACT', 'CASHIER', 'DIRECTOR', 'STAFF')
ALLOWED_KDS_ROLES = ALLOWED_POS_ROLES + ('KITCHEN',)


def _q2(val):
    return Decimal(val).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def _log_pos_audit(request, action, target_type, target_id, details=None, reason=''):
    actor = request.user if (request and getattr(request.user, 'is_authenticated', False)) else None
    AuditLog.objects.create(
        actor=actor,
        action=action,
        category='OPERATIONS',
        object_type=target_type,
        object_id=str(target_id),
        changes=details or {},
        reason=reason,
        ip_address=get_client_ip(request) if request else None,
        user_agent=(request.META.get('HTTP_USER_AGENT', '')[:255] if request else ''),
    )


def _broadcast_kds(society_id, event_type, payload):
    try:
        layer = get_channel_layer()
        if layer:
            async_to_sync(layer.group_send)(
                f'pos_kds_{society_id}',
                {'type': 'kds_update', 'event': event_type, 'payload': payload},
            )
    except Exception:
        pass


def _resolve_outlet(request, allow_kitchen=False):
    user = request.user
    if not user or not user.is_authenticated:
        return None
    allowed_set = ALLOWED_KDS_ROLES if allow_kitchen else ALLOWED_POS_ROLES
    user_role = getattr(user, 'role', None)
    if user_role not in allowed_set and user_role != 'MEMBER':
        return None
    society_id = (
        request.query_params.get('society_id')
        or (request.data.get('society_id') if hasattr(request, 'data') and isinstance(request.data, dict) else None)
        or request.headers.get('X-Society-ID')
    )
    if user_role in ('STAFF', 'DIRECTOR'):
        if society_id:
            return Society.objects.filter(pk=society_id).first()
        return Society.objects.order_by('id').first()
    memberships = Membership.objects.filter(user=user, is_active=True).select_related('society')
    m = memberships.filter(society_id=society_id).first() if society_id else memberships.first()
    if not m:
        return None
    eff_role = m.role or user_role
    if eff_role == 'KITCHEN' and not allow_kitchen:
        return None
    if eff_role not in allowed_set:
        return None
    return m.society


def _recalculate_order_totals(order):
    subtotal = Decimal('0.00')
    total_tax = Decimal('0.00')
    for item in order.items.filter(is_voided=False):
        line_sub = _q2(item.unit_price * item.quantity)
        line_tax = _q2(line_sub * item.gst_rate / Decimal('100.00'))
        subtotal += line_sub
        total_tax += line_tax
    discount = min(_q2(order.discount_amount or Decimal('0.00')), subtotal)
    if subtotal > Decimal('0.00') and discount > Decimal('0.00'):
        tax_ratio = (subtotal - discount) / subtotal
        total_tax = _q2(total_tax * tax_ratio)
    cgst = _q2(total_tax / Decimal('2.00'))
    sgst = _q2(total_tax - cgst)
    grand_total = _q2((subtotal - discount) + cgst + sgst)
    order.subtotal = subtotal
    order.discount_amount = discount
    order.cgst_amount = cgst
    order.sgst_amount = sgst
    order.total_amount = grand_total
    order.save(update_fields=['subtotal', 'discount_amount', 'cgst_amount', 'sgst_amount', 'total_amount'])


def _next_order_number(society):
    today = timezone.localdate()
    count = POSOrder.objects.filter(society=society, created_at__date=today).count() + 1
    return f'ORD-{today.strftime("%m%d")}-{count:04d}'


def _next_kot_number(society):
    today = timezone.localdate()
    count = POSKOT.objects.filter(society=society, created_at__date=today).count() + 1
    return f'KOT-{count:03d}'


def _serialize_order(order):
    return {
        'id': str(order.id),
        'society_id': str(order.society_id),
        'order_number': order.order_number,
        'order_type': order.order_type,
        'table_id': str(order.table_id) if order.table_id else None,
        'table_code': order.table.code if order.table_id else None,
        'room_number': order.room_number,
        'external_order_id': order.external_order_id,
        'aggregator_status': order.aggregator_status,
        'customer_name': order.customer_name,
        'customer_phone': order.customer_phone,
        'customer_gstin': order.customer_gstin,
        'status': order.status,
        'subtotal': str(order.subtotal),
        'cgst_amount': str(order.cgst_amount),
        'sgst_amount': str(order.sgst_amount),
        'discount_amount': str(order.discount_amount),
        'discount_reason': order.discount_reason,
        'total_amount': str(order.total_amount),
        'payment_mode': order.payment_mode,
        'payment_splits': order.payment_splits or [],
        'payment_reference': order.payment_reference,
        'billed_at': order.billed_at.isoformat() if order.billed_at else None,
        'paid_at': order.paid_at.isoformat() if order.paid_at else None,
        'created_at': order.created_at.isoformat(),
        'items': [
            {
                'id': str(i.id),
                'menu_item_id': str(i.menu_item_id),
                'item_name': i.item_name,
                'unit_price': str(i.unit_price),
                'gst_rate': str(i.gst_rate),
                'quantity': i.quantity,
                'variant_name': i.variant_name,
                'addons_snapshot': i.addons_snapshot or [],
                'notes': i.notes,
                'is_voided': i.is_voided,
                'void_reason': i.void_reason,
                'kot_number': i.kot.kot_number if i.kot_id else None,
            }
            for i in order.items.select_related('kot').all()
        ],
    }


def _resolve_item_unit_price(menu_item, variant_name, addon_names):
    base = menu_item.price
    if variant_name:
        for v in (menu_item.variants or []):
            if isinstance(v, dict) and str(v.get('name', '')).strip().lower() == variant_name.strip().lower():
                base = _q2(Decimal(str(v.get('price', base))))
                break
    addons_snapshot = []
    if addon_names:
        wanted = {str(a).strip().lower() for a in addon_names if a}
        for a in (menu_item.addons or []):
            if isinstance(a, dict) and str(a.get('name', '')).strip().lower() in wanted:
                ap = _q2(Decimal(str(a.get('price', '0.00'))))
                base += ap
                addons_snapshot.append({'name': a.get('name'), 'price': str(ap)})
    return _q2(base), addons_snapshot


def _create_kot_with_items(order, items_payload, actor):
    if not items_payload:
        return None
    kot = POSKOT.objects.create(
        society=order.society,
        order=order,
        kot_number=_next_kot_number(order.society),
        status='NEW',
        created_by=actor,
    )
    for entry in items_payload:
        menu_item = get_object_or_404(MenuItem, pk=entry['menu_item_id'], society=order.society, is_active=True)
        qty = int(entry.get('quantity') or 1)
        if qty < 1:
            continue
        variant_name = str(entry.get('variant_name') or '')[:80]
        unit_price, addons_snapshot = _resolve_item_unit_price(menu_item, variant_name, entry.get('addons') or [])
        POSOrderItem.objects.create(
            order=order,
            kot=kot,
            menu_item=menu_item,
            item_name=menu_item.name,
            unit_price=unit_price,
            gst_rate=menu_item.gst_rate,
            quantity=qty,
            variant_name=variant_name,
            addons_snapshot=addons_snapshot,
            notes=str(entry.get('notes') or '')[:255],
        )
    _recalculate_order_totals(order)
    _broadcast_kds(order.society_id, 'KOT_CREATED', {'kot_id': str(kot.id), 'kot_number': kot.kot_number, 'order_number': order.order_number})
    return kot


class POSMenuView(APIView):
    permission_classes = [IsHospitalityPOSEnabled, drf_permissions.IsAuthenticated]

    def get(self, request):
        society = _resolve_outlet(request)
        if not society:
            return Response({'detail': 'No authorized outlet access.'}, status=status.HTTP_403_FORBIDDEN)
        cats = MenuCategory.objects.filter(society=society, is_active=True)
        items = MenuItem.objects.filter(society=society, is_active=True).select_related('category')
        return Response({
            'society_id': society.id,
            'society_name': society.name,
            'categories': [{'id': str(c.id), 'name': c.name, 'sort_order': c.sort_order} for c in cats],
            'items': [
                {
                    'id': str(i.id),
                    'category_id': str(i.category_id),
                    'category_name': i.category.name,
                    'name': i.name,
                    'short_code': i.short_code,
                    'description': i.description,
                    'price': str(i.price),
                    'gst_rate': str(i.gst_rate),
                    'dietary_type': i.dietary_type,
                    'variants': i.variants or [],
                    'addons': i.addons or [],
                    'external_codes': i.external_codes or {},
                    'in_stock': i.in_stock,
                }
                for i in items
            ],
        })

    def post(self, request):
        society = _resolve_outlet(request)
        if not society:
            return Response({'detail': 'No authorized outlet access.'}, status=status.HTTP_403_FORBIDDEN)
        kind = (request.data.get('kind') or 'item').lower()
        if kind == 'category':
            name = (request.data.get('name') or '').strip()
            if not name:
                return Response({'detail': 'Category name is required.'}, status=status.HTTP_400_BAD_REQUEST)
            cat, _ = MenuCategory.objects.get_or_create(
                society=society, name=name, defaults={'sort_order': int(request.data.get('sort_order') or 0)}
            )
            return Response({'id': str(cat.id), 'name': cat.name}, status=status.HTTP_201_CREATED)

        if kind == 'toggle_stock':
            item = get_object_or_404(MenuItem, pk=request.data.get('item_id'), society=society)
            item.in_stock = not item.in_stock
            item.save(update_fields=['in_stock'])
            return Response({'id': str(item.id), 'in_stock': item.in_stock})

        if kind == 'edit_item':
            item = get_object_or_404(MenuItem, pk=request.data.get('item_id'), society=society, is_active=True)
            if request.data.get('name'):
                item.name = str(request.data['name']).strip()[:160]
            if 'short_code' in request.data:
                item.short_code = str(request.data.get('short_code') or '').strip().upper()[:24]
            if 'price' in request.data and request.data['price'] != '':
                item.price = _q2(Decimal(str(request.data['price'])))
            if 'gst_rate' in request.data and request.data['gst_rate'] != '':
                item.gst_rate = _q2(Decimal(str(request.data['gst_rate'])))
            if request.data.get('dietary_type'):
                item.dietary_type = str(request.data['dietary_type']).upper()
            if 'variants' in request.data:
                item.variants = request.data.get('variants') or []
            if 'addons' in request.data:
                item.addons = request.data.get('addons') or []
            if 'external_codes' in request.data and isinstance(request.data.get('external_codes'), dict):
                item.external_codes = request.data['external_codes']
            if request.data.get('category_id'):
                item.category = get_object_or_404(MenuCategory, pk=request.data['category_id'], society=society)
            item.save()
            return Response({'id': str(item.id), 'name': item.name, 'price': str(item.price)})

        if kind == 'delete_item':
            item = get_object_or_404(MenuItem, pk=request.data.get('item_id'), society=society, is_active=True)
            item.is_active = False
            item.save(update_fields=['is_active'])
            return Response({'id': str(item.id), 'deleted': True})

        cat = get_object_or_404(MenuCategory, pk=request.data.get('category_id'), society=society)
        item = MenuItem.objects.create(
            society=society,
            category=cat,
            name=(request.data.get('name') or '').strip(),
            short_code=str(request.data.get('short_code') or '').strip().upper()[:24],
            description=(request.data.get('description') or '')[:255],
            price=_q2(Decimal(str(request.data.get('price') or '0.00'))),
            gst_rate=_q2(Decimal(str(request.data.get('gst_rate') or '5.00'))),
            dietary_type=(request.data.get('dietary_type') or 'VEG').upper(),
            variants=request.data.get('variants') or [],
            addons=request.data.get('addons') or [],
            external_codes=request.data.get('external_codes') if isinstance(request.data.get('external_codes'), dict) else {},
            in_stock=bool(request.data.get('in_stock', True)),
        )
        return Response({'id': str(item.id), 'name': item.name, 'price': str(item.price)}, status=status.HTTP_201_CREATED)


class POSTableView(APIView):
    permission_classes = [IsHospitalityPOSEnabled, drf_permissions.IsAuthenticated]

    def get(self, request):
        society = _resolve_outlet(request)
        if not society:
            return Response({'detail': 'No authorized outlet access.'}, status=status.HTTP_403_FORBIDDEN)
        tables = DiningTable.objects.filter(society=society)
        open_orders = {
            str(o.table_id): str(o.id)
            for o in POSOrder.objects.filter(society=society, status__in=('OPEN', 'BILLED'), table__isnull=False)
        }
        return Response({
            'results': [
                {
                    'id': str(t.id),
                    'section': t.section,
                    'code': t.code,
                    'capacity': t.capacity,
                    'status': t.status,
                    'active_order_id': open_orders.get(str(t.id)),
                }
                for t in tables
            ]
        })

    def post(self, request):
        society = _resolve_outlet(request)
        if not society:
            return Response({'detail': 'No authorized outlet access.'}, status=status.HTTP_403_FORBIDDEN)
        code = (request.data.get('code') or '').strip()
        if not code:
            return Response({'detail': 'Table code is required.'}, status=status.HTTP_400_BAD_REQUEST)
        table, _ = DiningTable.objects.get_or_create(
            society=society,
            code=code,
            defaults={'section': request.data.get('section') or 'Main Hall', 'capacity': int(request.data.get('capacity') or 4)},
        )
        return Response({'id': str(table.id), 'code': table.code, 'status': table.status}, status=status.HTTP_201_CREATED)


class POSOrderListCreateView(APIView):
    permission_classes = [IsHospitalityPOSEnabled, drf_permissions.IsAuthenticated]

    def get(self, request):
        society = _resolve_outlet(request)
        if not society:
            return Response({'detail': 'No authorized outlet access.'}, status=status.HTTP_403_FORBIDDEN)
        qs = POSOrder.objects.filter(society=society).select_related('table')
        st = request.query_params.get('status')
        if st:
            qs = qs.filter(status=st)
        q = (request.query_params.get('search') or '').strip()
        if q:
            from django.db.models import Q
            qs = qs.filter(
                Q(order_number__icontains=q)
                | Q(customer_name__icontains=q)
                | Q(customer_phone__icontains=q)
                | Q(external_order_id__icontains=q)
            )
        return Response({'results': [_serialize_order(o) for o in qs[:100]]})

    def post(self, request):
        society = _resolve_outlet(request)
        if not society:
            return Response({'detail': 'No authorized outlet access.'}, status=status.HTTP_403_FORBIDDEN)
        order_type = (request.data.get('order_type') or 'DINE_IN').upper()
        table = None
        if request.data.get('table_id'):
            table = get_object_or_404(DiningTable, pk=request.data['table_id'], society=society)
        with transaction.atomic():
            order = POSOrder.objects.create(
                society=society,
                order_number=_next_order_number(society),
                order_type=order_type,
                table=table,
                room_number=(request.data.get('room_number') or '')[:24],
                external_order_id=(request.data.get('external_order_id') or '')[:64],
                customer_name=(request.data.get('customer_name') or '')[:120],
                customer_phone=(request.data.get('customer_phone') or '')[:24],
                customer_gstin=(request.data.get('customer_gstin') or '').upper()[:20],
                created_by=request.user,
            )
            if table:
                table.status = 'OCCUPIED'
                table.save(update_fields=['status'])
            items = request.data.get('items') or []
            if items:
                _create_kot_with_items(order, items, request.user)
        _log_pos_audit(request, 'POS_ORDER_CREATED', 'POSOrder', order.id, details={'order_number': order.order_number, 'order_type': order_type})
        return Response(_serialize_order(order), status=status.HTTP_201_CREATED)


class POSOrderActionView(APIView):
    permission_classes = [IsHospitalityPOSEnabled, drf_permissions.IsAuthenticated]

    def get(self, request, pk):
        society = _resolve_outlet(request)
        if not society:
            return Response({'detail': 'No authorized outlet access.'}, status=status.HTTP_403_FORBIDDEN)
        order = get_object_or_404(POSOrder.objects.select_related('table'), pk=pk, society=society)
        return Response(_serialize_order(order))

    def post(self, request, pk):
        society = _resolve_outlet(request)
        if not society:
            return Response({'detail': 'No authorized outlet access.'}, status=status.HTTP_403_FORBIDDEN)
        order = get_object_or_404(POSOrder.objects.select_related('table'), pk=pk, society=society)
        action = (request.data.get('action') or '').lower()

        if action == 'add_items':
            if order.status in ('PAID', 'CANCELLED'):
                return Response({'detail': 'Cannot add items to a closed order.'}, status=status.HTTP_400_BAD_REQUEST)
            kot = _create_kot_with_items(order, request.data.get('items') or [], request.user)
            if not kot:
                return Response({'detail': 'At least one item is required.'}, status=status.HTTP_400_BAD_REQUEST)
            return Response(_serialize_order(order))

        if action == 'void_item':
            reason = (request.data.get('reason') or '').strip()
            if not reason:
                return Response({'detail': 'Void reason is required.'}, status=status.HTTP_400_BAD_REQUEST)
            item = get_object_or_404(POSOrderItem, pk=request.data.get('item_id'), order=order)
            item.is_voided = True
            item.void_reason = reason[:255]
            item.save(update_fields=['is_voided', 'void_reason'])
            _recalculate_order_totals(order)
            _log_pos_audit(request, 'POS_ITEM_VOIDED', 'POSOrderItem', item.id, details={'item_name': item.item_name}, reason=reason)
            return Response(_serialize_order(order))

        if action == 'apply_discount':
            reason = (request.data.get('reason') or '').strip()
            if not reason:
                return Response({'detail': 'Discount reason is required.'}, status=status.HTTP_400_BAD_REQUEST)
            amount = _q2(Decimal(str(request.data.get('amount') or '0.00')))
            if amount < Decimal('0.00'):
                return Response({'detail': 'Discount cannot be negative.'}, status=status.HTTP_400_BAD_REQUEST)
            order.discount_amount = amount
            order.discount_reason = reason[:255]
            order.save(update_fields=['discount_amount', 'discount_reason'])
            _recalculate_order_totals(order)
            _log_pos_audit(request, 'POS_DISCOUNT_APPLIED', 'POSOrder', order.id, details={'discount_amount': str(order.discount_amount)}, reason=reason)
            return Response(_serialize_order(order))

        if action == 'bill':
            order.status = 'BILLED'
            order.billed_at = timezone.now()
            order.save(update_fields=['status', 'billed_at'])
            if order.table:
                order.table.status = 'BILLED'
                order.table.save(update_fields=['status'])
            return Response(_serialize_order(order))

        if action == 'update_customer':
            order.customer_name = (request.data.get('customer_name') or '')[:120]
            order.customer_phone = (request.data.get('customer_phone') or '')[:24]
            order.customer_gstin = (request.data.get('customer_gstin') or '').upper()[:20]
            order.save(update_fields=['customer_name', 'customer_phone', 'customer_gstin'])
            return Response(_serialize_order(order))

        if action == 'transfer_table':
            if order.status in ('PAID', 'CANCELLED'):
                return Response({'detail': 'Cannot transfer a closed order.'}, status=status.HTTP_400_BAD_REQUEST)
            target = get_object_or_404(DiningTable, pk=request.data.get('target_table_id'), society=society)
            if order.table_id and str(order.table_id) != str(target.id):
                order.table.status = 'VACANT'
                order.table.save(update_fields=['status'])
            order.table = target
            order.save(update_fields=['table'])
            target.status = 'BILLED' if order.status == 'BILLED' else 'OCCUPIED'
            target.save(update_fields=['status'])
            _log_pos_audit(request, 'POS_TABLE_TRANSFERRED', 'POSOrder', order.id, details={'table_code': target.code})
            return Response(_serialize_order(order))

        if action == 'merge_table':
            if order.status in ('PAID', 'CANCELLED'):
                return Response({'detail': 'Cannot merge into a closed order.'}, status=status.HTTP_400_BAD_REQUEST)
            src_order = None
            if request.data.get('source_order_id'):
                src_order = POSOrder.objects.filter(pk=request.data.get('source_order_id'), society=society).first()
            elif request.data.get('source_table_id'):
                src_order = POSOrder.objects.filter(
                    society=society, table_id=request.data.get('source_table_id'), status__in=('OPEN', 'BILLED')
                ).first()
            if not src_order or src_order.id == order.id:
                return Response({'detail': 'Valid source table or order is required to merge.'}, status=status.HTTP_400_BAD_REQUEST)
            with transaction.atomic():
                src_order.items.filter(is_voided=False).update(order=order)
                src_order.kots.update(order=order)
                src_table = src_order.table
                src_order.status = 'CANCELLED'
                src_order.save(update_fields=['status'])
                if src_table and (not order.table_id or src_table.id != order.table_id):
                    src_table.status = 'VACANT'
                    src_table.save(update_fields=['status'])
                _recalculate_order_totals(order)
            _log_pos_audit(request, 'POS_TABLE_MERGED', 'POSOrder', order.id, details={'merged_from': src_order.order_number})
            return Response(_serialize_order(order))

        if action == 'settle':
            valid_modes = ('CASH', 'UPI', 'CARD', 'RAZORPAY', 'ROOM_FOLIO', 'AGGREGATOR')
            splits = request.data.get('payment_splits')
            if isinstance(splits, list) and splits:
                normalized_splits = []
                split_sum = Decimal('0.00')
                for sp in splits:
                    sp_mode = str((sp or {}).get('mode') or '').upper()
                    if sp_mode not in valid_modes:
                        return Response({'detail': 'Invalid split payment mode.'}, status=status.HTTP_400_BAD_REQUEST)
                    sp_amt = _q2(Decimal(str((sp or {}).get('amount') or '0.00')))
                    if sp_amt <= Decimal('0.00'):
                        continue
                    split_sum += sp_amt
                    normalized_splits.append({'mode': sp_mode, 'amount': str(sp_amt)})
                if split_sum != _q2(order.total_amount):
                    return Response(
                        {'detail': f'Split payment total (₹{split_sum}) must equal order total (₹{order.total_amount}).'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                mode = normalized_splits[0]['mode'] if len(normalized_splits) == 1 else 'SPLIT'
                order.payment_splits = normalized_splits
            else:
                mode = (request.data.get('payment_mode') or 'CASH').upper()
                if mode not in valid_modes:
                    return Response({'detail': 'Invalid payment_mode.'}, status=status.HTTP_400_BAD_REQUEST)
                order.payment_splits = [{'mode': mode, 'amount': str(_q2(order.total_amount))}]

            order.status = 'PAID'
            order.payment_mode = mode
            order.payment_reference = (request.data.get('payment_reference') or '')[:128]
            order.paid_at = timezone.now()
            order.save(update_fields=['status', 'payment_mode', 'payment_splits', 'payment_reference', 'paid_at'])
            if order.table:
                order.table.status = 'VACANT'
                order.table.save(update_fields=['status'])
            _log_pos_audit(request, 'POS_ORDER_PAID', 'POSOrder', order.id, details={'total_amount': str(order.total_amount), 'payment_mode': mode, 'payment_splits': order.payment_splits})
            return Response(_serialize_order(order))

        if action == 'cancel':
            reason = (request.data.get('reason') or '').strip()
            if not reason:
                return Response({'detail': 'Cancel reason is required.'}, status=status.HTTP_400_BAD_REQUEST)
            order.status = 'CANCELLED'
            order.save(update_fields=['status'])
            order.kots.update(status='VOIDED', void_reason=reason[:255])
            if order.table:
                order.table.status = 'VACANT'
                order.table.save(update_fields=['status'])
            _log_pos_audit(request, 'POS_ORDER_CANCELLED', 'POSOrder', order.id, reason=reason)
            return Response(_serialize_order(order))

        return Response({'detail': 'Unsupported action.'}, status=status.HTTP_400_BAD_REQUEST)


class POSKDSView(APIView):
    permission_classes = [IsHospitalityPOSEnabled, drf_permissions.IsAuthenticated]

    def get(self, request):
        society = _resolve_outlet(request, allow_kitchen=True)
        if not society:
            return Response({'detail': 'No authorized outlet access.'}, status=status.HTTP_403_FORBIDDEN)
        kots = POSKOT.objects.filter(
            society=society, status__in=('NEW', 'PREPARING', 'READY')
        ).select_related('order', 'order__table').prefetch_related('items')
        return Response({
            'results': [
                {
                    'id': str(k.id),
                    'kot_number': k.kot_number,
                    'status': k.status,
                    'order_number': k.order.order_number,
                    'order_type': k.order.order_type,
                    'table_code': k.order.table.code if k.order.table_id else None,
                    'external_order_id': k.order.external_order_id,
                    'created_at': k.created_at.isoformat(),
                    'items': [
                        {'name': i.item_name, 'quantity': i.quantity, 'notes': i.notes, 'is_voided': i.is_voided}
                        for i in k.items.all()
                    ],
                }
                for k in kots
            ]
        })

    def post(self, request):
        society = _resolve_outlet(request, allow_kitchen=True)
        if not society:
            return Response({'detail': 'No authorized outlet access.'}, status=status.HTTP_403_FORBIDDEN)
        kot = get_object_or_404(POSKOT, pk=request.data.get('kot_id'), society=society)
        new_status = (request.data.get('status') or '').upper()
        if new_status not in ('NEW', 'PREPARING', 'READY', 'SERVED', 'VOIDED'):
            return Response({'detail': 'Invalid KOT status.'}, status=status.HTTP_400_BAD_REQUEST)
        kot.status = new_status
        kot.save(update_fields=['status', 'updated_at'])
        _broadcast_kds(society.id, 'KOT_STATUS_CHANGED', {'kot_id': str(kot.id), 'status': new_status})
        return Response({'id': str(kot.id), 'status': kot.status})


class POSZReportView(APIView):
    permission_classes = [IsHospitalityPOSEnabled, drf_permissions.IsAuthenticated]

    def get(self, request):
        society = _resolve_outlet(request)
        if not society:
            return Response({'detail': 'No authorized outlet access.'}, status=status.HTTP_403_FORBIDDEN)
        target_date = timezone.localdate()
        paid_orders = POSOrder.objects.filter(society=society, status='PAID', paid_at__date=target_date)
        agg = paid_orders.aggregate(
            gross_subtotal=Sum('subtotal'),
            discount_total=Sum('discount_amount'),
            cgst_total=Sum('cgst_amount'),
            sgst_total=Sum('sgst_amount'),
            net_total=Sum('total_amount'),
        )
        by_payment_dec = {}
        for o in paid_orders:
            splits = o.payment_splits or []
            if splits:
                for sp in splits:
                    m = sp.get('mode') or 'CASH'
                    by_payment_dec[m] = by_payment_dec.get(m, Decimal('0.00')) + _q2(Decimal(str(sp.get('amount') or '0.00')))
            else:
                m = o.payment_mode or 'CASH'
                by_payment_dec[m] = by_payment_dec.get(m, Decimal('0.00')) + _q2(o.total_amount)
        by_payment = {k: str(v) for k, v in by_payment_dec.items()}
        by_channel = {
            row['order_type']: str(row['total'] or Decimal('0.00'))
            for row in paid_orders.values('order_type').annotate(total=Sum('total_amount'))
        }
        voided_count = POSOrderItem.objects.filter(order__society=society, order__created_at__date=target_date, is_voided=True).count()
        return Response({
            'date': target_date.isoformat(),
            'paid_orders_count': paid_orders.count(),
            'gross_subtotal': str(agg['gross_subtotal'] or Decimal('0.00')),
            'discount_total': str(agg['discount_total'] or Decimal('0.00')),
            'cgst_total': str(agg['cgst_total'] or Decimal('0.00')),
            'sgst_total': str(agg['sgst_total'] or Decimal('0.00')),
            'net_total': str(agg['net_total'] or Decimal('0.00')),
            'by_payment_mode': by_payment,
            'by_order_type': by_channel,
            'voided_items_count': voided_count,
        })


def _mask_secret(val):
    if not val:
        return ''
    if len(val) <= 4:
        return '****'
    return f'****{val[-4:]}'


def _resolve_menu_item_for_webhook(society, provider_key, entry):
    if entry.get('menu_item_id'):
        return MenuItem.objects.filter(pk=entry['menu_item_id'], society=society, is_active=True).first()
    code = str(entry.get('external_item_id') or entry.get('sku') or '').strip()
    if code:
        for candidate in MenuItem.objects.filter(society=society, is_active=True):
            codes = candidate.external_codes or {}
            if codes.get(provider_key) == code or codes.get('SKU') == code:
                return candidate
    name = str(entry.get('name') or '').strip()
    if name:
        return MenuItem.objects.filter(society=society, is_active=True, name__iexact=name).first()
    return None


def _dispatch_aggregator_callback(integration, event_type, payload):
    if not integration or not integration.callback_url or not integration.is_active:
        return True, ''
    body = json.dumps({'event': event_type, 'store_id': integration.store_id, **payload}).encode('utf-8')
    headers = {'Content-Type': 'application/json'}
    if integration.api_key:
        headers['Authorization'] = f'Bearer {integration.api_key}'
    if integration.webhook_secret:
        headers['X-Aggregator-Signature'] = hmac.new(
            integration.webhook_secret.encode('utf-8'), body, hashlib.sha256
        ).hexdigest()
    req = urllib.request.Request(integration.callback_url, data=body, headers=headers, method='POST')
    try:
        with urllib.request.urlopen(req, timeout=3) as resp:
            if 200 <= resp.status < 300:
                return True, ''
            return False, f'HTTP {resp.status}'
    except Exception as exc:
        return False, str(exc)[:200]


class POSAggregatorWebhookView(APIView):
    """Idempotent, HMAC-verified webhook endpoint for Swiggy / Zomato / UrbanPiper."""
    permission_classes = [IsHospitalityPOSEnabled, drf_permissions.AllowAny]

    def post(self, request, provider):
        provider_key = provider.upper()
        if provider_key not in ('SWIGGY', 'ZOMATO', 'URBANPIPER'):
            return Response({'detail': 'Unsupported aggregator provider.'}, status=status.HTTP_400_BAD_REQUEST)

        # Read raw bytes before DRF parses request.data so HMAC verification never hits RawPostDataException
        raw_body = request.body

        society = None
        integration = None
        if request.data.get('society_id'):
            society = get_object_or_404(Society, pk=request.data.get('society_id'))
            integration = AggregatorIntegration.objects.filter(
                society=society, provider__in=(provider_key, 'URBANPIPER'), is_active=True
            ).order_by('provider').first()
        elif request.data.get('store_id'):
            store_id = str(request.data.get('store_id')).strip()
            integration = AggregatorIntegration.objects.filter(
                provider__in=(provider_key, 'URBANPIPER'), store_id=store_id, is_active=True
            ).select_related('society').first()
            if integration:
                society = integration.society

        if not society:
            return Response({'detail': 'Valid society_id or configured store_id is required.'}, status=status.HTTP_404_NOT_FOUND)

        secret = (
            (integration.webhook_secret if integration else '')
            or (getattr(settings, 'POS_AGGREGATOR_WEBHOOK_SECRET', '') or '')
        ).strip()
        if secret:
            sig = request.META.get('HTTP_X_AGGREGATOR_SIGNATURE', '')
            expected = hmac.new(secret.encode('utf-8'), raw_body, hashlib.sha256).hexdigest()
            if not sig or not hmac.compare_digest(expected, sig):
                return Response({'detail': 'Invalid webhook signature.'}, status=status.HTTP_403_FORBIDDEN)

        order_type = provider_key
        if provider_key == 'URBANPIPER':
            ch = str(request.data.get('channel') or 'SWIGGY').upper()
            order_type = ch if ch in ('SWIGGY', 'ZOMATO') else 'SWIGGY'

        ext_id = str(request.data.get('external_order_id') or '').strip()
        if not ext_id:
            return Response({'detail': 'external_order_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

        existing = POSOrder.objects.filter(society=society, order_type=order_type, external_order_id=ext_id).first()
        event_type = str(request.data.get('event_type') or '').upper()
        if event_type == 'ORDER_CANCELLED' or str(request.data.get('status') or '').upper() == 'CANCELLED':
            if not existing:
                return Response({'detail': 'Order not found for cancellation.'}, status=status.HTTP_404_NOT_FOUND)
            existing.status = 'CANCELLED'
            existing.aggregator_status = 'CANCELLED'
            existing.save(update_fields=['status', 'aggregator_status'])
            existing.kots.exclude(status='SERVED').update(status='VOIDED', void_reason='Aggregator cancelled')
            _broadcast_kds(society.id, 'ORDER_CANCELLED', {'order_id': str(existing.id)})
            return Response(_serialize_order(existing), status=status.HTTP_200_OK)

        if existing:
            return Response(_serialize_order(existing), status=status.HTTP_200_OK)

        resolved_items = []
        for entry in (request.data.get('items') or []):
            mi = _resolve_menu_item_for_webhook(society, order_type, entry)
            if not mi:
                return Response(
                    {'detail': f"Unmapped menu item in {order_type} payload: {entry.get('name') or entry.get('sku') or entry.get('external_item_id') or 'unknown'}"},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            resolved_items.append({
                'menu_item_id': str(mi.id),
                'quantity': entry.get('quantity', 1),
                'variant_name': entry.get('variant_name', ''),
                'addons': entry.get('addons') or [],
                'notes': entry.get('notes', ''),
            })

        with transaction.atomic():
            order = POSOrder.objects.create(
                society=society,
                order_number=_next_order_number(society),
                order_type=order_type,
                external_order_id=ext_id,
                aggregator_status='ACCEPTED' if (not integration or integration.auto_accept) else 'PENDING',
                customer_name=str(request.data.get('customer_name') or '')[:120],
                customer_phone=str(request.data.get('customer_phone') or '')[:24],
                payment_mode='AGGREGATOR' if request.data.get('prepaid', True) else '',
            )
            _create_kot_with_items(order, resolved_items, actor=None)
            if integration:
                integration.last_sync_at = timezone.now()
                integration.last_error = ''
                integration.save(update_fields=['last_sync_at', 'last_error'])
        return Response(_serialize_order(order), status=status.HTTP_201_CREATED)


class POSAggregatorSyncView(APIView):
    """Manage Swiggy / Zomato / UrbanPiper partner configs, stock sync, and order statuses."""
    permission_classes = [IsHospitalityPOSEnabled, drf_permissions.IsAuthenticated]

    def get(self, request):
        society = _resolve_outlet(request)
        if not society:
            return Response({'detail': 'No authorized outlet access.'}, status=status.HTTP_403_FORBIDDEN)
        rows = {
            r.provider: r
            for r in AggregatorIntegration.objects.filter(society=society)
        }
        integrations = []
        for prov in ('SWIGGY', 'ZOMATO', 'URBANPIPER'):
            obj = rows.get(prov)
            integrations.append({
                'provider': prov,
                'store_id': obj.store_id if obj else '',
                'webhook_secret_masked': _mask_secret(obj.webhook_secret) if obj else '',
                'api_key_masked': _mask_secret(obj.api_key) if obj else '',
                'callback_url': obj.callback_url if obj else '',
                'auto_accept': obj.auto_accept if obj else True,
                'is_active': obj.is_active if obj else False,
                'last_sync_at': obj.last_sync_at.isoformat() if (obj and obj.last_sync_at) else None,
                'last_error': obj.last_error if obj else '',
                'webhook_url': request.build_absolute_uri(f'/api/pos/webhooks/aggregator/{prov.lower()}/'),
            })
        online_orders = POSOrder.objects.filter(
            society=society, order_type__in=('SWIGGY', 'ZOMATO')
        ).select_related('table').prefetch_related('items__kot').order_by('-created_at')[:30]
        return Response({
            'integrations': integrations,
            'online_orders': [_serialize_order(o) for o in online_orders],
        })

    def post(self, request):
        society = _resolve_outlet(request)
        if not society:
            return Response({'detail': 'No authorized outlet access.'}, status=status.HTTP_403_FORBIDDEN)
        action = (request.data.get('action') or '').lower()

        if action == 'save_config':
            provider = str(request.data.get('provider') or '').upper()
            if provider not in ('SWIGGY', 'ZOMATO', 'URBANPIPER'):
                return Response({'detail': 'Invalid provider.'}, status=status.HTTP_400_BAD_REQUEST)
            obj, _ = AggregatorIntegration.objects.get_or_create(society=society, provider=provider)
            if 'store_id' in request.data:
                obj.store_id = str(request.data.get('store_id') or '').strip()[:100]
            if 'callback_url' in request.data:
                obj.callback_url = str(request.data.get('callback_url') or '').strip()[:500]
            if 'auto_accept' in request.data:
                obj.auto_accept = bool(request.data.get('auto_accept'))
            if 'is_active' in request.data:
                obj.is_active = bool(request.data.get('is_active'))
            secret = str(request.data.get('webhook_secret') or '').strip()
            if secret and not secret.startswith('****'):
                obj.webhook_secret = secret[:255]
            api_key = str(request.data.get('api_key') or '').strip()
            if api_key and not api_key.startswith('****'):
                obj.api_key = api_key[:255]
            obj.save()
            _log_pos_audit(request, 'POS_AGGREGATOR_CONFIG', 'AggregatorIntegration', obj.id, {'provider': provider, 'store_id': obj.store_id})
            return Response({'provider': provider, 'store_id': obj.store_id, 'is_active': obj.is_active})

        if action == 'sync_menu_stock':
            provider = str(request.data.get('provider') or '').upper()
            qs = AggregatorIntegration.objects.filter(society=society, is_active=True)
            if provider in ('SWIGGY', 'ZOMATO', 'URBANPIPER'):
                qs = qs.filter(provider=provider)
            items = MenuItem.objects.filter(society=society, is_active=True)
            snapshot = [
                {
                    'id': str(i.id),
                    'name': i.name,
                    'price': str(i.price),
                    'in_stock': i.in_stock,
                    'external_codes': i.external_codes or {},
                }
                for i in items
            ]
            now = timezone.now()
            synced = []
            for integration in qs:
                ok, err = _dispatch_aggregator_callback(integration, 'MENU_STOCK_SYNC', {'items': snapshot})
                integration.last_sync_at = now
                integration.last_error = '' if ok else err
                integration.save(update_fields=['last_sync_at', 'last_error'])
                synced.append({'provider': integration.provider, 'ok': ok, 'error': err})
            _log_pos_audit(request, 'POS_AGGREGATOR_STOCK_SYNC', 'Society', society.id, {'items_count': len(snapshot), 'synced': synced})
            return Response({'items_synced': len(snapshot), 'results': synced})

        if action == 'update_order_status':
            order = get_object_or_404(POSOrder, pk=request.data.get('order_id'), society=society)
            if order.order_type not in ('SWIGGY', 'ZOMATO'):
                return Response({'detail': 'Not an aggregator order.'}, status=status.HTTP_400_BAD_REQUEST)
            new_status = str(request.data.get('aggregator_status') or '').upper()
            if new_status not in ('PENDING', 'ACCEPTED', 'PREPARING', 'READY', 'DISPATCHED', 'CANCELLED'):
                return Response({'detail': 'Invalid aggregator_status.'}, status=status.HTTP_400_BAD_REQUEST)
            order.aggregator_status = new_status
            if new_status == 'CANCELLED':
                order.status = 'CANCELLED'
            order.save(update_fields=['aggregator_status', 'status'])
            integration = AggregatorIntegration.objects.filter(
                society=society, provider__in=(order.order_type, 'URBANPIPER'), is_active=True
            ).first()
            if integration:
                _dispatch_aggregator_callback(
                    integration,
                    'ORDER_STATUS_UPDATE',
                    {'external_order_id': order.external_order_id, 'status': new_status},
                )
            _log_pos_audit(request, 'POS_AGGREGATOR_STATUS', 'POSOrder', order.id, {'aggregator_status': new_status})
            return Response(_serialize_order(order))

        if action == 'simulate_test_order':
            provider = str(request.data.get('provider') or 'SWIGGY').upper()
            if provider not in ('SWIGGY', 'ZOMATO'):
                provider = 'SWIGGY'
            first_item = MenuItem.objects.filter(society=society, is_active=True, in_stock=True).first()
            if not first_item:
                return Response({'detail': 'Add at least one in-stock menu item first.'}, status=status.HTTP_400_BAD_REQUEST)
            ext_id = f'{provider[:3]}-{timezone.now().strftime("%H%M%S")}'
            with transaction.atomic():
                order = POSOrder.objects.create(
                    society=society,
                    order_number=_next_order_number(society),
                    order_type=provider,
                    external_order_id=ext_id,
                    aggregator_status='ACCEPTED',
                    customer_name=f'Test {provider.title()} Guest',
                    payment_mode='AGGREGATOR',
                )
                _create_kot_with_items(order, [{'menu_item_id': str(first_item.id), 'quantity': 1}], actor=request.user)
            return Response(_serialize_order(order), status=status.HTTP_201_CREATED)

        return Response({'detail': 'Unsupported aggregator action.'}, status=status.HTTP_400_BAD_REQUEST)

