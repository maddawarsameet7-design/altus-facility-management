import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  const [roomNumber, setRoomNumber] = useState('');
  const [externalOrderId, setExternalOrderId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [activeOrder, setActiveOrder] = useState(null);
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [splitEnabled, setSplitEnabled] = useState(false);
  const [splitCash, setSplitCash] = useState('');
  const [splitUpi, setSplitUpi] = useState('');
  const [transferTableId, setTransferTableId] = useState('');
  const [printMode, setPrintMode] = useState('BILL');

  // Variant / Add-on picker
  const [pickerItem, setPickerItem] = useState(null);
  const [pickerVariant, setPickerVariant] = useState('');
  const [pickerAddons, setPickerAddons] = useState([]);

  // History search
  const [historySearch, setHistorySearch] = useState('');

  // Menu & table creation / edit
  const [newCatName, setNewCatName] = useState('');
  const [editingItemId, setEditingItemId] = useState('');
  const [newItem, setNewItem] = useState({
    name: '', price: '', gst_rate: '5.00', dietary_type: 'VEG', category_id: '', variantsText: '', addonsText: '',
  });
  const [newTable, setNewTable] = useState({ section: 'Main Hall', code: '', capacity: 4 });
  const [discountAmount, setDiscountAmount] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [orderActionReason, setOrderActionReason] = useState('');

  const societyId = currentSociety?.id || '';

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const qs = societyId ? `?society_id=${societyId}` : '';
      const ordQs = historySearch
        ? `${qs ? `${qs}&` : '?'}search=${encodeURIComponent(historySearch)}`
        : qs;
      const [mRes, tRes, oRes, kRes, zRes] = await Promise.all([
        api.get(`pos/menu/${qs}`),
        api.get(`pos/tables/${qs}`),
        api.get(`pos/orders/${ordQs}`),
        api.get(`pos/kds/${qs}`),
        api.get(`pos/reports/z/${qs}`),
      ]);
      setMenu(mRes.data);
      setTables(tRes.data.results || []);
      setOrders(oRes.data.results || []);
      setKdsTickets(kRes.data.results || []);
      setZReport(zRes.data);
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

  const filteredItems = useMemo(() => {
    return (menu.items || []).filter((item) => {
      if (selectedCategory && item.category_id !== selectedCategory) return false;
      if (search && !item.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [menu.items, selectedCategory, search]);

  function pushCartEntry(item, variantName = '', addons = []) {
    const key = `${item.id}::${variantName}::${addons.slice().sort().join(',')}`;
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
          price: item.price,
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

  async function fireKOT() {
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
      if (activeOrder && activeOrder.status === 'OPEN') {
        const { data } = await api.post(`pos/orders/${activeOrder.id}/`, {
          society_id: societyId || undefined,
          action: 'add_items',
          items: itemsPayload,
        });
        setActiveOrder(data);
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
        setActiveOrder(data);
      }
      setCart([]);
      setNotice('KOT fired to Kitchen Display.');
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to fire KOT (draft saved offline).');
    }
  }

  async function settleActiveOrder() {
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
      setNotice(`Transferred to ${data.table_code}.`);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || 'Table transfer failed.');
    }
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
      price: newItem.price,
      gst_rate: newItem.gst_rate,
      dietary_type: newItem.dietary_type,
      category_id: newItem.category_id || menu.categories[0]?.id,
      variants: parseOptionPairs(newItem.variantsText),
      addons: parseOptionPairs(newItem.addonsText),
    };
    await api.post('pos/menu/', payload);
    setEditingItemId('');
    setNewItem({ name: '', price: '', gst_rate: '5.00', dietary_type: 'VEG', category_id: '', variantsText: '', addonsText: '' });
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
      setError('Enter a reason below before voiding an item.');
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
      setError('Enter a reason below before cancelling the order.');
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

  return (
    <div className="pos-shell">
      <div className="pos-tabs" role="tablist" aria-label="Restaurant POS Navigation">
        {[
          ['billing', 'Billing & Tables'],
          ['kds', `Kitchen Display (${kdsTickets.length})`],
          ['history', 'Order History & Reprint'],
          ['menu', 'Menu & Stock'],
          ['zreport', 'Day-End Z-Report'],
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

      {error && <div role="alert" className="pos-card" style={{ borderColor: '#dc2626', color: '#dc2626' }}>{error}</div>}
      {notice && <div role="status" className="pos-card" style={{ borderColor: '#16a34a' }}>{notice}</div>}

      {tab === 'billing' && (
        <div className="pos-grid">
          <div style={{ display: 'grid', gap: 12 }}>
            <div className="pos-card" style={{ display: 'grid', gap: 8 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {['DINE_IN', 'TAKEAWAY', 'ROOM_SERVICE', 'SWIGGY', 'ZOMATO'].map((ot) => (
                  <button
                    key={ot}
                    type="button"
                    className={`pos-tab-btn ${orderType === ot ? 'active' : ''}`}
                    onClick={() => setOrderType(ot)}
                  >
                    {ot.replace('_', ' ')}
                  </button>
                ))}
              </div>
              {orderType === 'DINE_IN' && (
                <div className="pos-tables-grid">
                  {tables.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`pos-table-tile ${t.status.toLowerCase()}`}
                      onClick={() => {
                        setSelectedTableId(t.id);
                        if (t.active_order_id) {
                          const found = orders.find((o) => o.id === t.active_order_id);
                          if (found) setActiveOrder(found);
                        } else {
                          setActiveOrder(null);
                        }
                      }}
                    >
                      <div>{t.code}</div>
                      <small>{t.status}</small>
                    </button>
                  ))}
                </div>
              )}
              {orderType === 'ROOM_SERVICE' && (
                <input placeholder="Room Number (e.g. 204)" value={roomNumber} onChange={(e) => setRoomNumber(e.target.value)} />
              )}
              {(orderType === 'SWIGGY' || orderType === 'ZOMATO') && (
                <input placeholder={`${orderType} Order ID`} value={externalOrderId} onChange={(e) => setExternalOrderId(e.target.value)} />
              )}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <input placeholder="Customer Name (optional)" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
                <input placeholder="Phone" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
                <input placeholder="Customer GSTIN" value={customerGstin} onChange={(e) => setCustomerGstin(e.target.value)} />
              </div>
            </div>

            {pickerItem && (
              <div className="pos-card" style={{ borderColor: 'var(--accent, #1d4ed8)', display: 'grid', gap: 8 }}>
                <strong>Customize: {pickerItem.name}</strong>
                {(pickerItem.variants || []).length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {pickerItem.variants.map((v) => (
                      <button
                        key={v.name}
                        type="button"
                        className={`pos-tab-btn ${pickerVariant === v.name ? 'active' : ''}`}
                        onClick={() => setPickerVariant(v.name)}
                      >
                        {v.name} (₹{v.price})
                      </button>
                    ))}
                  </div>
                )}
                {(pickerItem.addons || []).length > 0 && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {pickerItem.addons.map((a) => (
                      <label key={a.name} style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                        <input
                          type="checkbox"
                          checked={pickerAddons.includes(a.name)}
                          onChange={(e) => {
                            if (e.target.checked) setPickerAddons([...pickerAddons, a.name]);
                            else setPickerAddons(pickerAddons.filter((x) => x !== a.name));
                          }}
                        />
                        {a.name} (+₹{a.price})
                      </label>
                    ))}
                  </div>
                )}
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="pos-tab-btn active" onClick={() => { pushCartEntry(pickerItem, pickerVariant, pickerAddons); setPickerItem(null); }}>
                    Add to Cart
                  </button>
                  <button type="button" className="pos-tab-btn" onClick={() => setPickerItem(null)}>Cancel</button>
                </div>
              </div>
            )}

            <div className="pos-card" style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input placeholder="Search menu items..." value={search} onChange={(e) => setSearch(e.target.value)} />
                <select value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)}>
                  <option value="">All Categories</option>
                  {menu.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="pos-menu-grid">
                {filteredItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="pos-item-btn"
                    disabled={!item.in_stock}
                    onClick={() => handleMenuClick(item)}
                    style={{ opacity: item.in_stock ? 1 : 0.45 }}
                  >
                    <strong>{item.name}</strong>
                    <span>₹{item.price} · GST {item.gst_rate}%</span>
                    <small>{item.dietary_type}{(item.variants || []).length ? ` · ${item.variants.length} sizes` : ''}{!item.in_stock ? ' · OUT OF STOCK' : ''}</small>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pos-card" style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
            <h3 style={{ margin: 0 }}>Current KOT Cart ({cart.length})</h3>
            {cart.map((c, idx) => (
              <div key={c.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{c.name}{c.addons?.length ? ` + ${c.addons.join(', ')}` : ''} × {c.quantity}</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" onClick={() => setCart((p) => p.map((x, i) => i === idx ? { ...x, quantity: x.quantity + 1 } : x))}>+</button>
                  <button type="button" onClick={() => setCart((p) => p.map((x, i) => i === idx ? { ...x, quantity: x.quantity - 1 } : x).filter((x) => x.quantity > 0))}>-</button>
                </div>
              </div>
            ))}
            <button type="button" className="pos-tab-btn active" onClick={fireKOT} disabled={cart.length === 0}>
              Fire KOT to Kitchen
            </button>

            {activeOrder && (
              <div style={{ borderTop: '1px solid #cbd5e1', paddingTop: 10, display: 'grid', gap: 8 }}>
                <strong>{activeOrder.order_number} · {activeOrder.status}{activeOrder.table_code ? ` (${activeOrder.table_code})` : ''}</strong>
                {(activeOrder.items || []).filter((i) => !i.is_voided).map((i) => (
                  <div key={i.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                    <span>{i.quantity}× {i.item_name}{i.variant_name ? ` (${i.variant_name})` : ''} (₹{i.unit_price})</span>
                    {activeOrder.status === 'OPEN' && (
                      <button type="button" className="pos-tab-btn" onClick={() => voidOrderItem(i.id)}>Void</button>
                    )}
                  </div>
                ))}
                <div>Subtotal: ₹{activeOrder.subtotal}</div>
                {Number(activeOrder.discount_amount) > 0 && <div>Discount: -₹{activeOrder.discount_amount} ({activeOrder.discount_reason})</div>}
                <div>CGST: ₹{activeOrder.cgst_amount} · SGST: ₹{activeOrder.sgst_amount}</div>
                <div><strong>Total: ₹{activeOrder.total_amount}</strong></div>
                {activeOrder.status !== 'PAID' && activeOrder.status !== 'CANCELLED' && (
                  <>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <select value={transferTableId} onChange={(e) => setTransferTableId(e.target.value)}>
                        <option value="">Transfer Table...</option>
                        {tables.map((t) => <option key={t.id} value={t.id}>{t.code} ({t.status})</option>)}
                      </select>
                      <button type="button" className="pos-tab-btn" onClick={transferTable} disabled={!transferTableId}>Transfer</button>
                    </div>
                    <input
                      placeholder="Reason (required for Void / Cancel)"
                      value={orderActionReason}
                      onChange={(e) => setOrderActionReason(e.target.value)}
                    />
                    <form onSubmit={applyDiscount} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <input type="number" step="0.01" placeholder="Discount ₹" value={discountAmount} onChange={(e) => setDiscountAmount(e.target.value)} style={{ width: 96 }} required />
                      <input placeholder="Discount reason" value={discountReason} onChange={(e) => setDiscountReason(e.target.value)} required />
                      <button type="submit" className="pos-tab-btn">Apply Discount</button>
                    </form>
                    <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
                      <input type="checkbox" checked={splitEnabled} onChange={(e) => setSplitEnabled(e.target.checked)} />
                      Split Payment (Cash + UPI)
                    </label>
                    {splitEnabled && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input type="number" step="0.01" placeholder="Cash ₹" value={splitCash} onChange={(e) => setSplitCash(e.target.value)} />
                        <input type="number" step="0.01" placeholder="UPI ₹" value={splitUpi} onChange={(e) => setSplitUpi(e.target.value)} />
                      </div>
                    )}
                  </>
                )}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {!splitEnabled && (
                    <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}>
                      <option value="UPI">UPI</option>
                      <option value="CASH">Cash</option>
                      <option value="CARD">Card</option>
                      <option value="RAZORPAY">Razorpay</option>
                      <option value="ROOM_FOLIO">Room Folio</option>
                      <option value="AGGREGATOR">Swiggy/Zomato Prepaid</option>
                    </select>
                  )}
                  {activeOrder.status !== 'PAID' && activeOrder.status !== 'CANCELLED' && (
                    <>
                      <button type="button" className="pos-tab-btn active" onClick={settleActiveOrder}>Settle & Close</button>
                      <button type="button" className="pos-tab-btn" onClick={cancelActiveOrder}>Cancel Order</button>
                    </>
                  )}
                  <button type="button" className="pos-tab-btn" onClick={() => triggerThermalPrint('KOT')}>Print KOT</button>
                  <button type="button" className="pos-tab-btn" onClick={() => triggerThermalPrint('BILL')}>Print GST Bill</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'kds' && (
        <div className="pos-kds-grid">
          {kdsTickets.map((k) => (
            <div key={k.id} className="pos-kds-ticket">
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <strong>{k.kot_number} · {k.order_type}</strong>
                <span>{k.status}</span>
              </div>
              <small>{k.order_number}{k.table_code ? ` · Table ${k.table_code}` : ''}{k.external_order_id ? ` · #${k.external_order_id}` : ''}</small>
              <ul style={{ margin: 0, paddingLeft: 16 }}>
                {k.items.filter((i) => !i.is_voided).map((i, idx) => (
                  <li key={idx}>{i.quantity} × {i.name} {i.notes ? `(${i.notes})` : ''}</li>
                ))}
              </ul>
              <div style={{ display: 'flex', gap: 6 }}>
                {k.status === 'NEW' && <button type="button" className="pos-tab-btn active" onClick={() => advanceKOT(k.id, 'PREPARING')}>Start</button>}
                {k.status === 'PREPARING' && <button type="button" className="pos-tab-btn active" onClick={() => advanceKOT(k.id, 'READY')}>Ready</button>}
                {k.status === 'READY' && <button type="button" className="pos-tab-btn active" onClick={() => advanceKOT(k.id, 'SERVED')}>Served</button>}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'history' && (
        <div className="pos-card" style={{ display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0 }}>Order History & Reprint</h3>
            <input placeholder="Search order #, phone, name..." value={historySearch} onChange={(e) => setHistorySearch(e.target.value)} />
          </div>
          {orders.map((o) => (
            <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', paddingBottom: 8, gap: 8, flexWrap: 'wrap' }}>
              <div>
                <strong>{o.order_number}</strong> · {o.order_type}{o.table_code ? ` (${o.table_code})` : ''} · {o.status}
                <div style={{ fontSize: 12, color: 'var(--text-muted, #64748b)' }}>
                  ₹{o.total_amount} · {o.payment_mode || 'Unpaid'}
                  {o.customer_name ? ` · ${o.customer_name}` : ''}
                  {o.customer_phone ? ` (${o.customer_phone})` : ''}
                  {o.customer_gstin ? ` · GSTIN ${o.customer_gstin}` : ''}
                </div>
              </div>
              <button type="button" className="pos-tab-btn" onClick={() => triggerThermalPrint('BILL', o)}>Reprint GST Bill</button>
            </div>
          ))}
        </div>
      )}

      {tab === 'menu' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="pos-grid">
            <form className="pos-card" onSubmit={async (e) => { e.preventDefault(); await api.post('pos/menu/', { society_id: societyId || undefined, kind: 'category', name: newCatName }); setNewCatName(''); await loadAll(); }}>
              <h3 style={{ marginTop: 0 }}>Add Category</h3>
              <input placeholder="Category name" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} required />
              <button type="submit" className="pos-tab-btn active" style={{ marginTop: 8 }}>Add Category</button>
            </form>
            <form className="pos-card" onSubmit={saveMenuItem} style={{ display: 'grid', gap: 8 }}>
              <h3 style={{ marginTop: 0 }}>{editingItemId ? 'Edit Menu Item' : 'Add Menu Item'}</h3>
              <input placeholder="Item name" value={newItem.name} onChange={(e) => setNewItem({ ...newItem, name: e.target.value })} required />
              <input placeholder="Base Price (INR)" type="number" step="0.01" value={newItem.price} onChange={(e) => setNewItem({ ...newItem, price: e.target.value })} required />
              <select value={newItem.gst_rate} onChange={(e) => setNewItem({ ...newItem, gst_rate: e.target.value })}>
                <option value="5.00">5% GST</option>
                <option value="12.00">12% GST</option>
                <option value="18.00">18% GST</option>
                <option value="0.00">0% GST</option>
              </select>
              <input placeholder="Variants (e.g. Half:150, Full:260)" value={newItem.variantsText} onChange={(e) => setNewItem({ ...newItem, variantsText: e.target.value })} />
              <input placeholder="Add-ons (e.g. Extra Cheese:40, Butter:20)" value={newItem.addonsText} onChange={(e) => setNewItem({ ...newItem, addonsText: e.target.value })} />
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" className="pos-tab-btn active">{editingItemId ? 'Update Item' : 'Save Item'}</button>
                {editingItemId && (
                  <button type="button" className="pos-tab-btn" onClick={() => { setEditingItemId(''); setNewItem({ name: '', price: '', gst_rate: '5.00', dietary_type: 'VEG', category_id: '', variantsText: '', addonsText: '' }); }}>Cancel</button>
                )}
              </div>
            </form>
            <form className="pos-card" onSubmit={createTable} style={{ display: 'grid', gap: 8 }}>
              <h3 style={{ marginTop: 0 }}>Add Table</h3>
              <input placeholder="Section (e.g. Main Hall)" value={newTable.section} onChange={(e) => setNewTable({ ...newTable, section: e.target.value })} />
              <input placeholder="Table code (e.g. T1)" value={newTable.code} onChange={(e) => setNewTable({ ...newTable, code: e.target.value })} required />
              <input type="number" min="1" placeholder="Capacity" value={newTable.capacity} onChange={(e) => setNewTable({ ...newTable, capacity: Number(e.target.value) })} />
              <button type="submit" className="pos-tab-btn active">Add Table</button>
            </form>
          </div>
          <div className="pos-card" style={{ display: 'grid', gap: 8 }}>
            <h3 style={{ marginTop: 0 }}>Menu & Stock Control</h3>
            {(menu.items || []).map((item) => (
              <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span>
                  {item.name} · ₹{item.price}
                  {(item.variants || []).length > 0 ? ` · Variants: ${formatOptionPairs(item.variants)}` : ''}
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="pos-tab-btn" onClick={() => toggleStock(item.id)}>
                    {item.in_stock ? 'Mark Out of Stock' : 'Mark In Stock'}
                  </button>
                  <button
                    type="button"
                    className="pos-tab-btn"
                    onClick={() => {
                      setEditingItemId(item.id);
                      setNewItem({
                        name: item.name,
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
                  <button type="button" className="pos-tab-btn" onClick={() => deleteMenuItem(item.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'zreport' && zReport && (
        <div className="pos-card" style={{ display: 'grid', gap: 8 }}>
          <h3 style={{ marginTop: 0 }}>Day-End Z-Report ({zReport.date})</h3>
          <div>Paid Orders: {zReport.paid_orders_count}</div>
          <div>Gross Subtotal: ₹{zReport.gross_subtotal}</div>
          <div>Discounts: ₹{zReport.discount_total}</div>
          <div>CGST: ₹{zReport.cgst_total} · SGST: ₹{zReport.sgst_total}</div>
          <div><strong>Net Collected: ₹{zReport.net_total}</strong></div>
          <div>Voided Items: {zReport.voided_items_count}</div>
          <div>By Payment Mode: {JSON.stringify(zReport.by_payment_mode)}</div>
          <div>By Channel: {JSON.stringify(zReport.by_order_type)}</div>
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
