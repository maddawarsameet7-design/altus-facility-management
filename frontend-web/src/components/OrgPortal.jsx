import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  Building2,
  ClipboardCheck,
  FileText,
  PlusCircle,
  ShieldCheck,
  Users,
} from 'lucide-react';
import api from '../utils/api';
import { getTerms } from '../utils/terminology';

export default function OrgPortal({ currentSociety, currentRole = 'client_admin' }) {
  const navigate = useNavigate();
  const clientType = String(currentSociety?.client_type || 'OFFICE').toUpperCase();
  const isHospital = clientType === 'HOSPITAL';
  const terms = useMemo(() => getTerms(clientType, 'en'), [clientType]);

  const [board, setBoard] = useState(null);
  const [requests, setRequests] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, rRes, cRes] = await Promise.all([
        api.get('coverage/board/').catch(() => ({ data: null })),
        api.get('requests/').catch(() => ({ data: { results: [] } })),
        api.get('complaints/').catch(() => ({ data: { results: [] } })),
      ]);
      setBoard(bRes.data);
      const reqList = Array.isArray(rRes.data) ? rRes.data : (rRes.data?.results || []);
      const compList = Array.isArray(cRes.data) ? cRes.data : (cRes.data?.results || []);
      setRequests(reqList);
      setComplaints(compList);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace, currentSociety?.id]);

  const slots = board?.slots || [];
  const totalSlots = slots.length;
  const coveredSlots = slots.filter((s) => ['COVERED', 'PRESENT', 'CHECKED_IN'].includes(String(s.status || '').toUpperCase())).length;
  const coveragePct = totalSlots > 0 ? Math.round((coveredSlots / totalSlots) * 100) : 100;
  const openRequests = requests.filter((r) => !['COMPLETED', 'CANCELLED'].includes(String(r.status || '').toUpperCase()));
  const openComplaints = complaints.filter((c) => !['RESOLVED', 'CLOSED'].includes(String(c.status || '').toUpperCase()));

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      {/* Header */}
      <div className="ocean-page-header" style={{ marginBottom: 0 }}>
        <div className="ocean-page-header-top">
          <div>
            <p className="ocean-eyebrow">
              {isHospital ? 'Hospital Facility & Hygiene Command' : 'Corporate Workplace Operations'}
            </p>
            <h1 className="ocean-h1">{currentSociety?.name || (isHospital ? 'Hospital Operations' : 'Office Operations')}</h1>
            <p style={{ margin: '6px 0 0', fontSize: 13.5, color: 'var(--text-muted)' }}>
              {isHospital
                ? 'Monitor ward housekeeping coverage, sanitation SLAs, and bio-medical support requests.'
                : 'Monitor floor-wise facility staffing, meeting room & pantry readiness, and workplace helpdesk.'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="ocean-btn ocean-btn--primary" onClick={() => navigate('/book')}>
              <PlusCircle size={15} />
              {isHospital ? 'Request Ward / Hygiene Service' : 'Request Workplace Service'}
            </button>
            <button type="button" className="ocean-btn ocean-btn--secondary" onClick={() => navigate('/board')}>
              <ClipboardCheck size={15} />
              {terms.coverage_board}
            </button>
            {['chairman', 'client_admin', 'billing_contact', 'site_manager'].includes(currentRole) && (
              <button type="button" className="ocean-btn ocean-btn--secondary" onClick={() => navigate('/billing')}>
                <FileText size={15} />
                Billing & Cost Centres
              </button>
            )}
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
        <div className="white-card" style={{ marginBottom: 0, display: 'grid', gap: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-muted)', fontSize: 12, fontWeight: 600, textTransform: 'uppercase' }}>
            <span>{isHospital ? 'Ward Shift Coverage' : 'Floor Shift Coverage'}</span>
            <Users size={15} />
          </div>
          <div style={{ fontSize: 28, fontWeight: 700 }} className="tabular-nums">{coveragePct}%</div>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            {totalSlots > 0 ? `${coveredSlots} / ${totalSlots} shifts covered today` : 'No shift slots scheduled yet'}
          </div>
        </div>

        <div className="white-card" style={{ marginBottom: 0, display: 'grid', gap: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-muted)', fontSize: 12, fontWeight: 600, textTransform: 'uppercase' }}>
            <span>{isHospital ? 'Active Ward Requests' : 'Open Helpdesk Requests'}</span>
            <Activity size={15} />
          </div>
          <div style={{ fontSize: 28, fontWeight: 700 }} className="tabular-nums">{openRequests.length}</div>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            {requests.length} total service tickets logged
          </div>
        </div>

        <div className="white-card" style={{ marginBottom: 0, display: 'grid', gap: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-muted)', fontSize: 12, fontWeight: 600, textTransform: 'uppercase' }}>
            <span>{isHospital ? 'Hygiene & Compliance' : 'Workplace SLA Status'}</span>
            <ShieldCheck size={15} />
          </div>
          <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--status-success)' }}>
            {openComplaints.length === 0 ? 'Compliant' : 'Attention'}
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            {isHospital ? 'NABH / infection-control ready' : 'Daily facility audit active'}
          </div>
        </div>

        <div className="white-card" style={{ marginBottom: 0, display: 'grid', gap: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-muted)', fontSize: 12, fontWeight: 600, textTransform: 'uppercase' }}>
            <span>{terms.complaint}</span>
            <AlertCircle size={15} />
          </div>
          <div style={{ fontSize: 28, fontWeight: 700 }} className="tabular-nums">{openComplaints.length}</div>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            <button type="button" onClick={() => navigate('/tickets')} style={{ border: 'none', background: 'transparent', padding: 0, color: 'var(--text-link)', fontWeight: 600, cursor: 'pointer' }}>
              Open {terms.complaint} →
            </button>
          </div>
        </div>
      </div>

      {/* 2-Column Operations Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
        {/* Left: Live Shift / Zone Coverage */}
        <section className="white-card" style={{ marginBottom: 0, display: 'grid', gap: 12, alignContent: 'start' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 600 }}>
              {isHospital ? 'Live Ward & Unit Staffing' : 'Live Floor & Wing Staffing'}
            </h3>
            <button type="button" className="ocean-btn ocean-btn--secondary" style={{ minHeight: 30, padding: '4px 10px', fontSize: 12 }} onClick={() => navigate('/board')}>
              Full Board
            </button>
          </div>
          {loading ? (
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Loading shift roster...</div>
          ) : slots.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--text-muted)', padding: '12px 0' }}>
              No active shifts published for today. Supervisors can generate daily rosters from the Coverage Board.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {slots.slice(0, 8).map((slot, idx) => (
                <div key={slot.id || idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: 8, background: 'var(--bg-page)', border: '1px solid var(--border-hairline)', fontSize: 13 }}>
                  <div>
                    <strong>{slot.post_name || slot.zone_name || (isHospital ? 'General Ward' : 'Main Floor')}</strong>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {slot.worker_name || 'Unassigned'} · {slot.shift_name || 'Day Shift'}
                    </div>
                  </div>
                  <span style={{ fontSize: 11.5, fontWeight: 600, padding: '2px 8px', borderRadius: 6, background: 'var(--bg-raised)' }}>
                    {slot.status || 'SCHEDULED'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right: Active Facility Requests */}
        <section className="white-card" style={{ marginBottom: 0, display: 'grid', gap: 12, alignContent: 'start' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 600 }}>
              {isHospital ? 'Recent Ward & Sanitation Requests' : 'Recent Workplace Helpdesk Requests'}
            </h3>
            <button type="button" className="ocean-btn ocean-btn--secondary" style={{ minHeight: 30, padding: '4px 10px', fontSize: 12 }} onClick={() => navigate('/book')}>
              + New
            </button>
          </div>
          {loading ? (
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Loading requests...</div>
          ) : requests.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--text-muted)', padding: '12px 0' }}>
              No service requests yet. Click &ldquo;+ New&rdquo; to dispatch housekeeping, maintenance, or security.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {requests.slice(0, 8).map((req) => (
                <div key={req.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: 8, background: 'var(--bg-page)', border: '1px solid var(--border-hairline)', fontSize: 13 }}>
                  <div>
                    <strong>{req.service_category_name || req.title || 'Facility Service'}</strong>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {req.location_details || req.description || 'Scheduled service'}
                    </div>
                  </div>
                  <span style={{ fontSize: 11.5, fontWeight: 600, padding: '2px 8px', borderRadius: 6, background: 'var(--bg-raised)' }}>
                    {req.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

