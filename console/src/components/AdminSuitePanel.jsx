import React, { useEffect, useState } from 'react';
import api from '../api/client';

export default function AdminSuitePanel() {
  const [subTab, setSubTab] = useState('approvals');
  const [approvals, setApprovals] = useState([]);
  const [risk, setRisk] = useState(null);
  const [biz, setBiz] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [privacy, setPrivacy] = useState(null);
  const [orgSettings, setOrgSettings] = useState(null);
  const [sops, setSops] = useState([]);
  const [incTitle, setIncTitle] = useState('');
  const [error, setError] = useState('');

  async function load() {
    setError('');
    try {
      if (subTab === 'approvals') {
        const { data } = await api.get('/staff/admin/approvals/');
        setApprovals(data.results || []);
      } else if (subTab === 'risk') {
        const { data } = await api.get('/staff/admin/risk-centre/');
        setRisk(data);
      } else if (subTab === 'business') {
        const { data } = await api.get('/staff/admin/business/');
        setBiz(data);
      } else if (subTab === 'incidents') {
        const { data } = await api.get('/staff/incidents/');
        setIncidents(data.results || []);
      } else if (subTab === 'privacy') {
        const { data } = await api.get('/staff/admin/privacy/');
        setPrivacy(data);
      } else if (subTab === 'org') {
        const { data } = await api.get('/staff/admin/org-settings/');
        setOrgSettings(data);
      } else if (subTab === 'sops') {
        const { data } = await api.get('/staff/admin/sops/');
        setSops(data.sops || []);
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Module unavailable.');
    }
  }

  useEffect(() => {
    load();
  }, [subTab]);

  async function handleDecide(id, decision) {
    try {
      await api.post(`/staff/admin/approvals/${id}/decide/`, { decision });
      load();
    } catch (err) {
      setError(err.response?.data?.detail || 'Approval action failed.');
    }
  }

  async function handleCreateIncident(e) {
    e.preventDefault();
    try {
      await api.post('/staff/incidents/', { title: incTitle, severity: 'SEV2' });
      setIncTitle('');
      load();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create incident.');
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        {[
          ['approvals', 'Approvals Inbox'],
          ['risk', 'Risk Centre'],
          ['business', 'Business Health'],
          ['incidents', 'Incident Command'],
          ['privacy', 'Privacy Centre'],
          ['org', 'Org Settings'],
          ['sops', 'SOPs & Notices'],
        ].map(([id, label]) => (
          <button key={id} type="button" className={`btn ${subTab === id ? 'btn-primary' : ''}`} onClick={() => setSubTab(id)}>
            {label}
          </button>
        ))}
      </div>

      {error && <div role="alert" className="card" style={{ color: 'var(--status-danger)' }}>{error}</div>}

      {subTab === 'approvals' && (
        <div className="card table-wrap">
          <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>Unified Approvals Inbox</h2>
          <table>
            <thead><tr><th>Kind</th><th>Type</th><th>Reason</th><th>Requested By</th><th>Action</th></tr></thead>
            <tbody>
              {approvals.length === 0 ? <tr><td colSpan={5}>No pending approvals.</td></tr> : approvals.map((a) => (
                <tr key={a.id}>
                  <td><span className="badge">{a.kind}</span></td>
                  <td>{a.approval_type}</td>
                  <td>{a.reason}</td>
                  <td>{a.requested_by || '—'}</td>
                  <td style={{ display: 'flex', gap: 6 }}>
                    {a.kind === 'APPROVAL_REQUEST' && (
                      <>
                        <button type="button" className="btn btn-primary" onClick={() => handleDecide(a.id, 'APPROVED')}>Approve</button>
                        <button type="button" className="btn" onClick={() => handleDecide(a.id, 'REJECTED')}>Reject</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'risk' && risk && (
        <div className="console-grid-4">
          <div className="card"><div className="kpi-label">Failed Logins (24h)</div><div className="kpi-value">{risk.failed_logins_24h}</div></div>
          <div className="card"><div className="kpi-label">Without MFA</div><div className="kpi-value">{risk.accounts_without_mfa}</div></div>
          <div className="card"><div className="kpi-label">Locked Accounts</div><div className="kpi-value">{risk.locked_accounts}</div></div>
          <div className="card"><div className="kpi-label">Dormant (&gt;30d)</div><div className="kpi-value">{risk.dormant_accounts}</div></div>
        </div>
      )}

      {subTab === 'business' && biz && (
        <>
          <div className="console-grid-4">
            <div className="card"><div className="kpi-label">Fill Rate</div><div className="kpi-value">{biz.fill_rate_pct}%</div></div>
            <div className="card"><div className="kpi-label">No-Show Rate</div><div className="kpi-value">{biz.no_show_rate_pct}%</div></div>
            <div className="card"><div className="kpi-label">Complaint SLA</div><div className="kpi-value">{biz.complaint_sla_pct}%</div></div>
            <div className="card"><div className="kpi-label">Renewals (60d)</div><div className="kpi-value">{biz.contracts_due_60d}</div></div>
          </div>
          <div className="card table-wrap">
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>Formula: {biz.health_formula}</div>
            <table>
              <thead><tr><th>Client</th><th>Type</th><th>Health Score</th><th>Open Complaints</th></tr></thead>
              <tbody>
                {(biz.client_health || []).map((c) => (
                  <tr key={c.society_id}><td>{c.name}</td><td>{c.client_type}</td><td>{c.health_score}</td><td>{c.open_complaints}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {subTab === 'incidents' && (
        <div className="card">
          <form onSubmit={handleCreateIncident} style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <input className="input" placeholder="Declare new incident title..." value={incTitle} onChange={(e) => setIncTitle(e.target.value)} required />
            <button type="submit" className="btn btn-primary">Declare Incident</button>
          </form>
          <table>
            <thead><tr><th>Title</th><th>Severity</th><th>Status</th><th>Created</th></tr></thead>
            <tbody>
              {incidents.map((i) => <tr key={i.id}><td>{i.title}</td><td><span className="badge badge-danger">{i.severity}</span></td><td>{i.status}</td><td>{new Date(i.created_at).toLocaleString()}</td></tr>)}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'privacy' && privacy && (
        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>Privacy Centre (Retention: {privacy.retention_days} days)</h2>
          <p>Open Data Requests: {(privacy.data_requests || []).length} · Breaches Logged: {(privacy.breaches || []).length}</p>
        </div>
      )}

      {subTab === 'org' && orgSettings && (
        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>Organisation Settings</h2>
          <p>Complaint SLA Target: <strong>{orgSettings.complaint_sla_hours} hours</strong></p>
        </div>
      )}

      {subTab === 'sops' && (
        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>SOP Library</h2>
          {sops.length === 0 ? <p>No SOPs published yet.</p> : sops.map((s) => (
            <div key={s.id} style={{ padding: 8, borderBottom: '1px solid var(--border-hairline)' }}>
              <strong>{s.title}</strong> (v{s.version}) — {s.acknowledged ? 'Acknowledged' : 'Pending'}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

