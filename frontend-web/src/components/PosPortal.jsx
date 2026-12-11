import React, { useCallback, useEffect, useMemo, useState } from 'react';
import api, { resolveApiBaseUrl } from '../utils/api';
import './PosPortal.css';

const OFFLINE_DRAFT_KEY = 'altsan_pos_offline_drafts';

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
  const [selectedCategory, setSelectedCategory] = useState('');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [activeOrder, setActiveOrder] = useState(null);
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [printMode, setPrintMode] = useState('BILL');

  // Menu & table creation
  const [newCatName, setNewCatName] = useState('');
  const [newItem, setNewItem] = useState({ name: '', price: '', gst_rate: '5.00', dietary_type: 'VEG', category_id: '' });
  const [newTable, setNewTable] = useState({ section: 'Main Hall', code: '', capacity: 4 });
  const [discountAmount, setDiscountAmount] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [orderActionReason, setOrderActionReason] = useState('');

  const societyId = currentSociety?.id || '';

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const qs = societyId ? `?society_id=${societyId}` : '';
      const [mRes, tRes, oRes, kRes, zRes] = await Promise.all([
        api.get(`pos/menu/${qs}`),
        api.get(`pos/tables/${qs}`),
        api.get(`pos/orders/${qs}`),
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
  }, [societyId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Live KDS WebSocket + polling fallback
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

  // Persist cart draft locally in case Wi-Fi drops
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

  function addToCart(item) {
    if (!item.in_stock) return;
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.menu_item_id === item.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 };
        return copy;
      }
      return [...prev, { menu_item_id: item.id, name: item.name, price: item.price, quantity: 1 }];
    });
  }

  async function fireKOT() {
    if (cart.length === 0) return;
    setError('');
    setNotice('');
    try {
      if (activeOrder && activeOrder.status === 'OPEN') {
        const { data } = await api.post(`pos/orders/${activeOrder.id}/`, {
          society_id: societyId || undefined,
          action: 'add_items',
          items: cart.map((c) => ({ menu_item_id: c.menu_item_id, quantity: c.quantity })),
        });
        setActiveOrder(data);
      } else {
        const { data } = await api.post('pos/orders/', {
          society_id: societyId || undefined,
          order_type: orderType,
          table_id: orderType === 'DINE_IN' ? selectedTableId || null : null,
          room_number: orderType === 'ROOM_SERVICE' ? roomNumber : '',
          external_order_id: (orderType === 'SWIGGY' || orderType === 'ZOMATO') ? externalOrderId : '',
          items: cart.map((c) => ({ menu_item_id: c.menu_item_id, quantity: c.quantity })),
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
      const { data } = await api.post(`pos/orders/${activeOrder.id}/`, {
        society_id: societyId || undefined,
        action: 'settle',
        payment_mode: paymentMode,
      });
      setActiveOrder(data);
      setNotice(`Order ${data.order_number} settled via ${paymentMode}.`);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || 'Settlement failed.');
    }
  }

  function triggerThermalPrint(mode) {
    setPrintMode(mode);
    setTimeout(() => window.print(), 50);
  }

  async function advanceKOT(kotId, status) {
    await api.post('pos/kds/', { society_id: societyId || undefined, kot_id: kotId, status });
    await loadAll();
  }

  async function createMenuItem(e) {
    e.preventDefault();
    await api.post('pos/menu/', {
      society_id: societyId || undefined,
      ...newItem,
      category_id: newItem.category_id || menu.categories[0]?.id,
    });
    setNewItem({ name: '', price: '', gst_rate: '5.00', dietary_type: 'VEG', category_id: '' });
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
            </div>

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
                    onClick={() => addToCart(item)}
                    style={{ opacity: item.in_stock ? 1 : 0.45 }}
                  >
                    <strong>{item.name}</strong>
                    <span>₹{item.price} · GST {item.gst_rate}%</span>
                    <small>{item.dietary_type}{!item.in_stock ? ' · OUT OF STOCK' : ''}</small>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pos-card" style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
            <h3 style={{ margin: 0 }}>Current KOT Cart ({cart.length})</h3>
            {cart.map((c, idx) => (
              <div key={c.menu_item_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{c.name} × {c.quantity}</span>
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
                <strong>{activeOrder.order_number} · {activeOrder.status}</strong>
                {(activeOrder.items || []).filter((i) => !i.is_voided).map((i) => (
                  <div key={i.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                    <span>{i.quantity}× {i.item_name} (₹{i.unit_price})</span>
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
                  </>
                )}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}>
                    <option value="UPI">UPI</option>
                    <option value="CASH">Cash</option>
                    <option value="CARD">Card</option>
                    <option value="RAZORPAY">Razorpay</option>
                    <option value="ROOM_FOLIO">Room Folio</option>
                    <option value="AGGREGATOR">Swiggy/Zomato Prepaid</option>
                  </select>
                  {activeOrder.status !== 'PAID' && activeOrder.status !== 'CANCELLED' && (
                    <>
                      <button type="button" className="pos-tab-btn active" onClick={settleActiveOrder}>
                        Settle & Close
                      </button>
                      <button type="button" className="pos-tab-btn" onClick={cancelActiveOrder}>
                        Cancel Order
                      </button>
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

      {tab === 'menu' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="pos-grid">
            <form className="pos-card" onSubmit={async (e) => { e.preventDefault(); await api.post('pos/menu/', { society_id: societyId || undefined, kind: 'category', name: newCatName }); setNewCatName(''); await loadAll(); }}>
              <h3 style={{ marginTop: 0 }}>Add Category</h3>
              <input placeholder="Category name" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} required />
              <button type="submit" className="pos-tab-btn active" style={{ marginTop: 8 }}>Add Category</button>
            </form>
            <form className="pos-card" onSubmit={createMenuItem} style={{ display: 'grid', gap: 8 }}>
              <h3 style={{ marginTop: 0 }}>Add Menu Item</h3>
              <input placeholder="Item name" value={newItem.name} onChange={(e) => setNewItem({ ...newItem, name: e.target.value })} required />
              <input placeholder="Price (INR)" type="number" step="0.01" value={newItem.price} onChange={(e) => setNewItem({ ...newItem, price: e.target.value })} required />
              <select value={newItem.gst_rate} onChange={(e) => setNewItem({ ...newItem, gst_rate: e.target.value })}>
                <option value="5.00">5% GST</option>
                <option value="12.00">12% GST</option>
                <option value="18.00">18% GST</option>
                <option value="0.00">0% GST</option>
              </select>
              <button type="submit" className="pos-tab-btn active">Save Item</button>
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
            <h3 style={{ marginTop: 0 }}>Stock Control</h3>
            {(menu.items || []).map((item) => (
              <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{item.name} · ₹{item.price}</span>
                <button type="button" className="pos-tab-btn" onClick={() => toggleStock(item.id)}>
                  {item.in_stock ? 'Mark Out of Stock' : 'Mark In Stock'}
                </button>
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

      {/* 58mm/80mm Thermal Receipt Print Container */}
      {activeOrder && (
        <div className="pos-thermal-receipt">
          <div style={{ textAlign: 'center', fontWeight: 'bold' }}>{menu.society_name || 'ALTSAN POS'}</div>
          <div style={{ textAlign: 'center' }}>{printMode === 'KOT' ? 'KITCHEN ORDER TICKET' : 'TAX INVOICE'}</div>
          <div>Order: {activeOrder.order_number} ({activeOrder.order_type})</div>
          <hr />
          {(activeOrder.items || []).filter((i) => !i.is_voided).map((i) => (
            <div key={i.id} style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>{i.quantity}x {i.item_name}</span>
              {printMode === 'BILL' && <span>₹{i.unit_price}</span>}
            </div>
          ))}
          {printMode === 'BILL' && (
            <>
              <hr />
              <div>Subtotal: ₹{activeOrder.subtotal}</div>
              <div>CGST: ₹{activeOrder.cgst_amount} | SGST: ₹{activeOrder.sgst_amount}</div>
              <div><strong>TOTAL: ₹{activeOrder.total_amount}</strong></div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

