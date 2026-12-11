import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  CheckSquare,
  Eye,
  FileText,
  GitPullRequest,
  Lock,
  LogOut,
  MessageSquare,
  Receipt,
  Shield,
  Sliders,
  TrendingUp,
  UserCircle,
  Users,
  Wallet,
} from 'lucide-react';
import api from './api/client';
import LoginPage from './pages/LoginPage';
import TaskInboxPanel from './components/TaskInboxPanel';
import AdminSuitePanel from './components/AdminSuitePanel';
import StaffChatPanel from './components/StaffChatPanel';
import ChangeRequestsPanel from './components/ChangeRequestsPanel';

const NAV_ITEMS = [
  { id: 'exec', label: 'Executive Overview', icon: TrendingUp, cap: 'contracts.view' },
  { id: 'tasks', label: 'My Work & Tasks', icon: CheckSquare, cap: 'tasks.view' },
  { id: 'chat', label: 'Staff Chat', icon: MessageSquare, cap: 'chat.use' },
  { id: 'ops', label: 'Ops Control Room', icon: Activity, cap: 'roster.view' },
  { id: 'workers', label: 'Workers Pipeline', icon: Users, cap: 'workers.view_masked' },
  { id: 'clients', label: 'Clients & Contracts', icon: Building2, cap: 'contracts.view' },
  { id: 'invoices', label: 'Invoices & Approvals', icon: Receipt, cap: 'invoices.view' },
  { id: 'payroll', label: 'Payroll Runs', icon: Wallet, cap: 'payroll.view' },
  { id: 'admin_suite', label: 'Governance & Risk', icon: Sliders, cap: 'staff.manage' },
  { id: 'change_requests', label: 'Change Requests', icon: GitPullRequest, cap: 'change_requests.view' },
  { id: 'audit', label: 'Audit Log', icon: FileText, cap: 'audit.view_all' },
  { id: 'staff', label: 'Staff & Break-Glass', icon: Shield, cap: 'staff.manage' },
  { id: 'health', label: 'System Health', icon: Lock, cap: 'system.view' },
  { id: 'profile', label: 'My Profile', icon: UserCircle, cap: null },
];

