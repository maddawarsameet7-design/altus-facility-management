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
import { BentoGrid, BentoTile, StatTile, DataTable, FormField, Button, StatusBadge } from './bento';
import './bento/Bento.css';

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
      <div 
        style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          flexWrap: 'wrap', 
          gap: '12px',
          padding: '12px 16px',
          background: 'var(--surface-solid)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {[
            { id: 'overview', label: 'Platform Overview', icon: Activity },
            { id: 'societies', label: `Client Societies (${societies.length})`, icon: Building2 },
            { id: 'sites', label: `Sites & Geofences (${sites.length})`, icon: Globe },
            { id: 'verification', label: `Worker Verification (${pendingWorkers.length})`, icon: UserCheck }
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 16px',
                  borderRadius: 'var(--radius-pill)',
                  border: isActive ? '1px solid var(--border-control)' : '1px solid transparent',
                  background: isActive ? 'var(--canvas-bg)' : 'transparent',
                  color: 'var(--text-primary)',
                  fontWeight: isActive ? '700' : '500',
                  fontSize: '14px',
                  cursor: 'pointer',
                  minHeight: '40px'
                }}
              >
                <Icon size={16} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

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
      </div>

      {formMsg.text && (
        <div 
          style={{
            padding: '12px 16px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-control)',
            background: formMsg.type === 'error' ? 'var(--accent-plum-badge-bg)' : 'var(--surface-solid)',
            color: 'var(--text-primary)',
            fontSize: '14px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          {formMsg.type === 'error' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
          <span>{formMsg.text}</span>
        </div>
      )}

      {/* ── TAB 1: OVERVIEW ── */}
      {activeTab === 'overview' && (
        <BentoGrid>
          {/* Main Financial Hero 6x2 */}
          <BentoTile size="6x2" variant="glass" ariaLabel="Platform Budget YTD">
            <div style={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 10px', borderRadius: 'var(--radius-pill)', background: 'var(--surface-solid)', border: '1px solid var(--border-subtle)', fontSize: '12px', fontWeight: '600' }}>
                    <Building2 size={14} />
                    <span>Platform Budget (YTD)</span>
                  </div>
                  <h2 style={{ fontSize: '36px', fontWeight: '800', marginTop: '12px', letterSpacing: '-0.5px' }}>
                    {stats?.total_revenue ? `₹${stats.total_revenue.toLocaleString()}` : '₹2,480,000'}
                  </h2>
                </div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 12px', borderRadius: 'var(--radius-pill)', border: '1px solid var(--border-control)', background: 'var(--surface-solid)', fontSize: '13px', fontWeight: '700' }}>
                  <ArrowUpRight size={16} />
                  <span>+12.4% vs last quarter</span>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', paddingTop: '16px', borderTop: '1px solid var(--border-subtle)' }}>
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Staffing Utilization</div>
                  <div style={{ fontSize: '18px', fontWeight: '700' }}>94.2%</div>
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Avg Ticket SLA</div>
                  <div style={{ fontSize: '18px', fontWeight: '700' }}>42 mins</div>
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Geofence Compliance</div>
                  <div style={{ fontSize: '18px', fontWeight: '700' }}>98.6%</div>
                </div>
              </div>
            </div>
          </BentoTile>

          {/* Stat Tile: Total Requests (3x1) */}
          <StatTile
            size="3x1"
            title="Total Service Requests"
            value={stats?.total_requests || 142}
            caption="Across all properties"
            icon={Activity}
          />

          {/* Stat Tile: Client Societies (3x1) */}
          <StatTile
            size="3x1"
            title="Client Societies"
            value={societies.length || 8}
            caption="Active managed accounts"
            icon={Building2}
          />

          {/* Stat Tile: Sites & Gates (3x1) */}
          <StatTile
            size="3x1"
            title="Monitored Sites"
            value={sites.length || 14}
            caption="Active geofenced locations"
            icon={Globe}
          />

          {/* Stat Tile: Pending Verifications (3x1) */}
          <StatTile
            size="3x1"
            title="Pending Clearances"
            value={pendingWorkers.length}
            caption="Awaiting director approval"
            icon={ShieldCheck}
          />

          {/* Property Command Map (12x2) */}
          <BentoTile size="12x2" variant="solid" ariaLabel="Property Command Map">
            <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h3 style={{ fontSize: '16px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Building2 size={18} /> Property Command Map & Active Incidents
                </h3>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Real-time spatial monitoring</span>
              </div>
              <div style={{ flex: 1, minHeight: '260px', borderRadius: 'var(--radius-md)', overflow: 'hidden', border: '1px solid var(--border-subtle)' }}>
                <IsometricMap requests={[{ id: 99, service: 'Generator Failure', location: 'Tower B', status: 'Active' }]} />
              </div>
            </div>
          </BentoTile>

          {/* Priority Alerts (6x2) */}
          <BentoTile size="6x2" variant="solid" ariaLabel="Priority Alerts">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <BellRing size={18} /> Priority Platform Alerts
              </h3>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Live triage</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div 
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'space-between', 
                  padding: '12px 14px', 
                  borderRadius: 'var(--radius-md)', 
                  border: '1px solid var(--border-control)',
                  background: 'var(--canvas-bg)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ padding: '6px', borderRadius: 'var(--radius-sm)', background: 'var(--accent-plum-badge-bg)', border: '1px solid var(--border-control)' }}>
                    <AlertTriangle size={18} />
                  </div>
                  <div>
                    <strong style={{ display: 'block', fontSize: '14px' }}>Generator Failure</strong>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Tower B Backup System • Palm Heights</span>
                  </div>
                </div>
                <StatusBadge status="needs_review" />
              </div>

              <div 
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'space-between', 
                  padding: '12px 14px', 
                  borderRadius: 'var(--radius-md)', 
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--canvas-bg)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ padding: '6px', borderRadius: 'var(--radius-sm)', background: 'var(--surface-solid)', border: '1px solid var(--border-subtle)' }}>
                    <FileText size={18} />
                  </div>
                  <div>
                    <strong style={{ display: 'block', fontSize: '14px' }}>Vendor Contract Expiring</strong>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>City Secure Guards (3 days remaining)</span>
                  </div>
                </div>
                <StatusBadge status="late" />
              </div>
            </div>
          </BentoTile>

          {/* Revenue Analytics (6x2) */}
          <BentoTile size="6x2" variant="solid" ariaLabel="Revenue Analytics Chart">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: '700' }}>Revenue Trends (Last 6 Months)</h3>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Values in INR</span>
            </div>
            
            {/* Bento-compliant patterned bar chart with data labels */}
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: '160px', paddingTop: '10px', gap: '8px' }}>
              {analyticsData.map((d, i) => (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, height: '100%', justifyContent: 'flex-end' }}>
                  <span style={{ fontSize: '10px', color: 'var(--text-muted)', marginBottom: '4px', fontWeight: '600' }}>{d.amount}</span>
                  <div 
                    style={{ 
                      width: '100%', 
                      maxWidth: '36px', 
                      height: `${d.val}%`, 
                      background: i % 2 === 0 ? 'var(--text-primary)' : 'var(--text-muted)',
                      borderRadius: '6px 6px 0 0',
                      border: '1px solid var(--border-control)'
                    }} 
                  />
                  <span style={{ fontSize: '12px', fontWeight: '600', marginTop: '6px' }}>{d.month}</span>
                </div>
              ))}
            </div>
          </BentoTile>

          {/* Top Performing Partner Agencies (12x2 Solid Surface) */}
          <BentoTile size="12x2" variant="solid" ariaLabel="Top Performing Partner Agencies">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: '700' }}>Top Performing Partner Agencies</h3>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Audited operational ratings</span>
            </div>
            <DataTable
              headers={['Agency Name', 'Category', 'Operational Rating', 'Cost / Month', 'Compliance Status']}
              rows={topAgencies.map(a => [
                <strong style={{ fontWeight: '700' }}>{a.name}</strong>,
                <span style={{ color: 'var(--text-muted)' }}>{a.category}</span>,
                <span style={{ fontWeight: '600' }}>{a.rating}</span>,
                <span>{a.cost}</span>,
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', padding: '4px 10px', borderRadius: 'var(--radius-pill)', border: '1px solid var(--border-control)', background: 'var(--canvas-bg)' }}>
                  <CheckCircle2 size={12} /> {a.status}
                </span>
              ])}
            />
          </BentoTile>
        </BentoGrid>
      )}

      {/* ── TAB 2: CLIENT SOCIETIES ── */}
      {activeTab === 'societies' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <BentoGrid>
            {societies.map(soc => (
              <BentoTile key={soc.id} size="4x2" variant="solid" ariaLabel={`Society ${soc.name}`}>
                <div style={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                      <span style={{ fontSize: '11px', fontWeight: '700', padding: '3px 8px', borderRadius: 'var(--radius-pill)', border: '1px solid var(--border-control)', background: 'var(--canvas-bg)' }}>
                        {soc.client_type}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: 'var(--text-muted)' }}>
                        <Users size={14} />
                        <span>{soc.member_count || 0} Members</span>
                      </div>
                    </div>
                    <h3 style={{ fontSize: '18px', fontWeight: '700', marginBottom: '8px' }}>{soc.name}</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', color: 'var(--text-muted)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <MapPin size={14} /> <span>{soc.address || 'Address not registered'}</span>
                      </div>
                      {soc.billing_email && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <Mail size={14} /> <span>{soc.billing_email}</span>
                        </div>
                      )}
                      {soc.gstin && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <FileText size={14} /> <span>GST: {soc.gstin}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div style={{ paddingTop: '12px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      ● Active Client Society
                    </span>
                    <Button variant="secondary" size="sm" onClick={() => {}}>Manage</Button>
                  </div>
                </div>
              </BentoTile>
            ))}
          </BentoGrid>
        </div>
      )}

      {/* ── TAB 3: SITES & GEOFENCES ── */}
      {activeTab === 'sites' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <BentoGrid>
            {sites.map(site => (
              <BentoTile key={site.id} size="4x2" variant="solid" ariaLabel={`Site ${site.name}`}>
                <div style={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                      <span style={{ fontSize: '11px', fontWeight: '700', padding: '3px 8px', borderRadius: 'var(--radius-pill)', border: '1px solid var(--border-subtle)', background: 'var(--canvas-bg)' }}>
                        {site.society_name || 'Society Site'}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: '600' }}>
                        <Globe size={14} />
                        <span>{site.geofence_radius_m}m Radius</span>
                      </div>
                    </div>
                    <h3 style={{ fontSize: '18px', fontWeight: '700', marginBottom: '8px' }}>{site.name}</h3>
                    
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', margin: '8px 0' }}>
                      <div style={{ padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', background: 'var(--canvas-bg)' }}>
                        <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Latitude</div>
                        <strong style={{ fontSize: '13px' }}>{site.latitude}</strong>
                      </div>
                      <div style={{ padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', background: 'var(--canvas-bg)' }}>
                        <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Longitude</div>
                        <strong style={{ fontSize: '13px' }}>{site.longitude}</strong>
                      </div>
                    </div>
                  </div>

                  <div style={{ paddingTop: '10px', borderTop: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}>
                    <CheckCircle2 size={14} />
                    <span>Geofence Clock-in Enforcement Active</span>
                  </div>
                </div>
              </BentoTile>
            ))}
          </BentoGrid>
        </div>
      )}

      {/* ── TAB 4: WORKER VERIFICATION ── */}
      {activeTab === 'verification' && (
        <BentoTile size="12x2" variant="solid" ariaLabel="Pending Worker Clearances">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={18} /> Staff Identity Clearances & Verification Queue
            </h3>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{pendingWorkers.length} Pending Actions</span>
          </div>

          {pendingWorkers.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
              <UserCheck size={36} style={{ margin: '0 auto 12px', opacity: 0.5 }} />
              <p style={{ fontSize: '15px', fontWeight: '600' }}>All worker credentials verified</p>
              <p style={{ fontSize: '13px' }}>No workers currently in the clearance queue.</p>
            </div>
          ) : (
            <DataTable
              headers={['Worker', 'Phone', 'Created Date', 'ID Proof', 'Clearance Actions']}
              rows={pendingWorkers.map(w => [
                <strong>{w.user?.username || `Worker #${w.id}`}</strong>,
                <span>{w.phone || 'N/A'}</span>,
                <span style={{ color: 'var(--text-muted)' }}>{new Date(w.created_at || Date.now()).toLocaleDateString()}</span>,
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', padding: '2px 8px', borderRadius: 'var(--radius-pill)', border: '1px solid var(--border-subtle)', background: 'var(--canvas-bg)' }}>
                  <FileText size={12} /> ID_Proof.pdf
                </span>,
                <div style={{ display: 'flex', gap: '8px' }}>
                  <Button variant="primary" size="sm" onClick={() => handleVerifyWorker(w.id, 'approve')}>Approve</Button>
                  <Button variant="destructive" size="sm" onClick={() => handleVerifyWorker(w.id, 'reject')}>Reject</Button>
                </div>
              ])}
            />
          )}
        </BentoTile>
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
