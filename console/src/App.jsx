import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Eye,
  FileText,
  Lock,
  LogOut,
  Shield,
  UserCircle,
  Users,
} from 'lucide-react';
import api from './api/client';
import LoginPage from './pages/LoginPage';

const NAV_ITEMS = [
  { id: 'ops', label: 'Ops Control Room', icon: Activity },
  { id: 'workers', label: 'Workers Pipeline', icon: Users },
  { id: 'clients', label: 'Clients & Contracts', icon: Building2 },
  { id: 'audit', label: 'Audit Log', icon: FileText },
  { id: 'staff', label: 'Staff & Break-Glass', icon: Shield },
  { id: 'health', label: 'System Health', icon: Lock },
  { id: 'profile', label: 'My Profile', icon: UserCircle },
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
  const [error, setError] = useState('');
  const [opsData, setOpsData] = useState(null);
  const [workers, setWorkers] = useState([]);
  const [clients, setClients] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [staffUsers, setStaffUsers] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [health, setHealth] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [profileForm, setProfileForm] = useState({ full_name: '', email: '', department: '' });
  const [profileSaved, setProfileSaved] = useState('');
  const [revealModal, setRevealModal] = useState(null);
  const [revealReason, setRevealReason] = useState('');
  const [revealedResult, setRevealedResult] = useState(null);
  const [createStaffModal, setCreateStaffModal] = useState(false);
  const [newStaff, setNewStaff] = useState({
    email: '',
    full_name: '',
    staff_role: 'OPS_MANAGER',
    department: 'Operations',
    password: '',
  });

  useEffect(() => {
    const onExpire = () => setUser(null);
    window.addEventListener('console-session-expired', onExpire);
    return () => window.removeEventListener('console-session-expired', onExpire);
  }, []);

  useEffect(() => {
    if (!user) return;
    loadTab(tab);
  }, [user, tab]);

  async function loadTab(activeTab) {
    setError('');
    try {
      if (activeTab === 'ops') {
        const { data } = await api.get('/staff/ops/control-room/');
        setOpsData(data);
      } else if (activeTab === 'workers') {
        const { data } = await api.get('/staff/workers/');
        setWorkers(data.results || []);
      } else if (activeTab === 'clients') {
        const { data } = await api.get('/staff/clients/');
        setClients(data.results || []);
      } else if (activeTab === 'audit') {
        const { data } = await api.get('/staff/audit-logs/');
        setAuditLogs(data.results || []);
      } else if (activeTab === 'staff') {
        const [uRes, sRes] = await Promise.all([
          api.get('/staff/users/'),
          api.get('/staff/auth/sessions/'),
        ]);
        setStaffUsers(uRes.data.results || []);
        setSessions(sRes.data.results || []);
      } else if (activeTab === 'health') {
        const { data } = await api.get('/staff/system/health/');
        setHealth(data);
      } else if (activeTab === 'profile') {
        const [meRes, sessRes] = await Promise.all([
          api.get('/staff/me/'),
          api.get('/staff/auth/sessions/'),
        ]);
        setProfileData(meRes.data);
        setProfileForm({
          full_name: meRes.data.full_name || '',
          email: meRes.data.email || '',
          department: meRes.data.department || '',
        });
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
      await api.post('/staff/users/', newStaff);
      setCreateStaffModal(false);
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

  async function handleDisableStaff(userId) {
    setError('');
    try {
      await api.post(`/staff/users/${userId}/disable/`, {});
      loadTab('staff');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to disable staff user.');
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setError('');
    setProfileSaved('');
    try {
      const { data } = await api.patch('/staff/me/', profileForm);
      setProfileData(data);
      const updatedUser = { ...user, full_name: data.full_name, email: data.email, department: data.department };
      sessionStorage.setItem('altsan_console_user', JSON.stringify(updatedUser));
      setUser(updatedUser);
      setProfileSaved('Profile updated.');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update profile.');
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
          {NAV_ITEMS.map((item) => {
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

        <div style={{ marginTop: 'auto' }}>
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
                    <td style={{ display: 'flex', gap: 6 }}>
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
                      {w.verification_status !== 'VERIFIED' && (
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => handleVerifyWorker(w.id, 'VERIFIED')}
                        >
                          Verify
                        </button>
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
            <table>
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Type</th>
                  <th>Contract Status</th>
                  <th>Renewal Date</th>
                  <th>Sites</th>
                  <th>Posts</th>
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'audit' && (
          <div className="card table-wrap">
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
              <table>
                <thead>
                  <tr>
                    <th>Username</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>MFA</th>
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
                      <td>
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
              <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>Personal Details</h2>
              {profileSaved && (
                <div className="badge badge-success" style={{ marginBottom: 12 }}>
                  <CheckCircle2 size={12} /> {profileSaved}
                </div>
              )}
              <form onSubmit={handleSaveProfile} style={{ display: 'grid', gap: 12, maxWidth: 460 }}>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Display Name</div>
                  <input
                    className="input"
                    type="text"
                    value={profileForm.full_name}
                    onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                  />
                </label>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Work Email</div>
                  <input
                    className="input"
                    type="email"
                    value={profileForm.email}
                    onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                    required
                  />
                </label>
                <label>
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Department</div>
                  <input
                    className="input"
                    type="text"
                    value={profileForm.department}
                    onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })}
                  />
                </label>
                <div>
                  <button type="submit" className="btn btn-primary">Save Profile</button>
                </div>
              </form>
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
                  <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Work Email</div>
                  <input
                    className="input"
                    type="email"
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