function getInitials(user) {
  const name = (user?.full_name || user?.username || 'A').trim();
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      const raw = sessionStorage.getItem('altsan_console_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [tab, setTab] = useState('ops');
  const [theme, setTheme] = useState(() => document.documentElement.getAttribute('data-theme') || 'light');
  const [error, setError] = useState('');
  const [opsData, setOpsData] = useState(null);
  const [workers, setWorkers] = useState([]);
  const [clients, setClients] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [execData, setExecData] = useState(null);
  const [payrollRuns, setPayrollRuns] = useState([]);
  const [payrollModal, setPayrollModal] = useState(false);
  const [newPayroll, setNewPayroll] = useState({ period_start: '', period_end: '' });
  const [auditLogs, setAuditLogs] = useState([]);
  const [staffUsers, setStaffUsers] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [breakGlassGrants, setBreakGlassGrants] = useState([]);
  const [health, setHealth] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [revealModal, setRevealModal] = useState(null);
  const [revealReason, setRevealReason] = useState('');
  const [revealedResult, setRevealedResult] = useState(null);
  const [createStaffModal, setCreateStaffModal] = useState(false);
  const [issuedEnrollToken, setIssuedEnrollToken] = useState('');
  const [newStaff, setNewStaff] = useState({
    email: '',
    full_name: '',
    staff_role: 'OPS_MANAGER',
    department: 'Operations',
    password: '',
  });
  const [invoiceModal, setInvoiceModal] = useState(false);
  const [newInvoice, setNewInvoice] = useState({
    society_id: '',
    invoice_number: '',
    period_start: '',
    period_end: '',
    po_number: '',
    subtotal: '',
    gst_amount: '',
    total_amount: '',
  });
  const [breakGlassModal, setBreakGlassModal] = useState(false);
  const [newBreakGlass, setNewBreakGlass] = useState({
    grantee_id: '',
    granted_role: 'TECH_ADMIN',
    duration_hours: 2,
    reason: '',
  });
  const [clientModal, setClientModal] = useState(false);
  const [newClient, setNewClient] = useState({
    name: '',
    client_type: 'OFFICE',
    billing_email: '',
    site_name: '',
    site_address: '',
  });
  const [siteModal, setSiteModal] = useState(false);
  const [newSite, setNewSite] = useState({
    society_id: '',
    name: '',
    address: '',
    lat: '',
    lng: '',
    geofence_radius_meters: 150,
  });
  const [editContractModal, setEditContractModal] = useState(null);
  const [contractForm, setContractForm] = useState({
    contract_status: 'ACTIVE',
    renewal_date: '',
    rate_card_notes: '',
  });
  const [inviteAdminModal, setInviteAdminModal] = useState(null);
  const [inviteForm, setInviteForm] = useState({
    email: '',
    full_name: '',
    role: 'CLIENT_ADMIN',
    password: '',
  });
  const [expiringOnly, setExpiringOnly] = useState(false);
  const [loginCodeModal, setLoginCodeModal] = useState(null);
  const [loginCodeReason, setLoginCodeReason] = useState('');
  const [issuedCodeResult, setIssuedCodeResult] = useState(null);
  const [exportAuditModal, setExportAuditModal] = useState(false);
  const [exportAuditReason, setExportAuditReason] = useState('');

  useEffect(() => {
    const onExpire = () => setUser(null);
    window.addEventListener('console-session-expired', onExpire);
    return () => window.removeEventListener('console-session-expired', onExpire);
  }, []);

  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (!item.cap) return true;
    const caps = user?.capabilities;
    if (!Array.isArray(caps)) return true;
    return caps.includes(item.cap);
  });

  useEffect(() => {
    if (!user) return;
    api.get('/staff/me/').then(({ data }) => {
      sessionStorage.setItem('altsan_console_user', JSON.stringify(data));
      setUser(data);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    if (!visibleNavItems.some((n) => n.id === tab) && visibleNavItems.length > 0) {
      setTab(visibleNavItems[0].id);
      return;
    }
    loadTab(tab);
  }, [user, tab]);

  async function loadTab(activeTab) {
    setError('');
    try {
      if (activeTab === 'exec') {
        const { data } = await api.get('/staff/executive/overview/');
        setExecData(data);
      } else if (activeTab === 'ops') {
        const { data } = await api.get('/staff/ops/control-room/');
        setOpsData(data);
      } else if (activeTab === 'workers') {
        const url = expiringOnly ? '/staff/workers/?expiring_days=30' : '/staff/workers/';
        const { data } = await api.get(url);
        setWorkers(data.results || []);
      } else if (activeTab === 'clients') {
        const { data } = await api.get('/staff/clients/');
        setClients(data.results || []);
      } else if (activeTab === 'invoices') {
        const [invRes, cliRes] = await Promise.all([
          api.get('/staff/invoices/'),
          api.get('/staff/clients/'),
        ]);
        setInvoices(invRes.data.results || []);
        setClients(cliRes.data.results || []);
      } else if (activeTab === 'payroll') {
        const { data } = await api.get('/staff/payroll/');
        setPayrollRuns(data.results || []);
      } else if (activeTab === 'audit') {
        const { data } = await api.get('/staff/audit-logs/');
        setAuditLogs(data.results || []);
      } else if (activeTab === 'staff') {
        const [uRes, sRes, bgRes] = await Promise.all([
          api.get('/staff/users/'),
          api.get('/staff/auth/sessions/'),
          api.get('/staff/break-glass/'),
        ]);
        setStaffUsers(uRes.data.results || []);
        setSessions(sRes.data.results || []);
        setBreakGlassGrants(bgRes.data.results || []);
      } else if (activeTab === 'health') {
        const { data } = await api.get('/staff/system/health/');
        setHealth(data);
      } else if (activeTab === 'profile') {
        const [meRes, sessRes] = await Promise.all([
          api.get('/staff/me/'),
          api.get('/staff/auth/sessions/'),
        ]);
        setProfileData(meRes.data);
        setSessions(sessRes.data.results || []);
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'You do not have capability for this module.');
    }
  }

  function handleAuthenticated(data) {
    sessionStorage.setItem('altsan_console_access', data.access);
    sessionStorage.setItem('altsan_console_user', JSON.stringify(data.user));
    setUser(data.user);
  }

  async function handleLogout() {
    try {
      await api.post('/staff/auth/sessions/revoke-all/', {});
    } catch {
      // ignore on logout
    }
    sessionStorage.removeItem('altsan_console_access');
    sessionStorage.removeItem('altsan_console_user');
    setUser(null);
  }

  async function submitReveal(e) {
    e.preventDefault();
    if (!revealModal) return;
    setError('');
    try {
      const { data } = await api.post(`/staff/workers/${revealModal.workerId}/reveal/`, {
        field: revealModal.field,
        reason: revealReason,
      });
      setRevealedResult(data);
      setRevealReason('');
    } catch (err) {
      setError(err.response?.data?.detail || 'Reveal failed.');
    }
  }

  async function handleVerifyWorker(workerId, verification_status) {
    setError('');
    try {
      await api.post(`/staff/workers/${workerId}/verify/`, { verification_status });
      loadTab('workers');
    } catch (err) {
      setError(err.response?.data?.detail || 'Verification update failed.');
    }
  }

  async function handleCreateStaff(e) {
    e.preventDefault();
    setError('');
    try {
      const { data } = await api.post('/staff/users/', newStaff);
      setCreateStaffModal(false);
      setIssuedEnrollToken(data.enrollment_token ? `${newStaff.email} -> ${data.enrollment_token}` : '');
      setNewStaff({
        email: '',
        full_name: '',
        staff_role: 'OPS_MANAGER',
        department: 'Operations',
        password: '',
      });
      loadTab('staff');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create staff user.');
    }
  }

  async function handleReissueEnrollToken(userId, email) {
    setError('');
    try {
      const { data } = await api.post(`/staff/users/${userId}/reissue-enrollment/`, {});
      setIssuedEnrollToken(`${email} -> ${data.enrollment_token}`);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to reissue enrollment token.');
    }
  }

  async function handleDisableStaff(userId) {
    setError('');
    try {
      await api.post(`/staff/users/${userId}/disable/`, {});
      loadTab('staff');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to disable staff user.');
    }
  }

  async function handlePrepareInvoice(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/staff/invoices/', newInvoice);
      setInvoiceModal(false);
      setNewInvoice({
        society_id: '',
        invoice_number: '',
        period_start: '',
        period_end: '',
        po_number: '',
        subtotal: '',
        gst_amount: '',
        total_amount: '',
      });
      loadTab('invoices');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to prepare invoice.');
    }
  }

  async function handleApproveInvoice(invoiceId) {
    setError('');
    try {
      await api.post(`/staff/invoices/${invoiceId}/approve/`, {});
      loadTab('invoices');
    } catch (err) {
      setError(err.response?.data?.detail || 'Invoice approval failed.');
    }
  }

  async function handleGrantBreakGlass(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/staff/break-glass/', newBreakGlass);
      setBreakGlassModal(false);
      setNewBreakGlass({ grantee_id: '', granted_role: 'TECH_ADMIN', duration_hours: 2, reason: '' });
      loadTab('staff');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to grant break-glass access.');
    }
  }

  async function handleRevokeBreakGlass(grantId) {
    setError('');
    try {
      await api.post(`/staff/break-glass/${grantId}/revoke/`, {});
      loadTab('staff');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to revoke break-glass grant.');
    }
  }

  async function handleOnboardClient(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/staff/clients/', newClient);
      setClientModal(false);
      setNewClient({ name: '', client_type: 'OFFICE', billing_email: '', site_name: '', site_address: '' });
      loadTab('clients');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to onboard client.');
    }
  }

  async function handleCreateSite(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/staff/sites/', newSite);
      setSiteModal(false);
      setNewSite({ society_id: '', name: '', address: '', lat: '', lng: '', geofence_radius_meters: 150 });
      loadTab('clients');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to add site.');
    }
  }

  async function handleSaveContract(e) {
    e.preventDefault();
    if (!editContractModal) return;
    setError('');
    try {
      await api.patch(`/staff/clients/${editContractModal.id}/contract/`, {
        contract_status: contractForm.contract_status,
        renewal_date: contractForm.renewal_date || null,
        rate_card: { notes: contractForm.rate_card_notes },
      });
      setEditContractModal(null);
      loadTab('clients');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update contract.');
    }
  }

  async function handleInviteClientAdmin(e) {
    e.preventDefault();
    if (!inviteAdminModal) return;
    setError('');
    try {
      await api.post(`/staff/clients/${inviteAdminModal.id}/invite-admin/`, inviteForm);
      setInviteAdminModal(null);
      setInviteForm({ email: '', full_name: '', role: 'CLIENT_ADMIN', password: '' });
      loadTab('clients');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to invite client admin.');
    }
  }

  async function handleApproveWorkerDevice(workerId) {
    setError('');
    try {
      await api.post(`/staff/workers/${workerId}/device-approval/`, { approved: true });
      loadTab('workers');
    } catch (err) {
      setError(err.response?.data?.detail || 'Device approval failed.');
    }
  }

  async function handleRevokeWorkerSessions(workerId) {
    setError('');
    try {
      await api.post(`/staff/workers/${workerId}/revoke-sessions/`, {});
      loadTab('workers');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to revoke worker sessions.');
    }
  }

  async function handleIssueWorkerCode(e) {
    e.preventDefault();
    if (!loginCodeModal) return;
    setError('');
    try {
      const { data } = await api.post(`/staff/workers/${loginCodeModal.id}/issue-login-code/`, {
        reason: loginCodeReason,
      });
      setIssuedCodeResult(data);
      setLoginCodeReason('');
    } catch (err) {
      setError(err.response?.data?.detail || err.response?.data?.error || 'Failed to issue login code.');
    }
  }

  async function handleMarkAccessReviewed(userId) {
    setError('');
    try {
      await api.post('/staff/access-review/', { user_id: userId });
      loadTab('staff');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to mark access reviewed.');
    }
  }

  async function handleRevokeStaffSessions(userId) {
    setError('');
    try {
      await api.post('/staff/auth/sessions/revoke-all/', { user_id: userId });
      loadTab('staff');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to revoke sessions.');
    }
  }

  async function handleExportAuditLogs(e) {
    e.preventDefault();
    setError('');
    try {
      const { data } = await api.post('/staff/audit-logs/export/', { reason: exportAuditReason });
      const blob = new Blob([JSON.stringify(data.results || [], null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `altsan-audit-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setExportAuditModal(false);
      setExportAuditReason('');
      loadTab('audit');
    } catch (err) {
      setError(err.response?.data?.detail || 'Audit export failed.');
    }
  }

  async function handlePreparePayroll(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/staff/payroll/', newPayroll);
      setPayrollModal(false);
      setNewPayroll({ period_start: '', period_end: '' });
      loadTab('payroll');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to prepare payroll run.');
    }
  }

  async function handleApprovePayroll(runId) {
    setError('');
    try {
      await api.post(`/staff/payroll/${runId}/approve/`, {});
      loadTab('payroll');
    } catch (err) {
      setError(err.response?.data?.detail || 'Payroll approval failed.');
    }
  }

  if (!user) {
    return <LoginPage onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="console-shell">
      <aside className="console-sidebar">
        <div className="console-brand">
          Altsan Console
          <span>Internal Staff Portal</span>
        </div>

        <button
          type="button"
          className="card"
          onClick={() => setTab('profile')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: 10,
            marginBottom: 0,
            cursor: 'pointer',
            textAlign: 'left',
            width: '100%',
          }}
        >
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: '9999px',
              background: 'var(--selected-bg)',
              color: 'var(--selected-text)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 600,
              fontSize: 13,
              flexShrink: 0,
            }}
          >
            {getInitials(user)}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user.full_name || user.username}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {user.effective_staff_role}
            </div>
          </div>
        </button>

        <nav className="console-nav" aria-label="Console Navigation">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`console-nav-btn ${tab === item.id ? 'active' : ''}`}
                onClick={() => setTab(item.id)}
              >
                <Icon size={16} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div style={{ marginTop: 'auto', display: 'grid', gap: 8 }}>
          <button
            type="button"
            className="btn"
            style={{ width: '100%' }}
            onClick={() => {
              const next = theme === 'dark' ? 'light' : 'dark';
              setTheme(next);
              document.documentElement.setAttribute('data-theme', next);
            }}
          >
            {theme === 'dark' ? 'Light Theme' : 'Dark Theme'}
          </button>
          <button type="button" className="btn" style={{ width: '100%' }} onClick={handleLogout}>
            <LogOut size={15} />
            <span>Sign out & Revoke</span>
          </button>
        </div>
      </aside>

      <main className="console-main">
        <div className="console-header">
          <h1 className="console-title">
            {NAV_ITEMS.find((n) => n.id === tab)?.label}
          </h1>
          <button type="button" className="btn" onClick={() => loadTab(tab)}>
            Refresh
          </button>
        </div>

        {error && (
          <div role="alert" className="card" style={{ borderColor: 'var(--status-danger)', color: 'var(--status-danger)' }}>
            <AlertTriangle size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            {error}
          </div>
        )}

        {tab === 'tasks' && <TaskInboxPanel user={user} />}
        {tab === 'chat' && <StaffChatPanel />}
        {tab === 'admin_suite' && <AdminSuitePanel />}
        {tab === 'change_requests' && <ChangeRequestsPanel user={user} />}

        {tab === 'exec' && execData && (
          <>
            <div className="console-grid-4">
              <div className="card">
                <div className="kpi-label">Active Clients</div>
                <div className="kpi-value">{execData.portfolio.total_active_clients}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                  Society {execData.portfolio.clients_by_type.SOCIETY} · Hospital {execData.portfolio.clients_by_type.HOSPITAL} · Office {execData.portfolio.clients_by_type.OFFICE}
                </div>
              </div>
              <div className="card">
                <div className="kpi-label">Paid Revenue</div>
                <div className="kpi-value">₹{execData.revenue.paid_total}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                  Issued ₹{execData.revenue.issued_total} · Draft ₹{execData.revenue.draft_total}
                </div>
              </div>
              <div className="card">
                <div className="kpi-label">Verified Workforce</div>
                <div className="kpi-value">{execData.operations.verified_workers} / {execData.operations.total_workers}</div>
              </div>
              <div className="card">
                <div className="kpi-label">SLA Compliance</div>
                <div className="kpi-value">{execData.operations.sla_compliance_pct}%</div>
              </div>
            </div>

            <div className="card table-wrap">
              <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>Contracts Due for Renewal (Next 60 Days)</h2>
              <table>
                <thead>
                  <tr>
                    <th>Client</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Renewal Date</th>
                  </tr>
                </thead>
                <tbody>
                  {execData.renewals_due_60d.length === 0 ? (
                    <tr><td colSpan={4}>No renewals due in the next 60 days.</td></tr>
                  ) : (
                    execData.renewals_due_60d.map((r) => (
                      <tr key={r.id}>
                        <td>{r.name}</td>
                        <td><span className="badge">{r.client_type}</span></td>
                        <td><span className="badge badge-warning">{r.contract_status}</span></td>
                        <td>{r.renewal_date || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === 'ops' && opsData && (
          <>
            <div className="console-grid-4">
              <div className="card">
                <div className="kpi-label">Slots Today</div>
                <div className="kpi-value">{opsData.summary.total_slots_today}</div>
              </div>
              <div className="card">
                <div className="kpi-label">Critical Unfilled</div>
                <div className="kpi-value" style={{ color: 'var(--status-danger)' }}>
                  {opsData.summary.critical_unfilled_count}
                </div>
              </div>
              <div className="card">
                <div className="kpi-label">Open Replacements</div>
                <div className="kpi-value">{opsData.summary.open_replacements_count}</div>
              </div>
              <div className="card">
                <div className="kpi-label">Open Incidents</div>
                <div className="kpi-value">{opsData.summary.open_complaints_count}</div>
              </div>
            </div>

            <div className="card table-wrap">
              <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>Critical Unfilled Posts</h2>
              <table>
                <thead>
                  <tr>
                    <th>Client</th>
                    <th>Site</th>
                    <th>Post</th>
                    <th>Shift</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {opsData.critical_unfilled.length === 0 ? (
                    <tr><td colSpan={5}>No critical unfilled posts today.</td></tr>
                  ) : (
                    opsData.critical_unfilled.map((row) => (
                      <tr key={row.id}>
                        <td>{row.society_name}</td>
                        <td>{row.site_name}</td>
                        <td>{row.post_name}</td>
                        <td>{row.shift_name}</td>
                        <td><span className="badge badge-danger"><AlertTriangle size={12} /> {row.status}</span></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === 'workers' && (
          <div className="card table-wrap">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 'var(--text-h2)' }}>Workers Pipeline</h2>
              <button
                type="button"
                className={`btn ${expiringOnly ? 'btn-primary' : ''}`}
                onClick={() => {
                  const next = !expiringOnly;
                  setExpiringOnly(next);
                  const url = next ? '/staff/workers/?expiring_days=30' : '/staff/workers/';
                  api.get(url).then(({ data }) => setWorkers(data.results || [])).catch(() => {});
                }}
              >
                {expiringOnly ? 'Showing Expiring IDs (30d)' : 'Filter Expiring IDs (30d)'}
              </button>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Pipeline</th>
                  <th>Verification</th>
                  <th>Phone (Masked)</th>
                  <th>Bank (Masked)</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {workers.map((w) => (
                  <tr key={w.id}>
                    <td>{w.full_name || w.username}</td>
                    <td><span className="badge">{w.pipeline_status}</span></td>
                    <td>
                      <span className={`badge ${w.verification_status === 'VERIFIED' ? 'badge-success' : 'badge-warning'}`}>
                        {w.verification_status === 'VERIFIED' ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
                        {w.verification_status}
                      </span>
                    </td>
                    <td>{w.phone_masked || '—'}</td>
                    <td>{w.bank_account_masked || '—'}</td>
                    <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setRevealedResult(null);
                          setRevealModal({ workerId: w.id, field: 'phone', name: w.full_name || w.username });
                        }}
                      >
                        <Eye size={14} /> Reveal Phone
                      </button>
                      {(user.capabilities || []).includes('workers.verify') && (
                        <>
                          {w.verification_status !== 'VERIFIED' && (
                            <>
                              <button type="button" className="btn btn-primary" onClick={() => handleVerifyWorker(w.id, 'VERIFIED')}>
                                Verify
                              </button>
                              <button type="button" className="btn" onClick={() => handleVerifyWorker(w.id, 'REJECTED')}>
                                Reject
                              </button>
                            </>
                          )}
                          {!w.new_device_approved && (
                            <button type="button" className="btn" onClick={() => handleApproveWorkerDevice(w.id)}>
                              Approve Device
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn"
                            onClick={() => {
                              setIssuedCodeResult(null);
                              setLoginCodeModal({ id: w.id, name: w.full_name || w.username });
                            }}
                          >
                            Login Code
                          </button>
                          <button type="button" className="btn" onClick={() => handleRevokeWorkerSessions(w.id)}>
                            Revoke Sessions
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'clients' && (
          <div className="card table-wrap">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 'var(--text-h2)' }}>Clients & Contracts</h2>
              {(user.capabilities || []).includes('contracts.edit') && (
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn" onClick={() => setSiteModal(true)}>
                    + Add Site
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => setClientModal(true)}>
                    + Onboard Client
                  </button>
                </div>
              )}
            </div>
            <table>
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Type</th>
                  <th>Contract Status</th>
                  <th>Renewal Date</th>
                  <th>Sites</th>
                  <th>Posts</th>
                  {(user.capabilities || []).includes('contracts.edit') && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {clients.map((c) => (
                  <tr key={c.id}>
                    <td>{c.name}</td>
                    <td><span className="badge">{c.client_type}</span></td>
                    <td><span className="badge badge-info">{c.contract_status}</span></td>
                    <td>{c.renewal_date || '—'}</td>
                    <td>{c.site_count}</td>
                    <td>{c.post_count}</td>
                    {(user.capabilities || []).includes('contracts.edit') && (
                      <td style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            setContractForm({
                              contract_status: c.contract_status || 'ACTIVE',
                              renewal_date: c.renewal_date || '',
                              rate_card_notes: c.rate_card?.notes || '',
                            });
                            setEditContractModal(c);
                          }}
                        >
                          Edit Contract
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => {
                            setInviteForm({
                              email: '',
                              full_name: '',
                              role: c.client_type === 'SOCIETY' ? 'CHAIRMAN' : 'CLIENT_ADMIN',
                              password: '',
                            });
                            setInviteAdminModal(c);
                          }}
                        >
                          Invite Admin
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'invoices' && (
          <div className="card table-wrap">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 'var(--text-h2)' }}>Invoices (Maker / Approver)</h2>
              {(user.capabilities || []).includes('invoices.prepare') && (
                <button type="button" className="btn btn-primary" onClick={() => setInvoiceModal(true)}>
                  + Prepare Draft Invoice
                </button>
              )}
            </div>
            <table>
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Client</th>
                  <th>Period</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Prepared By</th>
                  <th>Approved By</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {invoices.length === 0 ? (
                  <tr><td colSpan={8}>No invoices found.</td></tr>
                ) : (
                  invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td>{inv.invoice_number}</td>
                      <td>{inv.society_name}</td>
                      <td>{inv.period_start} → {inv.period_end}</td>
                      <td>₹{inv.total_amount}</td>
                      <td>
                        <span className={`badge ${inv.status === 'ISSUED' || inv.status === 'PAID' ? 'badge-success' : 'badge-warning'}`}>
                          {inv.status}
                        </span>
                      </td>
                      <td>{inv.prepared_by || '—'}</td>
                      <td>{inv.approved_by || '—'}</td>
                      <td>
                        {inv.status === 'DRAFT' && (user.capabilities || []).includes('invoices.approve') && (
                          <button type="button" className="btn btn-primary" onClick={() => handleApproveInvoice(inv.id)}>
                            Approve & Issue
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'payroll' && (
          <div className="card table-wrap">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 'var(--text-h2)' }}>Payroll Runs (Maker / Approver)</h2>
              {(user.capabilities || []).includes('payroll.prepare') && (
                <button type="button" className="btn btn-primary" onClick={() => setPayrollModal(true)}>
                  + Prepare Payroll Run
                </button>
              )}
            </div>
            <table>
              <thead>
                <tr>
                  <th>Period</th>
                  <th>Workers</th>
                  <th>Total Gross</th>
                  <th>Status</th>
                  <th>Prepared By</th>
                  <th>Approved By</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {payrollRuns.length === 0 ? (
                  <tr><td colSpan={7}>No payroll runs yet.</td></tr>
                ) : (
                  payrollRuns.map((pr) => (
                    <tr key={pr.id}>
                      <td>{pr.period_start} → {pr.period_end}</td>
                      <td>{pr.worker_count}</td>
                      <td>₹{pr.total_gross_amount}</td>
                      <td>
                        <span className={`badge ${pr.status === 'APPROVED' || pr.status === 'PAID' ? 'badge-success' : 'badge-warning'}`}>
                          {pr.status}
                        </span>
                      </td>
                      <td>{pr.prepared_by || '—'}</td>
                      <td>{pr.approved_by || '—'}</td>
                      <td>
                        {pr.status === 'DRAFT' && (user.capabilities || []).includes('payroll.approve') && (
                          <button type="button" className="btn btn-primary" onClick={() => handleApprovePayroll(pr.id)}>
                            Approve Run
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'audit' && (
          <div className="card table-wrap">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 'var(--text-h2)' }}>Immutable Audit Log</h2>
              {(user.capabilities || []).includes('audit.export') && (
                <button type="button" className="btn btn-primary" onClick={() => setExportAuditModal(true)}>
                  Export Audit Log
                </button>
              )}
            </div>
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Category</th>
                  <th>Action</th>
                  <th>Actor</th>
                  <th>Object</th>
                  <th>Reason</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((a) => (
                  <tr key={a.id}>
                    <td>{new Date(a.created_at).toLocaleString()}</td>
                    <td><span className="badge">{a.category}</span></td>
                    <td>{a.action}</td>
                    <td>{a.actor_username || 'system'}</td>
                    <td>{a.object_type} {a.object_id}</td>
                    <td>{a.reason || '—'}</td>
                    <td>{a.ip_address || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'staff' && (
          <>
            <div className="card table-wrap">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h2 style={{ margin: 0, fontSize: 'var(--text-h2)' }}>Staff Accounts</h2>
                <button type="button" className="btn btn-primary" onClick={() => setCreateStaffModal(true)}>
                  + New Staff User
                </button>
              </div>
              {issuedEnrollToken && (
                <div className="badge badge-warning" style={{ marginBottom: 12, padding: '8px 12px', borderRadius: 6, width: '100%', justifyContent: 'space-between' }}>
                  <span>One-Time 24h MFA Enrollment Token: <code>{issuedEnrollToken}</code></span>
                  <button type="button" className="btn" onClick={() => setIssuedEnrollToken('')}>Dismiss</button>
                </div>
              )}
              <table>
                <thead>
                  <tr>
                    <th>Username</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>MFA</th>
                    <th>Last Review</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {staffUsers.map((s) => (
                    <tr key={s.id}>
                      <td>{s.username}</td>
                      <td>{s.email}</td>
                      <td><span className="badge badge-info">{s.staff_role}</span></td>
                      <td>
                        <span className={`badge ${s.status === 'ACTIVE' ? 'badge-success' : 'badge-danger'}`}>
                          {s.status}
                        </span>
                      </td>
                      <td>{s.mfa_enrolled ? 'Enrolled' : 'Pending'}</td>
                      <td>{s.last_access_review_at ? new Date(s.last_access_review_at).toLocaleDateString() : 'Never'}</td>
                      <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {s.status === 'ACTIVE' && (
                          <>
                            {!s.mfa_enrolled && (
                              <button type="button" className="btn" onClick={() => handleReissueEnrollToken(s.id, s.email)}>
                                Issue MFA Token
                              </button>
                            )}
                            <button type="button" className="btn" onClick={() => handleMarkAccessReviewed(s.id)}>
                              Mark Reviewed
                            </button>
                            <button type="button" className="btn" onClick={() => handleRevokeStaffSessions(s.id)}>
                              Revoke Sessions
                            </button>
                          </>
                        )}
                        {s.status === 'ACTIVE' && s.id !== user.id && (
                          <button type="button" className="btn" onClick={() => handleDisableStaff(s.id)}>
                            Disable
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="card table-wrap">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h2 style={{ margin: 0, fontSize: 'var(--text-h2)' }}>Break-Glass Grants (Max 4h)</h2>
                <button type="button" className="btn" onClick={() => setBreakGlassModal(true)}>
                  + Grant Break-Glass
                </button>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Grantee</th>
                    <th>Elevated Role</th>
                    <th>Granted By</th>
                    <th>Expires</th>
                    <th>Reason</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {breakGlassGrants.length === 0 ? (
                    <tr><td colSpan={6}>No break-glass grants recorded.</td></tr>
                  ) : (
                    breakGlassGrants.map((g) => (
                      <tr key={g.id}>
                        <td>{g.grantee_username}</td>
                        <td><span className="badge badge-warning">{g.granted_role}</span></td>
                        <td>{g.granted_by_username}</td>
                        <td>{new Date(g.expires_at).toLocaleString()}</td>
                        <td>{g.reason}</td>
                        <td>
                          {!g.revoked_at ? (
                            <button type="button" className="btn" onClick={() => handleRevokeBreakGlass(g.id)}>
                              Revoke
                            </button>
                          ) : (
                            <span className="badge">Revoked</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="card table-wrap">
              <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>Active Staff Sessions</h2>
              <table>
                <thead>
                  <tr>
                    <th>User</th>
                    <th>IP</th>
                    <th>Last Seen</th>
                    <th>Expires</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((sess) => (
                    <tr key={sess.id}>
                      <td>{sess.username}</td>
                      <td>{sess.ip_address || '—'}</td>
                      <td>{new Date(sess.last_seen_at).toLocaleString()}</td>
                      <td>{new Date(sess.expires_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === 'health' && health && (
          <div className="console-grid-4">
            <div className="card">
              <div className="kpi-label">Database</div>
              <div className="kpi-value">{health.db_ok ? 'Healthy' : 'Error'}</div>
            </div>
            <div className="card">
              <div className="kpi-label">Active Sessions</div>
              <div className="kpi-value">{health.active_staff_sessions}</div>
            </div>
            <div className="card">
              <div className="kpi-label">Failed Logins (24h)</div>
              <div className="kpi-value">{health.failed_staff_logins_24h}</div>
            </div>
            <div className="card">
              <div className="kpi-label">Break-Glass Active</div>
              <div className="kpi-value">{health.active_break_glass_grants}</div>
            </div>
          </div>
        )}

        {tab === 'profile' && profileData && (
          <>
            <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: '9999px',
                  background: 'var(--selected-bg)',
                  color: 'var(--selected-text)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 600,
                  fontSize: 18,
                }}
              >
                {getInitials(profileData)}
              </div>
              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ fontSize: 'var(--text-h2)', fontWeight: 600 }}>
                  {profileData.full_name || profileData.username}
                </div>
                <div style={{ fontSize: 'var(--text-table)', color: 'var(--text-muted)' }}>
                  @{profileData.username} · {profileData.email}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <span className="badge badge-info">{profileData.effective_staff_role}</span>
                <span className={`badge ${profileData.mfa_enrolled ? 'badge-success' : 'badge-warning'}`}>
                  <CheckCircle2 size={12} /> {profileData.mfa_enrolled ? 'MFA Enrolled' : 'MFA Pending'}
                </span>
              </div>
            </div>

            <div className="card">
              <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>Allotted Staff Identity</h2>
              <p style={{ fontSize: 'var(--text-caption)', color: 'var(--text-muted)', marginTop: 0 }}>
                Your name, @altsan.com email, and role are allotted by Super Admin and cannot be self-modified.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                <div>
                  <div className="kpi-label">Display Name</div>
                  <div style={{ fontWeight: 500, marginTop: 4 }}>{profileData.full_name || profileData.username}</div>
                </div>
                <div>
                  <div className="kpi-label">Allotted Email</div>
                  <div style={{ fontWeight: 500, marginTop: 4 }}>{profileData.email}</div>
                </div>
                <div>
                  <div className="kpi-label">Department</div>
                  <div style={{ fontWeight: 500, marginTop: 4 }}>{profileData.department || '—'}</div>
                </div>
                <div>
                  <div className="kpi-label">Active Sessions</div>
                  <div style={{ fontWeight: 500, marginTop: 4 }}>{profileData.active_sessions_count}</div>
                </div>
              </div>
            </div>

            <div className="card">
              <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>Role Capabilities</h2>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {(profileData.capabilities || []).map((cap) => (
                  <span key={cap} className="badge">{cap}</span>
                ))}
              </div>
            </div>
          </>
        )}

        {createStaffModal && (
          <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Create Staff User">
            <div className="card modal-panel">
              <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>Create Named Staff Account</h2>
              <form onSubmit={handleCreateStaff} style={{ display: 'grid', gap: 10 }}>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Work Email (@altsan.com required)</div>
                  <input
                    className="input"
                    type="email"
                    placeholder="name@altsan.com"
                    pattern=".+@altsan\.com$"
                    value={newStaff.email}
                    onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })}
                    required
                  />
                </label>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Full Name</div>
                  <input
                    className="input"
                    type="text"
                    value={newStaff.full_name}
                    onChange={(e) => setNewStaff({ ...newStaff, full_name: e.target.value })}
                  />
                </label>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Staff Role</div>
                  <select
                    className="input"
                    value={newStaff.staff_role}
                    onChange={(e) => setNewStaff({ ...newStaff, staff_role: e.target.value })}
                  >
                    <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                    <option value="TECH_ADMIN">TECH_ADMIN</option>
                    <option value="OPS_MANAGER">OPS_MANAGER</option>
                    <option value="HR_PAYROLL">HR_PAYROLL</option>
                    <option value="FINANCE">FINANCE</option>
                    <option value="SALES_SUPPORT">SALES_SUPPORT</option>
                    <option value="AUDITOR">AUDITOR</option>
                  </select>
                </label>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Initial Password (min 12 chars)</div>
                  <input
                    className="input"
                    type="password"
                    minLength={12}
                    value={newStaff.password}
                    onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
                    required
                  />
                </label>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 6 }}>
                  <button type="button" className="btn" onClick={() => setCreateStaffModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    Create Staff User
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {clientModal && (
          <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Onboard New Client">
            <div className="card modal-panel">
              <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>Onboard New Client</h2>
              <form onSubmit={handleOnboardClient} style={{ display: 'grid', gap: 10 }}>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Client / Organisation Name</div>
                  <input
                    className="input"
                    type="text"
                    value={newClient.name}
                    onChange={(e) => setNewClient({ ...newClient, name: e.target.value })}
                    required
                  />
                </label>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Client Type</div>
                  <select
                    className="input"
                    value={newClient.client_type}
                    onChange={(e) => setNewClient({ ...newClient, client_type: e.target.value })}
                  >
                    <option value="SOCIETY">Housing Society</option>
                    <option value="HOSPITAL">Hospital</option>
                    <option value="OFFICE">Corporate Office</option>
                    <option value="RESTAURANT">Restaurant / F&B (POS)</option>
                    <option value="HOTEL">Hotel / Hospitality (POS)</option>
                  </select>
                </label>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Billing Email</div>
                  <input
                    className="input"
                    type="email"
                    value={newClient.billing_email}
                    onChange={(e) => setNewClient({ ...newClient, billing_email: e.target.value })}
                  />
                </label>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Initial Site Name</div>
                  <input
                    className="input"
                    type="text"
                    value={newClient.site_name}
                    onChange={(e) => setNewClient({ ...newClient, site_name: e.target.value })}
                  />
                </label>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 6 }}>
                  <button type="button" className="btn" onClick={() => setClientModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Create Client</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {siteModal && (
          <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Add Geofenced Site">
            <div className="card modal-panel">
              <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>Add Geofenced Site</h2>
              <form onSubmit={handleCreateSite} style={{ display: 'grid', gap: 10 }}>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Client</div>
                  <select
                    className="input"
                    value={newSite.society_id}
                    onChange={(e) => setNewSite({ ...newSite, society_id: e.target.value })}
                    required
                  >
                    <option value="">Select client...</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Site Name</div>
                  <input
                    className="input"
                    type="text"
                    value={newSite.name}
                    onChange={(e) => setNewSite({ ...newSite, name: e.target.value })}
                    required
                  />
                </label>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Address</div>
                  <input
                    className="input"
                    type="text"
                    value={newSite.address}
                    onChange={(e) => setNewSite({ ...newSite, address: e.target.value })}
                  />
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <label>
                    <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Latitude</div>
                    <input
                      className="input"
                      type="number"
                      step="any"
                      value={newSite.lat}
                      onChange={(e) => setNewSite({ ...newSite, lat: e.target.value })}
                    />
                  </label>
                  <label>
                    <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Longitude</div>
                    <input
                      className="input"
                      type="number"
                      step="any"
                      value={newSite.lng}
                      onChange={(e) => setNewSite({ ...newSite, lng: e.target.value })}
                    />
                  </label>
                  <label>
                    <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Radius (m)</div>
                    <input
                      className="input"
                      type="number"
                      value={newSite.geofence_radius_meters}
                      onChange={(e) => setNewSite({ ...newSite, geofence_radius_meters: e.target.value })}
                    />
                  </label>
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 6 }}>
                  <button type="button" className="btn" onClick={() => setSiteModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Create Site</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {editContractModal && (
          <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Edit Client Contract">
            <div className="card modal-panel">
              <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>
                Edit Contract — {editContractModal.name}
              </h2>
              <form onSubmit={handleSaveContract} style={{ display: 'grid', gap: 10 }}>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Contract Status</div>
                  <select
                    className="input"
                    value={contractForm.contract_status}
                    onChange={(e) => setContractForm({ ...contractForm, contract_status: e.target.value })}
                  >
                    <option value="TRIAL">TRIAL</option>
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="RENEWAL_DUE">RENEWAL_DUE</option>
                    <option value="SUSPENDED">SUSPENDED</option>
                    <option value="TERMINATED">TERMINATED</option>
                  </select>
                </label>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Renewal Date</div>
                  <input
                    className="input"
                    type="date"
                    value={contractForm.renewal_date}
                    onChange={(e) => setContractForm({ ...contractForm, renewal_date: e.target.value })}
                  />
                </label>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Rate Card Notes</div>
                  <textarea
                    className="input"
                    rows={3}
                    value={contractForm.rate_card_notes}
                    onChange={(e) => setContractForm({ ...contractForm, rate_card_notes: e.target.value })}
                  />
                </label>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 6 }}>
                  <button type="button" className="btn" onClick={() => setEditContractModal(null)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Save Contract</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {inviteAdminModal && (
          <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Invite Client Admin">
            <div className="card modal-panel">
              <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>
                Invite Admin — {inviteAdminModal.name}
              </h2>
              <form onSubmit={handleInviteClientAdmin} style={{ display: 'grid', gap: 10 }}>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Admin Email (for app.altsan.com)</div>
                  <input
                    className="input"
                    type="email"
                    value={inviteForm.email}
                    onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                    required
                  />
                </label>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Full Name</div>
                  <input
                    className="input"
                    type="text"
                    value={inviteForm.full_name}
                    onChange={(e) => setInviteForm({ ...inviteForm, full_name: e.target.value })}
                  />
                </label>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Client Role</div>
                  <select
                    className="input"
                    value={inviteForm.role}
                    onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}
                  >
                    <option value="CLIENT_ADMIN">CLIENT_ADMIN (Facility Head / Manager)</option>
                    <option value="CASHIER">CASHIER (POS Billing)</option>
                    <option value="KITCHEN">KITCHEN (Kitchen Display / KDS)</option>
                    <option value="CHAIRMAN">CHAIRMAN (Society)</option>
                    <option value="SITE_MANAGER">SITE_MANAGER</option>
                    <option value="DEPARTMENT_HEAD">DEPARTMENT_HEAD</option>
                    <option value="BILLING_CONTACT">BILLING_CONTACT</option>
                    <option value="AUDITOR">AUDITOR (Read-Only)</option>
                  </select>
                </label>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Initial Password (min 8 chars)</div>
                  <input
                    className="input"
                    type="password"
                    minLength={8}
                    value={inviteForm.password}
                    onChange={(e) => setInviteForm({ ...inviteForm, password: e.target.value })}
                    required
                  />
                </label>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 6 }}>
                  <button type="button" className="btn" onClick={() => setInviteAdminModal(null)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Create & Link Admin</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {invoiceModal && (
          <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Prepare Draft Invoice">
            <div className="card modal-panel">
              <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>Prepare Draft Invoice</h2>
              <form onSubmit={handlePrepareInvoice} style={{ display: 'grid', gap: 10 }}>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Client</div>
                  <select
                    className="input"
                    value={newInvoice.society_id}
                    onChange={(e) => setNewInvoice({ ...newInvoice, society_id: e.target.value })}
                    required
                  >
                    <option value="">Select client...</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Invoice Number</div>
                  <input
                    className="input"
                    type="text"
                    value={newInvoice.invoice_number}
                    onChange={(e) => setNewInvoice({ ...newInvoice, invoice_number: e.target.value })}
                    required
                  />
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <label>
                    <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Period Start</div>
                    <input
                      className="input"
                      type="date"
                      value={newInvoice.period_start}
                      onChange={(e) => setNewInvoice({ ...newInvoice, period_start: e.target.value })}
                      required
                    />
                  </label>
                  <label>
                    <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Period End</div>
                    <input
                      className="input"
                      type="date"
                      value={newInvoice.period_end}
                      onChange={(e) => setNewInvoice({ ...newInvoice, period_end: e.target.value })}
                      required
                    />
                  </label>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <label>
                    <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Subtotal</div>
                    <input
                      className="input"
                      type="number"
                      step="0.01"
                      value={newInvoice.subtotal}
                      onChange={(e) => setNewInvoice({ ...newInvoice, subtotal: e.target.value })}
                      required
                    />
                  </label>
                  <label>
                    <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>GST</div>
                    <input
                      className="input"
                      type="number"
                      step="0.01"
                      value={newInvoice.gst_amount}
                      onChange={(e) => setNewInvoice({ ...newInvoice, gst_amount: e.target.value })}
                      required
                    />
                  </label>
                  <label>
                    <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Total</div>
                    <input
                      className="input"
                      type="number"
                      step="0.01"
                      value={newInvoice.total_amount}
                      onChange={(e) => setNewInvoice({ ...newInvoice, total_amount: e.target.value })}
                      required
                    />
                  </label>
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 6 }}>
                  <button type="button" className="btn" onClick={() => setInvoiceModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Save Draft</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {breakGlassModal && (
          <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Grant Break-Glass Access">
            <div className="card modal-panel">
              <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>Grant Break-Glass Access</h2>
              <form onSubmit={handleGrantBreakGlass} style={{ display: 'grid', gap: 10 }}>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Staff Member</div>
                  <select
                    className="input"
                    value={newBreakGlass.grantee_id}
                    onChange={(e) => setNewBreakGlass({ ...newBreakGlass, grantee_id: e.target.value })}
                    required
                  >
                    <option value="">Select staff user...</option>
                    {staffUsers.filter((s) => s.status === 'ACTIVE').map((s) => (
                      <option key={s.id} value={s.id}>{s.username} ({s.staff_role})</option>
                    ))}
                  </select>
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <label>
                    <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Elevated Role</div>
                    <select
                      className="input"
                      value={newBreakGlass.granted_role}
                      onChange={(e) => setNewBreakGlass({ ...newBreakGlass, granted_role: e.target.value })}
                    >
                      <option value="TECH_ADMIN">TECH_ADMIN</option>
                      <option value="OPS_MANAGER">OPS_MANAGER</option>
                      <option value="FINANCE">FINANCE</option>
                      <option value="HR_PAYROLL">HR_PAYROLL</option>
                      <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                    </select>
                  </label>
                  <label>
                    <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Duration (1–4 hours)</div>
                    <input
                      className="input"
                      type="number"
                      min="1"
                      max="4"
                      step="0.5"
                      value={newBreakGlass.duration_hours}
                      onChange={(e) => setNewBreakGlass({ ...newBreakGlass, duration_hours: e.target.value })}
                      required
                    />
                  </label>
                </div>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Reason (min 10 chars, audited)</div>
                  <textarea
                    className="input"
                    rows={3}
                    minLength={10}
                    value={newBreakGlass.reason}
                    onChange={(e) => setNewBreakGlass({ ...newBreakGlass, reason: e.target.value })}
                    required
                  />
                </label>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 6 }}>
                  <button type="button" className="btn" onClick={() => setBreakGlassModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Grant Temporary Access</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {loginCodeModal && (
          <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Issue Worker Fallback Login Code">
            <div className="card modal-panel">
              <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>
                Issue Fallback Login Code — {loginCodeModal.name}
              </h2>
              {issuedCodeResult ? (
                <div style={{ display: 'grid', gap: 12 }}>
                  <div className="badge badge-warning">One-Time Code (expires in {issuedCodeResult.expires_in_minutes}m)</div>
                  <div style={{ padding: 12, background: 'var(--bg-raised)', borderRadius: 6, fontFamily: 'monospace', fontSize: 22, textAlign: 'center', letterSpacing: '0.15em' }}>
                    {issuedCodeResult.login_code}
                  </div>
                  <button type="button" className="btn btn-primary" onClick={() => setLoginCodeModal(null)}>Close</button>
                </div>
              ) : (
                <form onSubmit={handleIssueWorkerCode} style={{ display: 'grid', gap: 10 }}>
                  <label>
                    <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Reason (audited)</div>
                    <textarea
                      className="input"
                      rows={3}
                      value={loginCodeReason}
                      onChange={(e) => setLoginCodeReason(e.target.value)}
                      required
                    />
                  </label>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                    <button type="button" className="btn" onClick={() => setLoginCodeModal(null)}>Cancel</button>
                    <button type="submit" className="btn btn-primary">Issue 10-Min Code</button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {exportAuditModal && (
          <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Export Audit Log">
            <div className="card modal-panel">
              <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>Export Audit Log</h2>
              <form onSubmit={handleExportAuditLogs} style={{ display: 'grid', gap: 10 }}>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Reason for export (min 5 chars, audited)</div>
                  <textarea
                    className="input"
                    rows={3}
                    minLength={5}
                    value={exportAuditReason}
                    onChange={(e) => setExportAuditReason(e.target.value)}
                    required
                  />
                </label>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn" onClick={() => setExportAuditModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Download JSON Export</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {payrollModal && (
          <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Prepare Payroll Run">
            <div className="card modal-panel">
              <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>Prepare Payroll Run</h2>
              <form onSubmit={handlePreparePayroll} style={{ display: 'grid', gap: 10 }}>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Period Start</div>
                  <input
                    className="input"
                    type="date"
                    value={newPayroll.period_start}
                    onChange={(e) => setNewPayroll({ ...newPayroll, period_start: e.target.value })}
                    required
                  />
                </label>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Period End</div>
                  <input
                    className="input"
                    type="date"
                    value={newPayroll.period_end}
                    onChange={(e) => setNewPayroll({ ...newPayroll, period_end: e.target.value })}
                    required
                  />
                </label>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 6 }}>
                  <button type="button" className="btn" onClick={() => setPayrollModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Generate Draft Run</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {revealModal && (
          <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Reveal Sensitive Field">
            <div className="card modal-panel">
              <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>
                Reveal {revealModal.field} for {revealModal.name}
              </h2>
              {revealedResult ? (
                <div style={{ display: 'grid', gap: 12 }}>
                  <div className="badge badge-warning">Audited PII Reveal</div>
                  <div style={{ padding: 10, background: 'var(--bg-raised)', borderRadius: 6, fontFamily: 'monospace' }}>
                    {revealedResult.value || '(empty)'}
                  </div>
                  <button type="button" className="btn btn-primary" onClick={() => setRevealModal(null)}>
                    Close
                  </button>
                </div>
              ) : (
                <form onSubmit={submitReveal} style={{ display: 'grid', gap: 12 }}>
                  <label>
                    <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>
                      Reason for reveal (recorded in immutable AuditLog)
                    </div>
                    <textarea
                      className="input"
                      rows={3}
                      value={revealReason}
                      onChange={(e) => setRevealReason(e.target.value)}
                      required
                      minLength={5}
                    />
                  </label>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                    <button type="button" className="btn" onClick={() => setRevealModal(null)}>
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary">
                      Confirm & Log Reveal
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

