import React, { useEffect, useState } from 'react';
import api from '../api/client';

const APPROVED_FONTS = ['Inter', 'Plus Jakarta Sans', 'Noto Sans', 'Noto Sans Devanagari', 'Roboto', 'System UI'];

export default function ChangeRequestsPanel({ user }) {
  const [subTab, setSubTab] = useState('requests');
  const [requests, setRequests] = useState([]);
  const [bundles, setBundles] = useState([]);
  const [releases, setReleases] = useState([]);
  const [selected, setSelected] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Structured draft form (never a raw code editor)
  const [title, setTitle] = useState('');
  const [reason, setReason] = useState('');
  const [riskTier, setRiskTier] = useState('LOW');
  const [rolloutStage, setRolloutStage] = useState('ALL');
  const [scopeType, setScopeType] = useState('theme.tokens');

  // Theme structured inputs
  const [bgPage, setBgPage] = useState('#F5F7FA');
  const [bgSurface, setBgSurface] = useState('#FFFFFF');
  const [textPrimary, setTextPrimary] = useState('#0F172A');
  const [textSecondary, setTextSecondary] = useState('#475569');
  const [accent, setAccent] = useState('#1D4ED8');
  const [fontFamily, setFontFamily] = useState('Inter');

  // Banner structured inputs
  const [bannerTitleEn, setBannerTitleEn] = useState('');
  const [bannerTitleHi, setBannerTitleHi] = useState('');
  const [bannerMdEn, setBannerMdEn] = useState('');
  const [bannerMdHi, setBannerMdHi] = useState('');

  // Terminology structured inputs
  const [termClientType, setTermClientType] = useState('SOCIETY');
  const [termEn, setTermEn] = useState('');
  const [termHi, setTermHi] = useState('');

  // Code Release Record structured form
  const [prNumber, setPrNumber] = useState('');
  const [prUrl, setPrUrl] = useState('');
  const [commitSha, setCommitSha] = useState('');
  const [ciStatus, setCiStatus] = useState('PASSED');
  const [prSummary, setPrSummary] = useState('');

  const caps = user?.capabilities || [];
  const canAuthor = caps.includes('change_requests.author');
  const canApprove = caps.includes('change_requests.approve');
  const canPublish = caps.includes('change_requests.publish');

  async function loadAll() {
    setError('');
    try {
      const [crRes, bRes, rRes] = await Promise.all([
        api.get('/staff/change-requests/'),
        api.get('/staff/config-bundles/'),
        api.get('/staff/release-records/'),
      ]);
      setRequests(crRes.data.results || []);
      setBundles(bRes.data.results || []);
      setReleases(rRes.data.results || []);
    } catch (err) {
      if (err.response?.status === 404) {
        setError('Change Requests feature is disabled (STAFF_CHANGE_REQUESTS_ENABLED=False).');
      } else {
        setError(err.response?.data?.detail || 'Failed to load Change Requests.');
      }
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function buildStructuredItems() {
    if (scopeType === 'theme.tokens') {
      return [
        {
          key: 'theme.tokens',
          before: { bg_page: '#F5F7FA', bg_surface: '#FFFFFF', text_primary: '#0F172A', accent: '#1D4ED8', font_family: 'Inter' },
          after: {
            bg_page: bgPage,
            bg_surface: bgSurface,
            text_primary: textPrimary,
            text_secondary: textSecondary,
            accent,
            font_family: fontFamily,
          },
        },
      ];
    }
    if (scopeType === 'banners.announcements') {
      return [
        {
          key: 'banners.announcements',
          before: { title_en: '', title_hi: '', markdown_en: '', markdown_hi: '', active: false },
          after: {
            title_en: bannerTitleEn,
            title_hi: bannerTitleHi,
            markdown_en: bannerMdEn,
            markdown_hi: bannerMdHi,
            active: true,
          },
        },
      ];
    }
    return [
      {
        key: `terminology.${termClientType}.labels`,
        before: { en: {}, hi: {} },
        after: {
          en: { client: termEn },
          hi: { client: termHi },
        },
      },
    ];
  }

  async function handleCreateDraft(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const { data } = await api.post('/staff/change-requests/', {
        title,
        reason,
        risk_tier: riskTier,
        rollout_stage: rolloutStage,
        items: buildStructuredItems(),
      });
      setSelected(data);
      setTitle('');
      setReason('');
      setNotice('Draft created.');
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not create draft.');
    }
  }

  async function runAction(id, action, extra = {}) {
    setError('');
    setNotice('');
    try {
      const { data } = await api.post(`/staff/change-requests/${id}/`, { action, ...extra });
      setSelected(data.change_request || data);
      setNotice(`Action "${action}" succeeded.`);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || `Action "${action}" failed.`);
      if (err.response?.data?.validation_results) {
        setSelected((prev) => (prev ? { ...prev, validation_results: err.response.data.validation_results } : prev));
      }
    }
  }

  async function loadPreview(id) {
    setError('');
    try {
      const { data } = await api.get(`/staff/change-requests/${id}/preview/`);
      setPreviewData(data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Preview unavailable.');
    }
  }

  async function handleRollback(version) {
    setError('');
    try {
      await api.post('/staff/config-bundles/', {
        target_version: version,
        reason: `Console rollback to v${version}`,
      });
      setNotice(`Rolled back cleanly to config v${version}.`);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || 'Rollback failed.');
    }
  }

  async function handleCreateReleaseRecord(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/staff/release-records/', {
        pr_number: Number(prNumber),
        pr_url: prUrl,
        commit_sha: commitSha,
        ci_status: ciStatus,
        summary: prSummary,
      });
      setPrNumber('');
      setPrUrl('');
      setCommitSha('');
      setPrSummary('');
      setNotice('Code release record saved (pipeline deploys via protected branches only).');
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to save release record.');
    }
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} role="tablist" aria-label="Change Requests Sections">
        {[
          ['requests', 'Change Requests & Diff'],
          ['bundles', 'Bundle History & Rollback'],
          ['releases', 'Code Release Records'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={subTab === id}
            className={`btn ${subTab === id ? 'btn-primary' : ''}`}
            onClick={() => setSubTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="card" style={{ borderColor: 'var(--status-danger)', color: 'var(--status-danger)' }}>
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="card" style={{ borderColor: 'var(--status-success, #16a34a)' }}>
          {notice}
        </div>
      )}

      {subTab === 'requests' && (
        <>
          {canAuthor && (
            <form className="card" onSubmit={handleCreateDraft} style={{ display: 'grid', gap: 10 }}>
              <h2 style={{ margin: 0, fontSize: 'var(--text-h2)' }}>New Structured Change Request</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
                <input className="input" aria-label="Change title" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
                <input className="input" aria-label="Change reason" placeholder="Business reason" value={reason} onChange={(e) => setReason(e.target.value)} required />
                <select className="input" aria-label="Risk tier" value={riskTier} onChange={(e) => setRiskTier(e.target.value)}>
                  <option value="LOW">LOW Risk (1 Super Admin)</option>
                  <option value="MEDIUM">MEDIUM Risk (1 Super Admin)</option>
                  <option value="HIGH">HIGH Risk (2 Super Admins)</option>
                </select>
                <select className="input" aria-label="Rollout stage" value={rolloutStage} onChange={(e) => setRolloutStage(e.target.value)}>
                  <option value="ALL">All Clients</option>
                  <option value="CLIENT_TYPE">One Client Type</option>
                  <option value="SINGLE_CLIENT">Single Client</option>
                </select>
                <select className="input" aria-label="Scope category" value={scopeType} onChange={(e) => setScopeType(e.target.value)}>
                  <option value="theme.tokens">Theme Tokens</option>
                  <option value="banners.announcements">Announcement Banner (Safe Markdown)</option>
                  <option value="terminology">Terminology (EN + HI)</option>
                </select>
              </div>

              {scopeType === 'theme.tokens' && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
                  <input className="input" aria-label="Page background hex" value={bgPage} onChange={(e) => setBgPage(e.target.value)} placeholder="bg_page (#RRGGBB)" />
                  <input className="input" aria-label="Surface background hex" value={bgSurface} onChange={(e) => setBgSurface(e.target.value)} placeholder="bg_surface (#RRGGBB)" />
                  <input className="input" aria-label="Primary text hex" value={textPrimary} onChange={(e) => setTextPrimary(e.target.value)} placeholder="text_primary (#RRGGBB)" />
                  <input className="input" aria-label="Secondary text hex" value={textSecondary} onChange={(e) => setTextSecondary(e.target.value)} placeholder="text_secondary (#RRGGBB)" />
                  <input className="input" aria-label="Accent hex" value={accent} onChange={(e) => setAccent(e.target.value)} placeholder="accent (#RRGGBB)" />
                  <select className="input" aria-label="Approved font" value={fontFamily} onChange={(e) => setFontFamily(e.target.value)}>
                    {APPROVED_FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </div>
              )}

              {scopeType === 'banners.announcements' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <input className="input" placeholder="Title (English)" value={bannerTitleEn} onChange={(e) => setBannerTitleEn(e.target.value)} />
                  <input className="input" placeholder="Title (Hindi)" value={bannerTitleHi} onChange={(e) => setBannerTitleHi(e.target.value)} />
                  <input className="input" placeholder="Safe Markdown (English)" value={bannerMdEn} onChange={(e) => setBannerMdEn(e.target.value)} />
                  <input className="input" placeholder="Safe Markdown (Hindi)" value={bannerMdHi} onChange={(e) => setBannerMdHi(e.target.value)} />
                </div>
              )}

              {scopeType === 'terminology' && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
                  <select className="input" value={termClientType} onChange={(e) => setTermClientType(e.target.value)}>
                    <option value="SOCIETY">SOCIETY</option>
                    <option value="HOSPITAL">HOSPITAL</option>
                    <option value="OFFICE">OFFICE</option>
                  </select>
                  <input className="input" placeholder="Client label (English)" value={termEn} onChange={(e) => setTermEn(e.target.value)} />
                  <input className="input" placeholder="Client label (Hindi)" value={termHi} onChange={(e) => setTermHi(e.target.value)} />
                </div>
              )}

              <div>
                <button type="submit" className="btn btn-primary">Create Draft</button>
              </div>
            </form>
          )}

          <div className="card table-wrap">
            <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>Change Requests Queue</h2>
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Risk</th>
                  <th>Status</th>
                  <th>Approvals</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((cr) => (
                  <tr key={cr.id}>
                    <td>{cr.title}</td>
                    <td>{cr.risk_tier}</td>
                    <td>{cr.status}</td>
                    <td>{(cr.approvers || []).length} / {cr.risk_tier === 'HIGH' ? 2 : 1}</td>
                    <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button type="button" className="btn" onClick={() => { setSelected(cr); setPreviewData(null); }}>Inspect</button>
                      {canAuthor && <button type="button" className="btn" onClick={() => runAction(cr.id, 'validate')}>Validate</button>}
                      {canAuthor && <button type="button" className="btn" onClick={() => runAction(cr.id, 'submit')}>Submit</button>}
                      {canApprove && cr.status === 'SUBMITTED' && (
                        <>
                          <button type="button" className="btn btn-primary" onClick={() => runAction(cr.id, 'approve')}>Approve</button>
                          <button type="button" className="btn" onClick={() => runAction(cr.id, 'reject', { reason: 'Rejected in review' })}>Reject</button>
                        </>
                      )}
                      {canPublish && cr.status === 'APPROVED' && (
                        <button type="button" className="btn btn-primary" onClick={() => runAction(cr.id, 'publish')}>Publish</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {selected && (
            <div className="card" style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ margin: 0, fontSize: 'var(--text-h2)' }}>Diff & Validation: {selected.title}</h2>
                <button type="button" className="btn" onClick={() => loadPreview(selected.id)}>Staff-Only Preview</button>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Key</th><th>Before</th><th>After</th></tr>
                  </thead>
                  <tbody>
                    {(selected.items || []).map((item, idx) => (
                      <tr key={idx}>
                        <td><code>{item.key}</code></td>
                        <td><pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{JSON.stringify(item.before, null, 2)}</pre></td>
                        <td><pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{JSON.stringify(item.after, null, 2)}</pre></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {selected.validation_results && Object.keys(selected.validation_results).length > 0 && (
                <div>
                  <strong>Validation:</strong> {selected.validation_results.valid ? 'PASSED' : 'BLOCKED'}
                  {(selected.validation_results.errors || []).length > 0 && (
                    <ul>
                      {selected.validation_results.errors.map((err, i) => <li key={i}>{err}</li>)}
                    </ul>
                  )}
                </div>
              )}
              {previewData && (
                <div className="card" style={{ background: 'var(--bg-subtle, var(--bg-surface))' }}>
                  <strong>Staff-Only Draft Preview (Base v{previewData.base_version})</strong>
                  <pre style={{ margin: '8px 0 0', whiteSpace: 'pre-wrap' }}>{JSON.stringify(previewData.payload, null, 2)}</pre>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {subTab === 'bundles' && (
        <div className="card table-wrap">
          <h2 style={{ marginTop: 0, fontSize: 'var(--text-h2)' }}>Signed Configuration Bundles & Rollback</h2>
          <table>
            <thead>
              <tr><th>Version</th><th>Active</th><th>Stage</th><th>Published By</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {bundles.map((b) => (
                <tr key={b.id}>
                  <td>v{b.version}</td>
                  <td>{b.is_active ? 'ACTIVE' : 'Historical'}</td>
                  <td>{b.rollout_stage}</td>
                  <td>{b.published_by || 'System'}</td>
                  <td>
                    {!b.is_active && canPublish && (
                      <button type="button" className="btn" onClick={() => handleRollback(b.version)}>
                        Roll back to v{b.version}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'releases' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <form className="card" onSubmit={handleCreateReleaseRecord} style={{ display: 'grid', gap: 8 }}>
            <h2 style={{ margin: 0, fontSize: 'var(--text-h2)' }}>Code Release Record (No Console Deploy Tokens)</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
              <input className="input" type="number" placeholder="PR #" value={prNumber} onChange={(e) => setPrNumber(e.target.value)} required />
              <input className="input" placeholder="https://github.com/.../pull/..." value={prUrl} onChange={(e) => setPrUrl(e.target.value)} required />
              <input className="input" placeholder="Commit SHA" value={commitSha} onChange={(e) => setCommitSha(e.target.value)} required />
              <select className="input" value={ciStatus} onChange={(e) => setCiStatus(e.target.value)}>
                <option value="PASSED">CI PASSED</option>
                <option value="PENDING">CI PENDING</option>
                <option value="FAILED">CI FAILED</option>
              </select>
            </div>
            <input className="input" placeholder="Release summary" value={prSummary} onChange={(e) => setPrSummary(e.target.value)} required />
            <div><button type="submit" className="btn btn-primary">Record PR</button></div>
          </form>

          <div className="card table-wrap">
            <table>
              <thead><tr><th>PR</th><th>SHA</th><th>CI</th><th>Status</th><th>Approved By</th><th>Action</th></tr></thead>
              <tbody>
                {releases.map((r) => (
                  <tr key={r.id}>
                    <td>#{r.pr_number}</td>
                    <td><code>{r.commit_sha.slice(0, 8)}</code></td>
                    <td>{r.ci_status}</td>
                    <td>{r.status}</td>
                    <td>{r.approved_by_email || '-'}</td>
                    <td>
                      {canApprove && r.status === 'OPEN' && r.ci_status === 'PASSED' && (
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => api.post('/staff/release-records/', { action: 'approve', id: r.id }).then(loadAll)}
                        >
                          Approve Release
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
