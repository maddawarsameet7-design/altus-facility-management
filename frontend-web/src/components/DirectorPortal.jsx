import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { dashboardApi, societyApi, workerApi } from '../utils/api';
import useStore from '../store/useStore';
import { 
  Building2, Users, Activity,
  Briefcase, ArrowUpRight, DollarSign, BellRing, ChevronRight,
  Plus, MapPin, Globe, Mail, FileText, CheckCircle2, X, AlertTriangle, ShieldCheck, UserCheck, Shield
} from 'lucide-react';
import IsometricMap from './IsometricMap';
import {
  PageHeader,
  HeroPanel,
  StatNumeral,
  DataTable,
  FormField,
  Button,
  StatusBadge,
  Tabs,
  EmptyState,
} from './ocean';
import './ocean/Ocean.css';

const DirectorPortal = () => {
  const { fetchUserSocieties } = useStore();
  const [stats, setStats] = useState(null);
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'societies' | 'sites' | 'verification'
  const [societies, setSocieties] = useState([]);
  const [sites, setSites] = useState([]);
  const [pendingWorkers, setPendingWorkers] = useState([]);
  const [loading, setLoading] = useState(false);

  // Modals state
  const [showCreateSociety, setShowCreateSociety] = useState(false);
  const [societyForm, setSocietyForm] = useState({
    name: '',
    client_type: 'SOCIETY',
    address: '',
    billing_email: '',
    gstin: ''
  });

  const [showCreateSite, setShowCreateSite] = useState(false);
  const [siteForm, setSiteForm] = useState({
    society: '',
    name: '',
    latitude: '18.5204',
    longitude: '73.8567',
    geofence_radius_m: '100'
  });

  const [formMsg, setFormMsg] = useState({ type: '', text: '' });

  const fetchData = useCallback(async () => {
    try {
      const [statsRes, socRes, sitesRes, pendRes] = await Promise.allSettled([
        dashboardApi.stats(),
        societyApi.list(),
        societyApi.getSites(),
        workerApi.pending()
      ]);
      
      if (statsRes.status === 'fulfilled') setStats(statsRes.value.data);
      
      if (socRes.status === 'fulfilled') {
        const socList = Array.isArray(socRes.value.data) ? socRes.value.data : (socRes.value.data?.results || []);
        setSocieties(socList);
        if (socList.length > 0 && !siteForm.society) {
          setSiteForm(f => ({ ...f, society: socList[0].id }));
        }
      }
      
      if (sitesRes.status === 'fulfilled') {
        const sitesList = Array.isArray(sitesRes.value.data) ? sitesRes.value.data : (sitesRes.value.data?.results || []);
        setSites(sitesList);
      }

      if (pendRes.status === 'fulfilled') {
        const pendList = Array.isArray(pendRes.value.data) ? pendRes.value.data : (pendRes.value.data?.results || []);
        setPendingWorkers(pendList);
      }
    } catch (err) {
      console.error("Failed to fetch director data", err);
    }
  }, [siteForm.society]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCreateSociety = async (e) => {
    e.preventDefault();
    setLoading(true);
    setFormMsg({ type: '', text: '' });
    try {
      await societyApi.create(societyForm);
      setFormMsg({ type: 'success', text: 'Client Society created successfully!' });
      setShowCreateSociety(false);
      setSocietyForm({ name: '', client_type: 'SOCIETY', address: '', billing_email: '', gstin: '' });
      await fetchData();
      if (fetchUserSocieties) fetchUserSocieties();
    } catch (err) {
      setFormMsg({ type: 'error', text: err.response?.data?.error || 'Failed to create society.' });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSite = async (e) => {
    e.preventDefault();
    setLoading(true);
    setFormMsg({ type: '', text: '' });
    try {
      await societyApi.createSite({
        society: siteForm.society,
        name: siteForm.name,
        latitude: parseFloat(siteForm.latitude),
        longitude: parseFloat(siteForm.longitude),
        geofence_radius_m: parseInt(siteForm.geofence_radius_m, 10)
      });
      setFormMsg({ type: 'success', text: 'Site created with active geofence!' });
      setShowCreateSite(false);
      setSiteForm(f => ({ ...f, name: '' }));
      await fetchData();
    } catch (err) {
      setFormMsg({ type: 'error', text: err.response?.data?.error || 'Failed to create site.' });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyWorker = async (workerId, action) => {
    try {
      await workerApi.verify(workerId, action);
      setFormMsg({ type: 'success', text: `Worker ${action === 'approve' ? 'approved' : 'rejected'} successfully.` });
      await fetchData();
    } catch (err) {
      console.error(`Failed to ${action} worker`, err);
      setFormMsg({ type: 'error', text: `Could not ${action} worker. Please try again.` });
    }
  };

  const analyticsData = [
    { month: 'Jan', val: 40, amount: '₹40,000' },
    { month: 'Feb', val: 70, amount: '₹70,000' },
    { month: 'Mar', val: 45, amount: '₹45,000' },
    { month: 'Apr', val: 90, amount: '₹90,000' },
    { month: 'May', val: 65, amount: '₹65,000' },
    { month: 'Jun', val: 85, amount: '₹85,000' }
  ];

  const topAgencies = [
    { name: 'Elite Cleaners Corp', rating: '4.9 / 5.0', cost: '₹2,400', category: 'Housekeeping', status: 'Compliant' },
    { name: 'Society Shine Plumbers', rating: '4.7 / 5.0', cost: '₹1,850', category: 'Maintenance', status: 'Compliant' },
    { name: 'City Secure Guards', rating: '4.8 / 5.0', cost: '₹3,200', category: 'Security', status: 'Renewal Due' }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%', maxWidth: '1440px', margin: '0 auto' }}>
      
      {/* View Tabs Sub-navigation */}
      <PageHeader
        eyebrow="Multi-Society Portfolio"
        title="Director Executive Overview"
        subtitle="Cross-society budget, SLA compliance, monitored geofence sites, and staff clearances."
        actions={
          <>
            {activeTab === 'societies' && (
              <Button variant="primary" icon={Plus} onClick={() => setShowCreateSociety(true)}>
                New Client Society
              </Button>
            )}
            {activeTab === 'sites' && (
              <Button variant="primary" icon={Plus} onClick={() => setShowCreateSite(true)}>
                Add Geofenced Site
              </Button>
            )}
          </>
        }
      />

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          { key: 'overview', label: 'Platform Overview' },
          { key: 'societies', label: `Client Societies (${societies.length})` },
          { key: 'sites', label: `Sites & Geofences (${sites.length})` },
          { key: 'verification', label: `Worker Verification (${pendingWorkers.length})` },
        ]}
      />

      {formMsg.text && (
        <div
          className="ocean-surface"
          role="status"
          style={{
            marginBottom: '20px',
            borderColor: formMsg.type === 'error' ? 'var(--status-danger)' : 'var(--status-success)',
            color: formMsg.type === 'error' ? 'var(--status-danger)' : 'var(--status-success)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          {formMsg.type === 'error' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
          <span>{formMsg.text}</span>
        </div>
      )}

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <>
          <HeroPanel
            front={
              <div>
                <p className="ocean-eyebrow">Platform Budget (YTD)</p>
                <div style={{ margin: '12px 0 16px' }}>
                  <StatNumeral
                    value={stats?.total_revenue ? `₹${stats.total_revenue.toLocaleString()}` : '₹2,480,000'}
                    label="Portfolio Billing Volume"
                    caption="+12.4% vs last quarter · 94.2% staffing utilization"
                    showSunDisc
                  />
                </div>
                <StatusBadge status="present" label="Geofence Compliance 98.6%" />
              </div>
            }
            contextItems={[
              <div key="requests">
                <div style={{ fontSize: '12px', textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.06em' }}>
                  Total Service Requests
                </div>
                <div className="tabular-nums" style={{ fontFamily: 'var(--font-display)', fontSize: '28px', fontWeight: 600, margin: '4px 0' }}>
                  {stats?.total_requests || 142}
                </div>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Across {societies.length || 8} client societies</div>
              </div>,
              <div key="sites">
                <div style={{ fontSize: '12px', textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.06em' }}>
                  Monitored Sites &amp; Clearances
                </div>
                <div className="tabular-nums" style={{ fontFamily: 'var(--font-display)', fontSize: '28px', fontWeight: 600, margin: '4px 0' }}>
                  {sites.length || 14} Sites
                </div>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{pendingWorkers.length} worker clearances pending</div>
              </div>,
            ]}
          />

          <section className="ocean-surface" style={{ marginBottom: '28px' }} aria-label="Property Command Map">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h2 className="ocean-h2">Property Command Map &amp; Active Incidents</h2>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Real-time spatial monitoring</span>
            </div>
            <div style={{ minHeight: '260px', borderRadius: 'var(--radius-md)', overflow: 'hidden', border: '1px solid var(--border-hairline)' }}>
              <IsometricMap requests={[{ id: 99, service: 'Generator Failure', location: 'Tower B', status: 'Active' }]} />
            </div>
          </section>

          <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', marginBottom: '28px' }}>
            <div className="ocean-surface">
              <h2 className="ocean-h2" style={{ marginBottom: '14px' }}>Priority Platform Alerts</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div className="ocean-raised" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px' }}>
                  <div>
                    <strong style={{ display: 'block', fontSize: '14px' }}>Generator Failure</strong>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Tower B Backup System · Palm Heights</span>
                  </div>
                  <StatusBadge status="needs_review" />
                </div>
                <div className="ocean-raised" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px' }}>
                  <div>
                    <strong style={{ display: 'block', fontSize: '14px' }}>Vendor Contract Expiring</strong>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>City Secure Guards (3 days remaining)</span>
                  </div>
                  <StatusBadge status="late" label="Expiring" />
                </div>
              </div>
            </div>

            <div className="ocean-surface">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <h2 className="ocean-h2">Revenue Trends (INR)</h2>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>6-Month</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: '150px', gap: '8px' }}>
                {analyticsData.map((d, i) => (
                  <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, height: '100%', justifyContent: 'flex-end' }}>
                    <span className="tabular-nums" style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '4px' }}>{d.amount}</span>
                    <div
                      style={{
                        width: '100%',
                        maxWidth: '34px',
                        height: `${d.val}%`,
                        background: i % 2 === 0 ? 'var(--coral-500)' : 'var(--ocean-600)',
                        borderRadius: '6px 6px 0 0',
                      }}
                    />
                    <span style={{ fontSize: '12px', marginTop: '6px' }}>{d.month}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section aria-label="Top Performing Partner Agencies">
            <h2 className="ocean-h2" style={{ marginBottom: '14px' }}>Top Performing Partner Agencies</h2>
            <DataTable
              columns={[
                { key: 'name', label: 'Agency Name' },
                { key: 'category', label: 'Category' },
                { key: 'rating', label: 'Operational Rating', numeric: true },
                { key: 'cost', label: 'Cost / Month', numeric: true },
                { key: 'status', label: 'Compliance', render: (v) => <StatusBadge status="present" label={v} /> },
              ]}
              data={topAgencies}
            />
          </section>
        </>
      )}

      {/* TAB 2: CLIENT SOCIETIES */}
      {activeTab === 'societies' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '20px' }}>
          {societies.map((soc) => (
            <section key={soc.id} className="ocean-surface" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '14px' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <StatusBadge status="covered" label={soc.client_type} />
                  <span className="tabular-nums" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{soc.member_count || 0} Members</span>
                </div>
                <h3 className="ocean-h2" style={{ marginBottom: '8px' }}>{soc.name}</h3>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span>{soc.address || 'Address not registered'}</span>
                  {soc.billing_email && <span>{soc.billing_email}</span>}
                  {soc.gstin && <span>GST: {soc.gstin}</span>}
                </div>
              </div>
              <div style={{ paddingTop: '12px', borderTop: '1px solid var(--border-hairline)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <StatusBadge status="present" label="Active" />
                <Button variant="secondary" style={{ minHeight: '34px', padding: '4px 12px', fontSize: '12px' }}>Manage</Button>
              </div>
            </section>
          ))}
        </div>
      )}

      {/* TAB 3: SITES & GEOFENCES */}
      {activeTab === 'sites' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '20px' }}>
          {sites.map((site) => (
            <section key={site.id} className="ocean-surface">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <StatusBadge status="covered" label={site.society_name || 'Society Site'} />
                <span className="tabular-nums" style={{ fontSize: '12px', fontWeight: 500 }}>{site.geofence_radius_m}m Radius</span>
              </div>
              <h3 className="ocean-h2" style={{ marginBottom: '12px' }}>{site.name}</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '12px' }}>
                <div className="ocean-raised" style={{ padding: '8px 12px' }}>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Latitude</div>
                  <strong className="tabular-nums" style={{ fontSize: '13px' }}>{site.latitude}</strong>
                </div>
                <div className="ocean-raised" style={{ padding: '8px 12px' }}>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Longitude</div>
                  <strong className="tabular-nums" style={{ fontSize: '13px' }}>{site.longitude}</strong>
                </div>
              </div>
              <StatusBadge status="present" label="Geofence Active" />
            </section>
          ))}
        </div>
      )}

      {/* TAB 4: WORKER VERIFICATION */}
      {activeTab === 'verification' && (
        <section aria-label="Pending Worker Clearances">
          <h2 className="ocean-h2" style={{ marginBottom: '16px' }}>
            Staff Identity Clearances ({pendingWorkers.length} Pending)
          </h2>
          <DataTable
            columns={[
              { key: 'user', label: 'Worker', render: (_, w) => w.user?.username || `Worker #${w.id}` },
              { key: 'phone', label: 'Phone', render: (_, w) => w.phone || 'N/A' },
              { key: 'created_at', label: 'Created Date', render: (v) => new Date(v || Date.now()).toLocaleDateString() },
              {
                key: 'actions',
                label: 'Clearance Actions',
                render: (_, w) => (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <Button variant="primary" style={{ minHeight: '34px', padding: '4px 12px', fontSize: '12px' }} onClick={() => handleVerifyWorker(w.id, 'approve')}>Approve</Button>
                    <Button variant="destructive" style={{ minHeight: '34px', padding: '4px 12px', fontSize: '12px' }} onClick={() => handleVerifyWorker(w.id, 'reject')}>Reject</Button>
                  </div>
                ),
              },
            ]}
            data={pendingWorkers}
            emptyState={<EmptyState title="All Worker Credentials Verified" description="No workers currently in the clearance queue." />}
          />
        </section>
      )}

      {/* ── CREATE SOCIETY MODAL ── */}
      {showCreateSociety && (
        <div 
          style={{
            position: 'fixed',
            inset: 0,
            background: 'var(--glass-bg)',
            backdropFilter: 'blur(var(--glass-blur))',
            WebkitBackdropFilter: 'blur(var(--glass-blur))',
            zIndex: 'var(--z-modal)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
          onClick={() => setShowCreateSociety(false)}
        >
          <div 
            style={{
              width: '100%',
              maxWidth: '520px',
              background: 'var(--surface-solid)',
              border: '1px solid var(--border-control)',
              borderRadius: 'var(--radius-lg)',
              padding: '24px',
              boxShadow: 'var(--shadow-elevation)'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '800' }}>Create Client Society</h3>
              <Button variant="icon" icon={X} aria-label="Close" onClick={() => setShowCreateSociety(false)} />
            </div>

            <form onSubmit={handleCreateSociety} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <FormField 
                label="Client Society Name"
                required
                placeholder="e.g. Palm Heights Housing Society"
                value={societyForm.name}
                onChange={e => setSocietyForm({ ...societyForm, name: e.target.value })}
              />

              <div>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: '600', marginBottom: '6px' }}>Client Type</label>
                <select
                  value={societyForm.client_type}
                  onChange={e => setSocietyForm({ ...societyForm, client_type: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-control)',
                    background: 'var(--canvas-bg)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                    minHeight: '44px'
                  }}
                >
                  <option value="SOCIETY">Housing Society (Residential)</option>
                  <option value="HOSPITAL">Hospital / Healthcare</option>
                  <option value="OFFICE">Corporate Office / Commercial</option>
                </select>
              </div>

              <FormField 
                label="Registered Address"
                required
                placeholder="Plot 42, Sector 14, Pune"
                value={societyForm.address}
                onChange={e => setSocietyForm({ ...societyForm, address: e.target.value })}
              />

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <FormField 
                  label="Billing Email"
                  type="email"
                  placeholder="accounts@society.com"
                  value={societyForm.billing_email}
                  onChange={e => setSocietyForm({ ...societyForm, billing_email: e.target.value })}
                />
                <FormField 
                  label="GSTIN (Optional)"
                  placeholder="27AAAAA0000A1Z5"
                  value={societyForm.gstin}
                  onChange={e => setSocietyForm({ ...societyForm, gstin: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
                <Button variant="secondary" onClick={() => setShowCreateSociety(false)}>Cancel</Button>
                <Button variant="primary" type="submit" disabled={loading}>
                  {loading ? 'Creating...' : 'Create Society'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── CREATE SITE MODAL ── */}
      {showCreateSite && (
        <div 
          style={{
            position: 'fixed',
            inset: 0,
            background: 'var(--glass-bg)',
            backdropFilter: 'blur(var(--glass-blur))',
            WebkitBackdropFilter: 'blur(var(--glass-blur))',
            zIndex: 'var(--z-modal)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
          onClick={() => setShowCreateSite(false)}
        >
          <div 
            style={{
              width: '100%',
              maxWidth: '520px',
              background: 'var(--surface-solid)',
              border: '1px solid var(--border-control)',
              borderRadius: 'var(--radius-lg)',
              padding: '24px',
              boxShadow: 'var(--shadow-elevation)'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '800' }}>Add Geofenced Site</h3>
              <Button variant="icon" icon={X} aria-label="Close" onClick={() => setShowCreateSite(false)} />
            </div>

            <form onSubmit={handleCreateSite} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: '600', marginBottom: '6px' }}>Target Society</label>
                <select
                  value={siteForm.society}
                  onChange={e => setSiteForm({ ...siteForm, society: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-control)',
                    background: 'var(--canvas-bg)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                    minHeight: '44px'
                  }}
                >
                  {societies.map(s => (
                    <option key={s.id} value={s.id}>{s.name} ({s.client_type})</option>
                  ))}
                </select>
              </div>

              <FormField 
                label="Site / Gate Name"
                required
                placeholder="e.g. Main Gate & Clubhouse"
                value={siteForm.name}
                onChange={e => setSiteForm({ ...siteForm, name: e.target.value })}
              />

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <FormField 
                  label="Latitude"
                  type="number"
                  step="any"
                  required
                  value={siteForm.latitude}
                  onChange={e => setSiteForm({ ...siteForm, latitude: e.target.value })}
                />
                <FormField 
                  label="Longitude"
                  type="number"
                  step="any"
                  required
                  value={siteForm.longitude}
                  onChange={e => setSiteForm({ ...siteForm, longitude: e.target.value })}
                />
              </div>

              <FormField 
                label="Geofence Radius (Meters)"
                type="number"
                min="20"
                max="5000"
                value={siteForm.geofence_radius_m}
                onChange={e => setSiteForm({ ...siteForm, geofence_radius_m: e.target.value })}
              />

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
                <Button variant="secondary" onClick={() => setShowCreateSite(false)}>Cancel</Button>
                <Button variant="primary" type="submit" disabled={loading}>
                  {loading ? 'Saving...' : 'Save Site'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DirectorPortal;
