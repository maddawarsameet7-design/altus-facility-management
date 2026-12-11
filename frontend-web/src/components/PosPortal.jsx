import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import api, { resolveApiBaseUrl } from '../utils/api';
import './PosPortal.css';

const OFFLINE_DRAFT_KEY = 'altsan_pos_offline_drafts';

function parseOptionPairs(raw) {
  return String(raw || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [name, price] = part.split(':').map((s) => (s || '').trim());
      return { name, price: price || '0.00' };
    })
    .filter((o) => o.name);
}

function formatOptionPairs(list) {
  return (list || []).map((o) => `${o.name}:${o.price}`).join(', ');
}

function getElapsedMinutes(isoDate) {
  if (!isoDate) return null;
  const diff = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 60000));
  return Number.isFinite(diff) ? diff : null;
}

function DietDot({ type }) {
  const norm = String(type || 'VEG').toLowerCase();
  return <span className={`pos-diet-dot ${norm}`} title={type || 'VEG'} aria-label={type || 'VEG'} />;
}

export default function PosPortal({ currentSociety, initialTab = 'billing' }) {
  const [tab, setTab] = useState(initialTab);
  const [menu, setMenu] = useState({ categories: [], items: [], society_name: '' });
  const [tables, setTables] = useState([]);
  const [orders, setOrders] = useState([]);
  const [kdsTickets, setKdsTickets] = useState([]);
  const [zReport, setZReport] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Active order builder
  const [orderType, setOrderType] = useState('DINE_IN');
  const [selectedTableId, setSelectedTableId] = useState('');
  const [showFloorMap, setShowFloorMap] = useState(true);
  const [roomNumber, setRoomNumber] = useState('');
  const [externalOrderId, setExternalOrderId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [showCustomerFields, setShowCustomerFields] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [dietFilter, setDietFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [activeOrder, setActiveOrder] = useState(null);
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [splitEnabled, setSplitEnabled] = useState(false);
  const [splitCash, setSplitCash] = useState('');
  const [splitUpi, setSplitUpi] = useState('');
  const [transferTableId, setTransferTableId] = useState('');
  const [mergeTableId, setMergeTableId] = useState('');
  const [showMoreActions, setShowMoreActions] = useState(false);
  const searchInputRef = useRef(null);
  const [printMode, setPrintMode] = useState('BILL');

  // Variant / Add-on picker modal
  const [pickerItem, setPickerItem] = useState(null);
  const [pickerVariant, setPickerVariant] = useState('');
  const [pickerAddons, setPickerAddons] = useState([]);

  // History search
  const [historySearch, setHistorySearch] = useState('');

  // Menu & table creation / edit
  const [newCatName, setNewCatName] = useState('');
  const [editingItemId, setEditingItemId] = useState('');
  const [newItem, setNewItem] = useState({
    name: '', short_code: '', price: '', gst_rate: '5.00', dietary_type: 'VEG', category_id: '', variantsText: '', addonsText: '',
  });
  const [newTable, setNewTable] = useState({ section: 'Main Hall', code: '', capacity: 4 });
  const [discountAmount, setDiscountAmount] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [orderActionReason, setOrderActionReason] = useState('');
  const [integrations, setIntegrations] = useState([]);
  const [onlineOrders, setOnlineOrders] = useState([]);
  const [aggDrafts, setAggDrafts] = useState({});

  const societyId = currentSociety?.id || '';

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const qs = societyId ? `?society_id=${societyId}` : '';
      const ordQs = historySearch
        ? `${qs ? `${qs}&` : '?'}search=${encodeURIComponent(historySearch)}`
        : qs;
      const [mRes, tRes, oRes, kRes, zRes, aRes] = await Promise.all([
        api.get(`pos/menu/${qs}`),
        api.get(`pos/tables/${qs}`),
        api.get(`pos/orders/${ordQs}`),
        api.get(`pos/kds/${qs}`),
        api.get(`pos/reports/z/${qs}`),
        api.get(`pos/aggregators/${qs}`).catch(() => ({ data: { integrations: [], online_orders: [] } })),
      ]);
      setMenu(mRes.data);
      setTables(tRes.data.results || []);
      setOrders(oRes.data.results || []);
      setKdsTickets(kRes.data.results || []);
      setZReport(zRes.data);
      const nextInt = aRes.data?.integrations || [];
      setIntegrations(nextInt);
      setOnlineOrders(aRes.data?.online_orders || []);
      setAggDrafts((prev) => {
        const copy = { ...prev };
        nextInt.forEach((row) => {
          if (!copy[row.provider]) {
            copy[row.provider] = {
              store_id: row.store_id || '',
              webhook_secret: '',
              callback_url: row.callback_url || '',
              auto_accept: row.auto_accept !== false,
              is_active: Boolean(row.is_active),
            };
          }
        });
        return copy;
      });
    } catch (err) {
      if (err.response?.status === 404) {
        setError('Restaurant & Hotel POS is disabled (HOSPITALITY_POS_ENABLED=False).');
      } else {
        setError(err.response?.data?.detail || 'Failed to load POS data.');
      }
    }
  }, [societyId, historySearch]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!menu.society_name && !societyId) return undefined;
    const poll = setInterval(() => {
      const qs = societyId ? `?society_id=${societyId}` : '';
      api.get(`pos/kds/${qs}`).then((r) => setKdsTickets(r.data.results || [])).catch(() => {});
    }, 8000);

    let ws = null;
    try {
      const apiBase = resolveApiBaseUrl();
      const wsBase = apiBase.replace(/^http/, 'ws').replace(/\/api\/?$/, '');
      const token = localStorage.getItem('altsan_token') || '';
      const sid = societyId || '';
      if (sid && token) {
        ws = new WebSocket(`${wsBase}/ws/pos/kds/${sid}/?token=${encodeURIComponent(token)}`);
        ws.onmessage = () => {
          api.get(`pos/kds/?society_id=${sid}`).then((r) => setKdsTickets(r.data.results || [])).catch(() => {});
        };
      }
    } catch {
      // Fallback polling already active
    }
    return () => {
      clearInterval(poll);
      if (ws) ws.close();
    };
  }, [societyId, menu.society_name]);

  useEffect(() => {
    try {
      localStorage.setItem(OFFLINE_DRAFT_KEY, JSON.stringify({ orderType, selectedTableId, cart }));
    } catch {
      // Ignore storage errors
    }
  }, [orderType, selectedTableId, cart]);

  useEffect(() => {
    if (tab !== 'billing') return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (pickerItem) setPickerItem(null);
        else if (document.activeElement === searchInputRef.current) searchInputRef.current.blur();
        return;
      }
      if (e.key === 'F2') {
        e.preventDefault();
        if (cart.length > 0) fireKOT(false);
        return;
      }
      if (e.key === 'F4') {
        e.preventDefault();
        if (activeOrder && activeOrder.status !== 'PAID' && activeOrder.status !== 'CANCELLED') {
          settleActiveOrder(true);
        }
        return;
      }
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      if (e.key === '/' && tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  function handleSearchKeyDown(e) {
    if (e.key !== 'Enter') return;
    const q = search.trim().toLowerCase();
    if (!q) return;
    const exact = (menu.items || []).find((i) => i.in_stock && (i.short_code || '').toLowerCase() === q);
    const target = exact || (filteredItems.length === 1 && filteredItems[0].in_stock ? filteredItems[0] : null);
    if (target) {
      e.preventDefault();
      handleMenuClick(target);
      setSearch('');
    }
  }

  const categoryCounts = useMemo(() => {
    const map = {};
    (menu.items || []).forEach((it) => {
      map[it.category_id] = (map[it.category_id] || 0) + 1;
    });
    return map;
  }, [menu.items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (menu.items || []).filter((item) => {
      if (selectedCategory && item.category_id !== selectedCategory) return false;
      if (dietFilter !== 'ALL' && (item.dietary_type || 'VEG') !== dietFilter) return false;
      if (q) {
        const nameMatch = item.name.toLowerCase().includes(q);
        const codeMatch = (item.short_code || '').toLowerCase().includes(q);
        if (!nameMatch && !codeMatch) return false;
      }
      return true;
    });
  }, [menu.items, selectedCategory, dietFilter, search]);

  const tablesBySection = useMemo(() => {
    const groups = {};
    tables.forEach((t) => {
      const sec = t.section || 'Main Hall';
      if (!groups[sec]) groups[sec] = [];
      groups[sec].push(t);
    });
    return groups;
  }, [tables]);

  const orderById = useMemo(() => {
    const map = {};
    orders.forEach((o) => { map[o.id] = o; });
    return map;
  }, [orders]);

  const selectedTable = useMemo(
    () => tables.find((t) => t.id === selectedTableId) || null,
    [tables, selectedTableId],
  );

  const cartEstimate = useMemo(() => {
    return cart.reduce((sum, c) => sum + Number(c.price || 0) * c.quantity, 0);
  }, [cart]);

  function computeEffectivePrice(item, variantName, addons) {
    let base = Number(item.price || 0);
    if (variantName && (item.variants || []).length > 0) {
      const v = item.variants.find((x) => x.name === variantName);
      if (v) base = Number(v.price || base);
    }
    const addonSum = (addons || []).reduce((acc, name) => {
      const a = (item.addons || []).find((x) => x.name === name);
      return acc + (a ? Number(a.price || 0) : 0);
    }, 0);
    return base + addonSum;
  }

  function pushCartEntry(item, variantName = '', addons = []) {
    const key = `${item.id}::${variantName}::${addons.slice().sort().join(',')}`;
    const unitPrice = computeEffectivePrice(item, variantName, addons);
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.key === key);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          key,
          menu_item_id: item.id,
          name: variantName ? `${item.name} (${variantName})` : item.name,
          variant_name: variantName,
          addons,
          price: unitPrice.toFixed(2),
          quantity: 1,
        },
      ];
    });
  }

  function handleMenuClick(item) {
    if (!item.in_stock) return;
    if ((item.variants || []).length > 0 || (item.addons || []).length > 0) {
      setPickerItem(item);
      setPickerVariant((item.variants || [])[0]?.name || '');
      setPickerAddons([]);
      return;
    }
    pushCartEntry(item);
  }

  async function fireKOT(andPrint = false) {
    if (cart.length === 0) return;
    setError('');
    setNotice('');
    try {
      const itemsPayload = cart.map((c) => ({
        menu_item_id: c.menu_item_id,
        quantity: c.quantity,
        variant_name: c.variant_name || '',
        addons: c.addons || [],
      }));
      let updatedOrder = null;
      if (activeOrder && activeOrder.status === 'OPEN') {
        const { data } = await api.post(`pos/orders/${activeOrder.id}/`, {
          society_id: societyId || undefined,
          action: 'add_items',
          items: itemsPayload,
        });
        updatedOrder = data;
      } else {
        const { data } = await api.post('pos/orders/', {
          society_id: societyId || undefined,
          order_type: orderType,
          table_id: orderType === 'DINE_IN' ? selectedTableId || null : null,
          room_number: orderType === 'ROOM_SERVICE' ? roomNumber : '',
          external_order_id: (orderType === 'SWIGGY' || orderType === 'ZOMATO') ? externalOrderId : '',
          customer_name: customerName,
          customer_phone: customerPhone,
          customer_gstin: customerGstin,
          items: itemsPayload,
        });
        updatedOrder = data;
      }
      setActiveOrder(updatedOrder);
      setCart([]);
      setNotice('KOT fired to Kitchen Display.');
      await loadAll();
      if (andPrint && updatedOrder) {
        triggerThermalPrint('KOT', updatedOrder);
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to fire KOT (draft saved offline).');
    }
  }

  async function settleActiveOrder(andPrint = false) {
    if (!activeOrder) return;
    setError('');
    try {
      await api.post(`pos/orders/${activeOrder.id}/`, { society_id: societyId || undefined, action: 'bill' });
      const payload = { society_id: societyId || undefined, action: 'settle' };
      if (splitEnabled) {
        payload.payment_splits = [
          { mode: 'CASH', amount: splitCash || '0.00' },
          { mode: 'UPI', amount: splitUpi || '0.00' },
        ];
      } else {
        payload.payment_mode = paymentMode;
      }
      const { data } = await api.post(`pos/orders/${activeOrder.id}/`, payload);
      setActiveOrder(data);
      setSplitEnabled(false);
      setSplitCash('');
      setSplitUpi('');
      setNotice(`Order ${data.order_number} settled (${data.payment_mode}).`);
      await loadAll();
      if (andPrint) {
        triggerThermalPrint('BILL', data);
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Settlement failed.');
    }
  }

  async function transferTable() {
    if (!activeOrder || !transferTableId) return;
    setError('');
    try {
      const { data } = await api.post(`pos/orders/${activeOrder.id}/`, {
        society_id: societyId || undefined,
        action: 'transfer_table',
        target_table_id: transferTableId,
      });
      setActiveOrder(data);
      setSelectedTableId(transferTableId);
      setTransferTableId('');
      setNotice(`Transferred to ${data.table_code}.`);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || 'Table transfer failed.');
    }
  }

  async function mergeTable() {
    if (!activeOrder || !mergeTableId) return;
    setError('');
    try {
      const { data } = await api.post(`pos/orders/${activeOrder.id}/`, {
        society_id: societyId || undefined,
        action: 'merge_table',
        source_table_id: mergeTableId,
      });
      setActiveOrder(data);
      setMergeTableId('');
      setNotice(`Tables merged into ${data.order_number}.`);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || 'Table merge failed.');
    }
  }

  function downloadCsv(filename, rows) {
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function exportZReportCsv() {
    if (!zReport) return;
    const rows = [
      ['Metric', 'Value'],
      ['Date', zReport.date],
      ['Paid Orders', zReport.paid_orders_count],
      ['Gross Subtotal (INR)', zReport.gross_subtotal],
      ['Discounts (INR)', zReport.discount_total],
      ['CGST (INR)', zReport.cgst_total],
      ['SGST (INR)', zReport.sgst_total],
      ['Net Collected (INR)', zReport.net_total],
      ['Voided Items', zReport.voided_items_count],
      ...Object.entries(zReport.by_payment_mode || {}).map(([k, v]) => [`Payment: ${k}`, v]),
      ...Object.entries(zReport.by_order_type || {}).map(([k, v]) => [`Channel: ${k}`, v]),
    ];
    downloadCsv(`z-report-${zReport.date}.csv`, rows);
  }

  function exportOrdersGstCsv() {
    const rows = [
      ['Order #', 'Channel', 'Table', 'Customer', 'Phone', 'GSTIN', 'Status', 'Payment Mode', 'Subtotal', 'Discount', 'CGST', 'SGST', 'Total'],
      ...orders.map((o) => [
        o.order_number,
        o.order_type,
        o.table_code || '',
        o.customer_name || '',
        o.customer_phone || '',
        o.customer_gstin || '',
        o.status,
        o.payment_mode || '',
        o.subtotal,
        o.discount_amount,
        o.cgst_amount,
        o.sgst_amount,
        o.total_amount,
      ]),
    ];
    downloadCsv(`gst-orders-${new Date().toISOString().slice(0, 10)}.csv`, rows);
  }

  function triggerThermalPrint(mode, orderOverride = null) {
    if (orderOverride) setActiveOrder(orderOverride);
    setPrintMode(mode);
    setTimeout(() => window.print(), 50);
  }

  async function advanceKOT(kotId, status) {
    await api.post('pos/kds/', { society_id: societyId || undefined, kot_id: kotId, status });
    await loadAll();
  }

  async function saveMenuItem(e) {
    e.preventDefault();
    setError('');
    const payload = {
      society_id: societyId || undefined,
      kind: editingItemId ? 'edit_item' : 'item',
      item_id: editingItemId || undefined,
      name: newItem.name,
      short_code: newItem.short_code || '',
      price: newItem.price,
      gst_rate: newItem.gst_rate,
      dietary_type: newItem.dietary_type,
      category_id: newItem.category_id || menu.categories[0]?.id,
      variants: parseOptionPairs(newItem.variantsText),
      addons: parseOptionPairs(newItem.addonsText),
    };
    await api.post('pos/menu/', payload);
    setEditingItemId('');
    setNewItem({ name: '', short_code: '', price: '', gst_rate: '5.00', dietary_type: 'VEG', category_id: '', variantsText: '', addonsText: '' });
    setNotice(editingItemId ? 'Menu item updated.' : 'Menu item added.');
    await loadAll();
  }

  async function deleteMenuItem(itemId) {
    await api.post('pos/menu/', { society_id: societyId || undefined, kind: 'delete_item', item_id: itemId });
    setNotice('Menu item deleted.');
    await loadAll();
  }

  async function toggleStock(itemId) {
    setError('');
    await api.post('pos/menu/', { society_id: societyId || undefined, kind: 'toggle_stock', item_id: itemId });
    await loadAll();
  }

  async function createTable(e) {
    e.preventDefault();
    setError('');
    await api.post('pos/tables/', { society_id: societyId || undefined, ...newTable });
    setNewTable({ section: 'Main Hall', code: '', capacity: 4 });
    setNotice('Table added.');
    await loadAll();
  }

  async function applyDiscount(e) {
    e.preventDefault();
    if (!activeOrder) return;
    setError('');
    try {
      const { data } = await api.post(`pos/orders/${activeOrder.id}/`, {
        society_id: societyId || undefined,
        action: 'apply_discount',
        amount: discountAmount || '0.00',
        reason: discountReason,
      });
      setActiveOrder(data);
      setDiscountAmount('');
      setDiscountReason('');
      setNotice('Discount applied.');
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not apply discount.');
    }
  }

  async function voidOrderItem(itemId) {
    if (!activeOrder) return;
    if (!orderActionReason.trim()) {
      setError('Enter a reason in More Actions before voiding an item.');
      setShowMoreActions(true);
      return;
    }
    setError('');
    try {
      const { data } = await api.post(`pos/orders/${activeOrder.id}/`, {
        society_id: societyId || undefined,
        action: 'void_item',
        item_id: itemId,
        reason: orderActionReason,
      });
      setActiveOrder(data);
      setOrderActionReason('');
      setNotice('Item voided.');
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not void item.');
    }
  }

  async function cancelActiveOrder() {
    if (!activeOrder) return;
    if (!orderActionReason.trim()) {
      setError('Enter a reason in More Actions before cancelling the order.');
      setShowMoreActions(true);
      return;
    }
    setError('');
    try {
      const { data } = await api.post(`pos/orders/${activeOrder.id}/`, {
        society_id: societyId || undefined,
        action: 'cancel',
        reason: orderActionReason,
      });
      setActiveOrder(data);
      setOrderActionReason('');
      setNotice('Order cancelled.');
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not cancel order.');
    }
  }

  async function saveAggregatorConfig(provider) {
    setError('');
    try {
      const draft = aggDrafts[provider] || {};
      await api.post('pos/aggregators/', {
        society_id: societyId || undefined,
        action: 'save_config',
        provider,
        store_id: draft.store_id || '',
        webhook_secret: draft.webhook_secret || '',
        callback_url: draft.callback_url || '',
        auto_accept: draft.auto_accept !== false,
        is_active: Boolean(draft.is_active),
      });
      setNotice(`${provider} auto-sync settings saved.`);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || `Could not save ${provider} settings.`);
    }
  }

  async function syncAggregatorStock(provider = '') {
    setError('');
    try {
      const { data } = await api.post('pos/aggregators/', {
        society_id: societyId || undefined,
        action: 'sync_menu_stock',
        provider,
      });
      setNotice(`Synced ${data.items_synced} menu items & stock status.`);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || 'Menu stock sync failed.');
    }
  }

  async function updateAggregatorOrderStatus(orderId, aggregatorStatus) {
    setError('');
    try {
      await api.post('pos/aggregators/', {
        society_id: societyId || undefined,
        action: 'update_order_status',
        order_id: orderId,
        aggregator_status: aggregatorStatus,
      });
      setNotice(`Online order marked ${aggregatorStatus}.`);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not update online order status.');
    }
  }

  async function simulateAggregatorOrder(provider) {
    setError('');
    try {
      const { data } = await api.post('pos/aggregators/', {
        society_id: societyId || undefined,
        action: 'simulate_test_order',
        provider,
      });
      setNotice(`Test ${provider} order ${data.order_number} created & sent to KDS.`);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || `Could not simulate ${provider} order.`);
    }
  }

  const orderContextLabel = useMemo(() => {
    if (orderType === 'DINE_IN') {
      return selectedTable ? `Table ${selectedTable.code}` : 'Dine-In (Select Table)';
    }
    if (orderType === 'ROOM_SERVICE') {
      return roomNumber ? `Room ${roomNumber}` : 'Room Service';
    }
    if (orderType === 'SWIGGY' || orderType === 'ZOMATO') {
      return `${orderType}${externalOrderId ? ` #${externalOrderId}` : ''}`;
    }
    return 'Takeaway Counter';
  }, [orderType, selectedTable, roomNumber, externalOrderId]);

  return (
    <div className="pos-shell">
      <div className="pos-topbar">
        <div className="pos-brand-meta">
          <h2 className="pos-outlet-title">{menu.society_name || currentSociety?.name || 'Restaurant POS'}</h2>
          <span className="pos-live-pill">
            <span className="pos-live-dot" />
            KDS Live · {kdsTickets.length} Active
          </span>
        </div>
        <div className="pos-tabs" role="tablist" aria-label="Restaurant POS Navigation">
          {[
            ['billing', 'Billing & Tables'],
            ['kds', `Kitchen Display (${kdsTickets.length})`],
            ['aggregators', `Swiggy / Zomato (${onlineOrders.filter((o) => o.status !== 'CANCELLED' && o.aggregator_status !== 'DISPATCHED').length})`],
            ['history', 'Order History'],
            ['menu', 'Menu & Stock'],
            ['zreport', 'Z-Report'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`pos-tab-btn ${tab === id ? 'active' : ''}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && <div role="alert" className="pos-alert pos-alert-error">{error}</div>}
      {notice && <div role="status" className="pos-alert pos-alert-success">{notice}</div>}

      {tab === 'billing' && (
        <div style={{ display: 'grid', gap: 14 }}>
          {/* Channel & Floor Map Bar */}
          <div className="pos-card" style={{ display: 'grid', gap: 10 }}>
            <div className="pos-channel-bar">
              <div className="pos-channel-pills">
                {[
                  ['DINE_IN', 'Dine-In'],
                  ['TAKEAWAY', 'Takeaway'],
                  ['ROOM_SERVICE', 'Room Service'],
                  ['SWIGGY', 'Swiggy'],
                  ['ZOMATO', 'Zomato'],
                ].map(([ot, label]) => (
                  <button
                    key={ot}
                    type="button"
                    className={`pos-pill-btn ${orderType === ot ? 'active' : ''}`}
                    onClick={() => {
                      setOrderType(ot);
                      if (ot !== 'DINE_IN') setSelectedTableId('');
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                {orderType === 'DINE_IN' && (
                  <button
                    type="button"
                    className="pos-btn pos-btn-sm"
                    onClick={() => setShowFloorMap((s) => !s)}
                  >
                    {showFloorMap ? 'Hide Floor Map' : `Tables (${tables.length})`}
                  </button>
                )}
                <button
                  type="button"
                  className="pos-btn pos-btn-sm"
                  onClick={() => {
                    setActiveOrder(null);
                    setCart([]);
                    setSelectedTableId('');
                  }}
                >
                  New Order
                </button>
              </div>
            </div>

            {orderType === 'DINE_IN' && showFloorMap && (
              <div className="pos-floor-sections">
                {Object.keys(tablesBySection).length === 0 && (
                  <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    No tables configured yet. Add tables in Menu & Stock tab.
                  </div>
                )}
                {Object.entries(tablesBySection).map(([sectionName, sectionTables]) => (
                  <div key={sectionName}>
                    <div className="pos-section-label">{sectionName}</div>
                    <div className="pos-tables-grid">
                      {sectionTables.map((t) => {
                        const ord = t.active_order_id ? orderById[t.active_order_id] : null;
                        const isSelected = selectedTableId === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            className={`pos-table-tile ${t.status.toLowerCase()} ${isSelected ? 'selected' : ''}`}
                            onClick={() => {
                              setSelectedTableId(t.id);
                              if (t.active_order_id && ord) {
                                setActiveOrder(ord);
                              } else {
                                setActiveOrder(null);
                              }
                            }}
                          >
                            <div className="pos-table-code">
                              <span>{t.code}</span>
                              {ord && <span>₹{ord.total_amount}</span>}
                            </div>
                            <div className="pos-table-meta">
                              <span>{t.status}</span>
                              <span>{t.capacity}P</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {orderType === 'ROOM_SERVICE' && (
              <div style={{ maxWidth: 280 }}>
                <input
                  className="pos-input"
                  placeholder="Room Number (e.g. 204)"
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                />
              </div>
            )}

            {(orderType === 'SWIGGY' || orderType === 'ZOMATO') && (
              <div style={{ maxWidth: 320 }}>
                <input
                  className="pos-input"
                  placeholder={`${orderType} Order ID`}
                  value={externalOrderId}
                  onChange={(e) => setExternalOrderId(e.target.value)}
                />
              </div>
            )}
          </div>

          {/* 3-Column Petpooja POS Terminal */}
          <div className="pos-terminal-3col">
            {/* Column 1: Vertical Category Rail */}
            <aside className="pos-cat-rail" aria-label="Menu Categories">
              <button
                type="button"
                className={`pos-cat-btn ${selectedCategory === '' ? 'active' : ''}`}
                onClick={() => setSelectedCategory('')}
              >
                <span>All Items</span>
                <span className="pos-cat-count">{(menu.items || []).length}</span>
              </button>
              {(menu.categories || []).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`pos-cat-btn ${selectedCategory === c.id ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(c.id)}
                >
                  <span>{c.name}</span>
                  <span className="pos-cat-count">{categoryCounts[c.id] || 0}</span>
                </button>
              ))}
            </aside>

            {/* Column 2: Search, Diet Filter & Menu Grid */}
            <section className="pos-card pos-menu-panel">
              <div className="pos-menu-toolbar">
                <div style={{ flex: '1 1 200px' }}>
                  <input
                    ref={searchInputRef}
                    className="pos-input"
                    placeholder="Search dish or short code (press / , Enter to add)..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={handleSearchKeyDown}
                  />
                </div>
                <div className="pos-channel-pills">
                  {[
                    ['ALL', 'All'],
                    ['VEG', 'Veg'],
                    ['NON_VEG', 'Non-Veg'],
                    ['EGG', 'Egg'],
                  ].map(([code, lbl]) => (
                    <button
                      key={code}
                      type="button"
                      className={`pos-pill-btn ${dietFilter === code ? 'active' : ''}`}
                      onClick={() => setDietFilter(code)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pos-menu-grid">
                {filteredItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="pos-item-btn"
                    disabled={!item.in_stock}
                    onClick={() => handleMenuClick(item)}
                  >
                    <div className="pos-item-top">
                      <span className="pos-item-name">
                        {item.short_code && <span style={{ color: 'var(--text-muted)', fontSize: '0.76rem', marginRight: 5 }}>#{item.short_code}</span>}
                        {item.name}
                      </span>
                      <DietDot type={item.dietary_type} />
                    </div>
                    <div className="pos-item-footer">
                      <span className="pos-item-price">₹{item.price}</span>
                      <span className="pos-item-tag">
                        {!item.in_stock
                          ? 'OUT OF STOCK'
                          : (item.variants || []).length > 0
                            ? `${item.variants.length} sizes`
                            : `GST ${item.gst_rate}%`}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
              {filteredItems.length === 0 && (
                <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)' }}>
                  No menu items match this filter.
                </div>
              )}
            </section>

            {/* Column 3: Sticky KOT & Billing Register */}
            <aside className="pos-register">
              <div className="pos-register-header">
                <div>
                  <strong style={{ fontSize: '0.96rem' }}>{orderContextLabel}</strong>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {activeOrder ? `${activeOrder.order_number} · ${activeOrder.status}` : 'New Order Draft'}
                  </div>
                </div>
                <button
                  type="button"
                  className="pos-btn pos-btn-sm"
                  onClick={() => setShowCustomerFields((s) => !s)}
                >
                  {showCustomerFields ? 'Hide Guest' : '+ Guest / GSTIN'}
                </button>
              </div>

              {showCustomerFields && (
                <div style={{ display: 'grid', gap: 6 }}>
                  <input className="pos-input" placeholder="Customer Name (optional)" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <input className="pos-input" placeholder="Phone" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
                    <input className="pos-input" placeholder="Customer GSTIN" value={customerGstin} onChange={(e) => setCustomerGstin(e.target.value)} />
                  </div>
                </div>
              )}

              {/* Unsent KOT Cart */}
              <div>
                <div className="pos-section-label">New KOT Items ({cart.length})</div>
                {cart.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', padding: '6px 0' }}>
                    Tap dishes on the left to build a KOT.
                  </div>
                ) : (
                  <div>
                    {cart.map((c, idx) => (
                      <div key={c.key} className="pos-cart-row">
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 600 }}>{c.name}</div>
                          {c.addons?.length > 0 && (
                            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>+ {c.addons.join(', ')}</div>
                          )}
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>₹{c.price} × {c.quantity}</div>
                        </div>
                        <div className="pos-qty-stepper">
                          <button type="button" onClick={() => setCart((p) => p.map((x, i) => i === idx ? { ...x, quantity: x.quantity - 1 } : x).filter((x) => x.quantity > 0))}>-</button>
                          <span>{c.quantity}</span>
                          <button type="button" onClick={() => setCart((p) => p.map((x, i) => i === idx ? { ...x, quantity: x.quantity + 1 } : x))}>+</button>
                        </div>
                      </div>
                    ))}
                    <div className="pos-bill-line" style={{ paddingTop: 6, fontWeight: 600 }}>
                      <span>Draft Subtotal</span>
                      <span>₹{cartEstimate.toFixed(2)}</span>
                    </div>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
                  <button type="button" className="pos-btn pos-btn-primary" onClick={() => fireKOT(false)} disabled={cart.length === 0}>
                    Fire KOT (F2)
                  </button>
                  <button type="button" className="pos-btn" onClick={() => fireKOT(true)} disabled={cart.length === 0}>
                    KOT & Print
                  </button>
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6, textAlign: 'center' }}>
                  Shortcuts: / Search · Enter Quick Add · F2 Fire KOT · F4 Settle & Print
                </div>
              </div>

              {/* Active Running Order & Billing */}
              {activeOrder && (
                <div style={{ borderTop: '1px solid var(--border-hairline)', paddingTop: 12, display: 'grid', gap: 10 }}>
                  <div className="pos-section-label">Running Bill · {activeOrder.order_number}</div>
                  <div style={{ display: 'grid', gap: 4 }}>
                    {(activeOrder.items || []).filter((i) => !i.is_voided).map((i) => (
                      <div key={i.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                        <span>{i.quantity}× {i.item_name}{i.variant_name ? ` (${i.variant_name})` : ''}</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span>₹{i.unit_price}</span>
                          {activeOrder.status === 'OPEN' && (
                            <button type="button" className="pos-btn pos-btn-sm pos-btn-danger-outline" onClick={() => voidOrderItem(i.id)}>
                              Void
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pos-bill-summary">
                    <div className="pos-bill-line"><span>Subtotal</span><span>₹{activeOrder.subtotal}</span></div>
                    {Number(activeOrder.discount_amount) > 0 && (
                      <div className="pos-bill-line" style={{ color: 'var(--status-success)' }}>
                        <span>Discount ({activeOrder.discount_reason})</span>
                        <span>-₹{activeOrder.discount_amount}</span>
                      </div>
                    )}
                    <div className="pos-bill-line"><span>CGST + SGST</span><span>₹{activeOrder.cgst_amount} + ₹{activeOrder.sgst_amount}</span></div>
                    <div className="pos-bill-total"><span>Grand Total</span><span>₹{activeOrder.total_amount}</span></div>
                  </div>

                  {activeOrder.status !== 'PAID' && activeOrder.status !== 'CANCELLED' && (
                    <>
                      <button
                        type="button"
                        className="pos-btn pos-btn-sm"
                        onClick={() => setShowMoreActions((s) => !s)}
                      >
                        {showMoreActions ? 'Hide Discount / Transfer / Void Tools' : 'Discount / Transfer Table / Void Tools'}
                      </button>

                      {showMoreActions && (
                        <div style={{ display: 'grid', gap: 8, padding: 10, borderRadius: 8, background: 'var(--bg-raised)' }}>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <select className="pos-select" value={transferTableId} onChange={(e) => setTransferTableId(e.target.value)}>
                              <option value="">Transfer Table...</option>
                              {tables.map((t) => <option key={t.id} value={t.id}>{t.code} ({t.status})</option>)}
                            </select>
                            <button type="button" className="pos-btn pos-btn-sm" onClick={transferTable} disabled={!transferTableId}>Move</button>
                          </div>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <select className="pos-select" value={mergeTableId} onChange={(e) => setMergeTableId(e.target.value)}>
                              <option value="">Merge Occupied Table into this...</option>
                              {tables.filter((t) => t.status !== 'VACANT' && t.id !== activeOrder.table_id).map((t) => (
                                <option key={t.id} value={t.id}>{t.code} ({t.status})</option>
                              ))}
                            </select>
                            <button type="button" className="pos-btn pos-btn-sm" onClick={mergeTable} disabled={!mergeTableId}>Merge</button>
                          </div>
                          <input
                            className="pos-input"
                            placeholder="Reason (required for Void / Cancel)"
                            value={orderActionReason}
                            onChange={(e) => setOrderActionReason(e.target.value)}
                          />
                          <form onSubmit={applyDiscount} style={{ display: 'grid', gridTemplateColumns: '90px 1fr auto', gap: 6 }}>
                            <input className="pos-input" type="number" step="0.01" placeholder="Disc ₹" value={discountAmount} onChange={(e) => setDiscountAmount(e.target.value)} required />
                            <input className="pos-input" placeholder="Discount reason" value={discountReason} onChange={(e) => setDiscountReason(e.target.value)} required />
                            <button type="submit" className="pos-btn pos-btn-sm">Apply</button>
                          </form>
                          <button type="button" className="pos-btn pos-btn-sm pos-btn-danger-outline" onClick={cancelActiveOrder}>
                            Cancel Entire Order
                          </button>
                        </div>
                      )}

                      <div className="pos-channel-pills">
                        {['UPI', 'CASH', 'CARD', 'RAZORPAY', 'ROOM_FOLIO', 'AGGREGATOR'].map((pm) => (
                          <button
                            key={pm}
                            type="button"
                            className={`pos-pill-btn ${!splitEnabled && paymentMode === pm ? 'active' : ''}`}
                            onClick={() => { setSplitEnabled(false); setPaymentMode(pm); }}
                          >
                            {pm.replace('_', ' ')}
                          </button>
                        ))}
                        <button
                          type="button"
                          className={`pos-pill-btn ${splitEnabled ? 'active' : ''}`}
                          onClick={() => setSplitEnabled((s) => !s)}
                        >
                          Split Cash+UPI
                        </button>
                      </div>

                      {splitEnabled && (
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                          <input className="pos-input" type="number" step="0.01" placeholder="Cash ₹" value={splitCash} onChange={(e) => setSplitCash(e.target.value)} />
                          <input className="pos-input" type="number" step="0.01" placeholder="UPI ₹" value={splitUpi} onChange={(e) => setSplitUpi(e.target.value)} />
                        </div>
                      )}

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <button type="button" className="pos-btn pos-btn-success" onClick={() => settleActiveOrder(false)}>
                          Settle & Close
                        </button>
                        <button type="button" className="pos-btn pos-btn-primary" onClick={() => settleActiveOrder(true)}>
                          Settle & Print
                        </button>
                      </div>
                    </>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <button type="button" className="pos-btn pos-btn-sm" onClick={() => triggerThermalPrint('KOT')}>Print KOT</button>
                    <button type="button" className="pos-btn pos-btn-sm" onClick={() => triggerThermalPrint('BILL')}>Print GST Bill</button>
                  </div>
                </div>
              )}
            </aside>
          </div>
        </div>
      )}

      {/* Variants & Add-ons Modal */}
      {pickerItem && (
        <div className="pos-modal-backdrop" role="dialog" aria-modal="true" aria-label={`Customize ${pickerItem.name}`}>
          <div className="pos-modal">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <DietDot type={pickerItem.dietary_type} />
                <strong style={{ fontSize: '1.05rem' }}>{pickerItem.name}</strong>
              </div>
              <button type="button" className="pos-btn pos-btn-sm" onClick={() => setPickerItem(null)}>✕</button>
            </div>

            {(pickerItem.variants || []).length > 0 && (
              <div style={{ display: 'grid', gap: 6 }}>
                <div className="pos-section-label">Choose Portion / Variant</div>
                <div className="pos-channel-pills">
                  {pickerItem.variants.map((v) => (
                    <button
                      key={v.name}
                      type="button"
                      className={`pos-pill-btn ${pickerVariant === v.name ? 'active' : ''}`}
                      onClick={() => setPickerVariant(v.name)}
                    >
                      {v.name} · ₹{v.price}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(pickerItem.addons || []).length > 0 && (
              <div style={{ display: 'grid', gap: 6 }}>
                <div className="pos-section-label">Add-ons</div>
                <div style={{ display: 'grid', gap: 6 }}>
                  {pickerItem.addons.map((a) => (
                    <label key={a.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border-hairline)', cursor: 'pointer' }}>
                      <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <input
                          type="checkbox"
                          checked={pickerAddons.includes(a.name)}
                          onChange={(e) => {
                            if (e.target.checked) setPickerAddons([...pickerAddons, a.name]);
                            else setPickerAddons(pickerAddons.filter((x) => x !== a.name));
                          }}
                        />
                        {a.name}
                      </span>
                      <span style={{ fontWeight: 600 }}>+₹{a.price}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6, borderTop: '1px solid var(--border-hairline)' }}>
              <strong>Total: ₹{computeEffectivePrice(pickerItem, pickerVariant, pickerAddons).toFixed(2)}</strong>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="pos-btn" onClick={() => setPickerItem(null)}>Cancel</button>
                <button
                  type="button"
                  className="pos-btn pos-btn-primary"
                  onClick={() => {
                    pushCartEntry(pickerItem, pickerVariant, pickerAddons);
                    setPickerItem(null);
                  }}
                >
                  Add to KOT
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'kds' && (
        <div className="pos-kds-grid">
          {kdsTickets.length === 0 && (
            <div className="pos-card" style={{ color: 'var(--text-muted)' }}>
              Kitchen Display is clear. No pending KOT tickets.
            </div>
          )}
          {kdsTickets.map((k) => {
            const mins = getElapsedMinutes(k.created_at);
            const statusClass = String(k.status || 'NEW').toLowerCase();
            return (
              <div key={k.id} className="pos-kds-ticket">
                <div className={`pos-kds-head ${statusClass}`}>
                  <span>{k.kot_number} · {k.table_code ? `Table ${k.table_code}` : k.order_type.replace('_', ' ')}</span>
                  <span>{mins !== null ? `${mins}m` : k.status}</span>
                </div>
                <div className="pos-kds-body">
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-muted)' }}>
                    <span>{k.order_number}{k.external_order_id ? ` · #${k.external_order_id}` : ''}</span>
                    <strong>{k.status}</strong>
                  </div>
                  <ul className="pos-kds-items">
                    {k.items.filter((i) => !i.is_voided).map((i, idx) => (
                      <li key={idx}>
                        {i.quantity} × {i.name} {i.notes ? <small style={{ color: 'var(--text-muted)' }}>({i.notes})</small> : ''}
                      </li>
                    ))}
                  </ul>
                  <div style={{ display: 'grid', gap: 6 }}>
                    {k.status === 'NEW' && (
                      <button type="button" className="pos-btn pos-btn-primary" onClick={() => advanceKOT(k.id, 'PREPARING')}>
                        Start Cooking
                      </button>
                    )}
                    {k.status === 'PREPARING' && (
                      <button type="button" className="pos-btn pos-btn-success" onClick={() => advanceKOT(k.id, 'READY')}>
                        Mark Ready
                      </button>
                    )}
                    {k.status === 'READY' && (
                      <button type="button" className="pos-btn" onClick={() => advanceKOT(k.id, 'SERVED')}>
                        Serve & Clear
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'aggregators' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="pos-card" style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <h3 style={{ margin: 0 }}>Live Swiggy & Zomato Orders</h3>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  Incoming aggregator orders auto-fire KOTs to Kitchen Display.
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="pos-btn pos-btn-sm" onClick={() => simulateAggregatorOrder('SWIGGY')}>
                  + Test Swiggy Order
                </button>
                <button type="button" className="pos-btn pos-btn-sm" onClick={() => simulateAggregatorOrder('ZOMATO')}>
                  + Test Zomato Order
                </button>
                <button type="button" className="pos-btn pos-btn-sm pos-btn-primary" onClick={() => syncAggregatorStock('')}>
                  Sync Menu & Stock Now
                </button>
              </div>
            </div>

            {onlineOrders.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                No Swiggy or Zomato orders yet. Configure your Store ID below or click a test order button.
              </div>
            ) : (
              onlineOrders.map((o) => (
                <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', paddingBottom: 10, borderBottom: '1px solid var(--border-hairline)' }}>
                  <div style={{ display: 'grid', gap: 3 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <span
                        className="pos-item-tag"
                        style={{
                          background: o.order_type === 'SWIGGY' ? 'rgba(234, 88, 12, 0.14)' : 'rgba(220, 38, 38, 0.14)',
                          color: o.order_type === 'SWIGGY' ? '#ea580c' : '#dc2626',
                        }}
                      >
                        {o.order_type}
                      </span>
                      <strong>#{o.external_order_id || o.order_number}</strong>
                      <span className="pos-item-tag">{o.aggregator_status || o.status}</span>
                      <strong>₹{o.total_amount}</strong>
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      {(o.items || []).filter((i) => !i.is_voided).map((i) => `${i.quantity}× ${i.item_name}`).join(', ')}
                      {o.customer_name ? ` · ${o.customer_name}` : ''}
                      {o.customer_phone ? ` (${o.customer_phone})` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {o.status !== 'CANCELLED' && o.aggregator_status === 'PENDING' && (
                      <button type="button" className="pos-btn pos-btn-sm pos-btn-primary" onClick={() => updateAggregatorOrderStatus(o.id, 'ACCEPTED')}>
                        Accept
                      </button>
                    )}
                    {o.status !== 'CANCELLED' && ['PENDING', 'ACCEPTED', 'PREPARING'].includes(o.aggregator_status || 'ACCEPTED') && (
                      <button type="button" className="pos-btn pos-btn-sm pos-btn-success" onClick={() => updateAggregatorOrderStatus(o.id, 'READY')}>
                        Mark Ready
                      </button>
                    )}
                    {o.status !== 'CANCELLED' && o.aggregator_status === 'READY' && (
                      <button type="button" className="pos-btn pos-btn-sm" onClick={() => updateAggregatorOrderStatus(o.id, 'DISPATCHED')}>
                        Dispatched
                      </button>
                    )}
                    <button type="button" className="pos-btn pos-btn-sm" onClick={() => triggerThermalPrint('KOT', o)}>Print KOT</button>
                    <button type="button" className="pos-btn pos-btn-sm" onClick={() => triggerThermalPrint('BILL', o)}>Print Bill</button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="pos-grid-2">
            {integrations.map((cfg) => {
              const draft = aggDrafts[cfg.provider] || {};
              return (
                <div key={cfg.provider} className="pos-card" style={{ display: 'grid', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h4 style={{ margin: 0 }}>{cfg.provider} Auto-Sync</h4>
                    <span className="pos-item-tag">{cfg.is_active ? 'ACTIVE' : 'INACTIVE'}</span>
                  </div>
                  <div style={{ display: 'grid', gap: 4 }}>
                    <span className="pos-section-label">Webhook URL (Paste in Partner Portal)</span>
                    <input className="pos-input" readOnly value={cfg.webhook_url || ''} onFocus={(e) => e.target.select()} />
                  </div>
                  <input
                    className="pos-input"
                    placeholder={`${cfg.provider} Store / Restaurant ID`}
                    value={draft.store_id || ''}
                    onChange={(e) => setAggDrafts((p) => ({ ...p, [cfg.provider]: { ...draft, store_id: e.target.value } }))}
                  />
                  <input
                    className="pos-input"
                    type="password"
                    placeholder={cfg.webhook_secret_masked ? `Secret (${cfg.webhook_secret_masked})` : 'Webhook Secret (HMAC-SHA256)'}
                    value={draft.webhook_secret || ''}
                    onChange={(e) => setAggDrafts((p) => ({ ...p, [cfg.provider]: { ...draft, webhook_secret: e.target.value } }))}
                  />
                  <input
                    className="pos-input"
                    placeholder="Outbound Callback URL (optional, UrbanPiper / Partner)"
                    value={draft.callback_url || ''}
                    onChange={(e) => setAggDrafts((p) => ({ ...p, [cfg.provider]: { ...draft, callback_url: e.target.value } }))}
                  />
                  <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 13 }}>
                    <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <input
                        type="checkbox"
                        checked={draft.auto_accept !== false}
                        onChange={(e) => setAggDrafts((p) => ({ ...p, [cfg.provider]: { ...draft, auto_accept: e.target.checked } }))}
                      />
                      Auto-Accept to KDS
                    </label>
                    <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <input
                        type="checkbox"
                        checked={Boolean(draft.is_active)}
                        onChange={(e) => setAggDrafts((p) => ({ ...p, [cfg.provider]: { ...draft, is_active: e.target.checked } }))}
                      />
                      Enabled
                    </label>
                  </div>
                  {cfg.last_sync_at && (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Last sync: {new Date(cfg.last_sync_at).toLocaleString()}
                      {cfg.last_error ? ` · Error: ${cfg.last_error}` : ''}
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="pos-btn pos-btn-primary" onClick={() => saveAggregatorConfig(cfg.provider)}>
                      Save Config
                    </button>
                    <button type="button" className="pos-btn" onClick={() => syncAggregatorStock(cfg.provider)}>
                      Sync Stock
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="pos-card" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0 }}>Order History & Reprint</h3>
            <div style={{ width: 280 }}>
              <input
                className="pos-input"
                placeholder="Search order #, phone, name..."
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
              />
            </div>
          </div>
          {orders.map((o) => (
            <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-hairline)', paddingBottom: 10, gap: 8, flexWrap: 'wrap' }}>
              <div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <strong>{o.order_number}</strong>
                  <span className="pos-item-tag">{o.order_type}{o.table_code ? ` · ${o.table_code}` : ''}</span>
                  <span className="pos-item-tag">{o.status}</span>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 3 }}>
                  ₹{o.total_amount} · {o.payment_mode || 'Unpaid'}
                  {o.customer_name ? ` · ${o.customer_name}` : ''}
                  {o.customer_phone ? ` (${o.customer_phone})` : ''}
                  {o.customer_gstin ? ` · GSTIN ${o.customer_gstin}` : ''}
                </div>
              </div>
              <button type="button" className="pos-btn pos-btn-sm" onClick={() => triggerThermalPrint('BILL', o)}>
                Reprint GST Bill
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'menu' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="pos-grid-2">
            <form
              className="pos-card"
              style={{ display: 'grid', gap: 8, alignContent: 'start' }}
              onSubmit={async (e) => {
                e.preventDefault();
                await api.post('pos/menu/', { society_id: societyId || undefined, kind: 'category', name: newCatName });
                setNewCatName('');
                setNotice('Category added.');
                await loadAll();
              }}
            >
              <h3 style={{ margin: 0 }}>Add Category</h3>
              <input className="pos-input" placeholder="Category name (e.g. Starters, Main Course)" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} required />
              <button type="submit" className="pos-btn pos-btn-primary">Add Category</button>
            </form>

            <form className="pos-card" style={{ display: 'grid', gap: 8, alignContent: 'start' }} onSubmit={createTable}>
              <h3 style={{ margin: 0 }}>Add Dining Table</h3>
              <input className="pos-input" placeholder="Section (e.g. Main Hall, Patio)" value={newTable.section} onChange={(e) => setNewTable({ ...newTable, section: e.target.value })} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <input className="pos-input" placeholder="Table code (e.g. T1)" value={newTable.code} onChange={(e) => setNewTable({ ...newTable, code: e.target.value })} required />
                <input className="pos-input" type="number" min="1" placeholder="Capacity" value={newTable.capacity} onChange={(e) => setNewTable({ ...newTable, capacity: Number(e.target.value) })} />
              </div>
              <button type="submit" className="pos-btn pos-btn-primary">Add Table</button>
            </form>
          </div>

          <form className="pos-card" onSubmit={saveMenuItem} style={{ display: 'grid', gap: 10 }}>
            <h3 style={{ margin: 0 }}>{editingItemId ? 'Edit Menu Item' : 'Add Menu Item'}</h3>
            <div className="pos-grid-2">
              <input className="pos-input" placeholder="Dish / Item name" value={newItem.name} onChange={(e) => setNewItem({ ...newItem, name: e.target.value })} required />
              <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: 8 }}>
                <input className="pos-input" placeholder="Code (e.g. 101)" value={newItem.short_code || ''} onChange={(e) => setNewItem({ ...newItem, short_code: e.target.value.toUpperCase() })} />
                <input className="pos-input" placeholder="Base Price (INR)" type="number" step="0.01" value={newItem.price} onChange={(e) => setNewItem({ ...newItem, price: e.target.value })} required />
              </div>
              <select className="pos-select" value={newItem.category_id} onChange={(e) => setNewItem({ ...newItem, category_id: e.target.value })}>
                <option value="">Default Category</option>
                {(menu.categories || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <select className="pos-select" value={newItem.dietary_type} onChange={(e) => setNewItem({ ...newItem, dietary_type: e.target.value })}>
                  <option value="VEG">Veg</option>
                  <option value="NON_VEG">Non-Veg</option>
                  <option value="EGG">Egg</option>
                </select>
                <select className="pos-select" value={newItem.gst_rate} onChange={(e) => setNewItem({ ...newItem, gst_rate: e.target.value })}>
                  <option value="5.00">5% GST</option>
                  <option value="12.00">12% GST</option>
                  <option value="18.00">18% GST</option>
                  <option value="0.00">0% GST</option>
                </select>
              </div>
              <input className="pos-input" placeholder="Variants (e.g. Half:150, Full:260)" value={newItem.variantsText} onChange={(e) => setNewItem({ ...newItem, variantsText: e.target.value })} />
              <input className="pos-input" placeholder="Add-ons (e.g. Extra Cheese:40, Butter:20)" value={newItem.addonsText} onChange={(e) => setNewItem({ ...newItem, addonsText: e.target.value })} />
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" className="pos-btn pos-btn-primary">{editingItemId ? 'Update Item' : 'Save Item'}</button>
              {editingItemId && (
                <button type="button" className="pos-btn" onClick={() => { setEditingItemId(''); setNewItem({ name: '', short_code: '', price: '', gst_rate: '5.00', dietary_type: 'VEG', category_id: '', variantsText: '', addonsText: '' }); }}>
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="pos-card" style={{ display: 'grid', gap: 10 }}>
            <h3 style={{ margin: 0 }}>Menu & Stock Control ({(menu.items || []).length})</h3>
            {(menu.items || []).map((item) => (
              <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', paddingBottom: 8, borderBottom: '1px solid var(--border-hairline)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <DietDot type={item.dietary_type} />
                  <span>
                    <strong>{item.name}</strong> · ₹{item.price}
                    {(item.variants || []).length > 0 ? ` · Variants: ${formatOptionPairs(item.variants)}` : ''}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="pos-btn pos-btn-sm" onClick={() => toggleStock(item.id)}>
                    {item.in_stock ? 'Mark Out of Stock' : 'Mark In Stock'}
                  </button>
                  <button
                    type="button"
                    className="pos-btn pos-btn-sm"
                    onClick={() => {
                      setEditingItemId(item.id);
                      setNewItem({
                        name: item.name,
                        short_code: item.short_code || '',
                        price: item.price,
                        gst_rate: item.gst_rate,
                        dietary_type: item.dietary_type,
                        category_id: item.category_id,
                        variantsText: formatOptionPairs(item.variants),
                        addonsText: formatOptionPairs(item.addons),
                      });
                    }}
                  >
                    Edit
                  </button>
                  <button type="button" className="pos-btn pos-btn-sm pos-btn-danger-outline" onClick={() => deleteMenuItem(item.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'zreport' && zReport && (
        <div style={{ display: 'grid', gap: 14 }}>
          <div className="pos-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <h3 style={{ margin: 0 }}>Day-End Z-Report</h3>
              <span className="pos-item-tag">{zReport.date}</span>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="pos-btn pos-btn-sm" onClick={exportZReportCsv}>
                Export Z-Report CSV
              </button>
              <button type="button" className="pos-btn pos-btn-sm pos-btn-primary" onClick={exportOrdersGstCsv}>
                Export GST Orders CSV
              </button>
            </div>
          </div>

          <div className="pos-kpi-grid">
            <div className="pos-kpi-card">
              <span className="pos-kpi-label">Net Collected</span>
              <span className="pos-kpi-value" style={{ color: 'var(--status-success)' }}>₹{zReport.net_total}</span>
            </div>
            <div className="pos-kpi-card">
              <span className="pos-kpi-label">Paid Orders</span>
              <span className="pos-kpi-value">{zReport.paid_orders_count}</span>
            </div>
            <div className="pos-kpi-card">
              <span className="pos-kpi-label">Gross Subtotal</span>
              <span className="pos-kpi-value">₹{zReport.gross_subtotal}</span>
            </div>
            <div className="pos-kpi-card">
              <span className="pos-kpi-label">CGST + SGST</span>
              <span className="pos-kpi-value">₹{zReport.cgst_total} + ₹{zReport.sgst_total}</span>
            </div>
            <div className="pos-kpi-card">
              <span className="pos-kpi-label">Discounts</span>
              <span className="pos-kpi-value">₹{zReport.discount_total}</span>
            </div>
            <div className="pos-kpi-card">
              <span className="pos-kpi-label">Voided Items</span>
              <span className="pos-kpi-value">{zReport.voided_items_count}</span>
            </div>
          </div>

          <div className="pos-grid-2">
            <div className="pos-card" style={{ display: 'grid', gap: 8 }}>
              <h4 style={{ margin: 0 }}>By Payment Mode</h4>
              {Object.keys(zReport.by_payment_mode || {}).length === 0 && (
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>No settled payments yet.</div>
              )}
              {Object.entries(zReport.by_payment_mode || {}).map(([mode, amount]) => (
                <div key={mode} className="pos-bill-line">
                  <span>{mode}</span>
                  <strong>₹{amount}</strong>
                </div>
              ))}
            </div>

            <div className="pos-card" style={{ display: 'grid', gap: 8 }}>
              <h4 style={{ margin: 0 }}>By Order Channel</h4>
              {Object.keys(zReport.by_order_type || {}).length === 0 && (
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>No orders settled yet.</div>
              )}
              {Object.entries(zReport.by_order_type || {}).map(([ch, amount]) => (
                <div key={ch} className="pos-bill-line">
                  <span>{ch.replace('_', ' ')}</span>
                  <strong>₹{amount}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeOrder && (
        <div className="pos-thermal-receipt">
          <div style={{ textAlign: 'center', fontWeight: 'bold' }}>{menu.society_name || 'ALTSAN POS'}</div>
          <div style={{ textAlign: 'center' }}>{printMode === 'KOT' ? 'KITCHEN ORDER TICKET' : 'TAX INVOICE'}</div>
          <div>Order: {activeOrder.order_number} ({activeOrder.order_type})</div>
          {activeOrder.customer_name && <div>Customer: {activeOrder.customer_name} {activeOrder.customer_phone}</div>}
          {activeOrder.customer_gstin && <div>GSTIN: {activeOrder.customer_gstin}</div>}
          <hr />
          {(activeOrder.items || []).filter((i) => !i.is_voided).map((i) => (
            <div key={i.id} style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>{i.quantity}x {i.item_name}{i.variant_name ? ` (${i.variant_name})` : ''}</span>
              {printMode === 'BILL' && <span>₹{i.unit_price}</span>}
            </div>
          ))}
          {printMode === 'BILL' && (
            <>
              <hr />
              <div>Subtotal: ₹{activeOrder.subtotal}</div>
              <div>CGST: ₹{activeOrder.cgst_amount} | SGST: ₹{activeOrder.sgst_amount}</div>
              <div><strong>TOTAL: ₹{activeOrder.total_amount}</strong></div>
              {(activeOrder.payment_splits || []).length > 0 && (
                <div>Paid: {activeOrder.payment_splits.map((s) => `${s.mode} ₹${s.amount}`).join(' + ')}</div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
