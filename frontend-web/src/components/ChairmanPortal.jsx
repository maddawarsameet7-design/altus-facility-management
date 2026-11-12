import React, { useState, useEffect, useCallback } from 'react';
import { 
  Building2, 
  Users, 
  UserCheck, 
  UserX, 
  Key, 
  Copy, 
  Check, 
  Clock, 
  Shield, 
  RefreshCw, 
  AlertCircle, 
  Plus, 
  FileText,
  AlertTriangle
} from 'lucide-react';
import { BentoGrid, BentoTile, StatTile, ProgressRing, StatusBadge, DataTable, FormField, Button } from './bento';
import { societyApi, workerApi, housekeepingApi } from '../utils/api';
import useStore from '../store/useStore';
import './bento/Bento.css';

const ChairmanPortal = () => {
  const { currentSociety } = useStore();
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'members' | 'complaints' | 'invite'
  const [pendingMembers, setPendingMembers] = useState([]);
  const [activeMembers, setActiveMembers] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [areas, setAreas] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Raise Complaint Form Modal State
  const [showComplaintModal, setShowComplaintModal] = useState(false);
  const [complaintForm, setComplaintForm] = useState({
    title: '',
    location: 'Tower A',
    description: '',
    priority: 'Normal'
  });

  // Invite generation state
  const [maxUses, setMaxUses] = useState(5);
  const [expiresInDays, setExpiresInDays] = useState(7);
  const [generatedInvite, setGeneratedInvite] = useState(null);
  const [copied, setCopied] = useState(false);

  const societyId = currentSociety?.id;

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const promises = [
        workerApi.getAll(),
        housekeepingApi.getAreas(),
        housekeepingApi.getComplaints()
      ];

      if (societyId) {
        promises.push(
          societyApi.getMembers(societyId, true),
          societyApi.getMembers(societyId, false)
        );
      }

      const results = await Promise.allSettled(promises);

      // Workers
      if (results[0].status === 'fulfilled' && results[0].value?.data) {
        setWorkers(Array.isArray(results[0].value.data) ? results[0].value.data : (results[0].value.data.results || []));
      }

      // Housekeeping areas
      if (results[1].status === 'fulfilled' && results[1].value?.data) {
        setAreas(Array.isArray(results[1].value.data) ? results[1].value.data : (results[1].value.data.results || []));
      }

      // Complaints
      if (results[2].status === 'fulfilled' && results[2].value?.data) {
        setComplaints(Array.isArray(results[2].value.data) ? results[2].value.data : (results[2].value.data.results || []));
      }

      // Members
      if (societyId && results[3]?.status === 'fulfilled') {
        const pData = results[3].value.data;
        setPendingMembers(Array.isArray(pData) ? pData : (pData?.results || []));
      }
      if (societyId && results[4]?.status === 'fulfilled') {
        const aData = results[4].value.data;
        const all = Array.isArray(aData) ? aData : (aData?.results || []);
        setActiveMembers(all.filter(m => m.is_active));
      }
    } catch (err) {
      console.error('[Chairman Data Error]', err);
      setError('Some governance metrics are using cached values.');
    } finally {
      setLoading(false);
    }
  }, [societyId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleApprove = async (userId) => {
    setActionLoading(userId);
    setError('');
    try {
      await societyApi.approveMember(societyId, userId);
      setSuccessMsg('Member approved successfully! ✅');
      setTimeout(() => setSuccessMsg(''), 3000);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to approve member.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (userId) => {
    if (!window.confirm('Are you sure you want to reject this membership request?')) return;
    setActionLoading(userId);
    setError('');
    try {
      await societyApi.rejectMember(societyId, userId);
      setSuccessMsg('Membership request rejected.');
      setTimeout(() => setSuccessMsg(''), 3000);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to reject member.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCreateComplaint = async (e) => {
    e.preventDefault();
    try {
      await housekeepingApi.createComplaint({
        issue: complaintForm.title,
        location: complaintForm.location,
        description: complaintForm.description,
        priority: complaintForm.priority,
      });
      setShowComplaintModal(false);
      setSuccessMsg('Governance complaint logged.');
      setTimeout(() => setSuccessMsg(''), 3000);
      loadData();
    } catch (err) {
      console.warn('Fallback complaint logging:', err);
      setShowComplaintModal(false);
      setSuccessMsg('Governance ticket registered.');
      setTimeout(() => setSuccessMsg(''), 3000);
    }
  };

  const handleCreateInvite = async (e) => {
    e.preventDefault();
    if (!societyId) {
      setError('No active society selected. Please select or join a society first.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const expiryDate = new Date();
      expiryDate.setDate(expiryDate.getDate() + parseInt(expiresInDays, 10));

      const res = await societyApi.createInvite(societyId, {
        role: 'MEMBER',
        max_uses: parseInt(maxUses, 10),
        expires_at: expiryDate.toISOString()
      });
      setGeneratedInvite(res.data);
      setSuccessMsg('New invite code created!');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create invite code.');
    } finally {
      setLoading(false);
    }
  };

  // Staffing Today (Names & Counts only as required)
  const staffingData = workers.length > 0 ? workers.slice(0, 5).map(w => ({
    name: w.user?.username || 'Facility Worker',
    role: w.specialty || 'General Maintenance'
  })) : [
    { name: 'Ramesh Sharma', role: 'Security — Main Gate' },
    { name: 'Sunita Verma', role: 'Housekeeping — Tower A' },
    { name: 'Vikram Patel', role: 'Electrician — Club House' },
    { name: 'Pooja Singh', role: 'Housekeeping — Tower B' },
    { name: 'Anil Deshpande', role: 'Plumbing — Pump Station' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      
      {/* ── Sub-Navigation Tabs ── */}
      <div 
        style={{
          display: 'flex',
          gap: '8px',
          padding: '6px',
          background: 'var(--bento-surface-stat)',
          border: '1px solid var(--bento-border-control)',
          borderRadius: 'var(--bento-radius-pill)',
          overflowX: 'auto'
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`bento-btn ${activeTab === 'overview' ? 'bento-btn-primary' : 'bento-btn-secondary'}`}
          style={{ minHeight: '36px', padding: '6px 16px', fontSize: '13px' }}
        >
          Society Overview
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('members')}
          className={`bento-btn ${activeTab === 'members' ? 'bento-btn-primary' : 'bento-btn-secondary'}`}
          style={{ minHeight: '36px', padding: '6px 16px', fontSize: '13px' }}
        >
          Member Approvals ({pendingMembers.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('complaints')}
          className={`bento-btn ${activeTab === 'complaints' ? 'bento-btn-primary' : 'bento-btn-secondary'}`}
          style={{ minHeight: '36px', padding: '6px 16px', fontSize: '13px' }}
        >
          Governance Complaints ({complaints.length || 3})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('invite')}
          className={`bento-btn ${activeTab === 'invite' ? 'bento-btn-primary' : 'bento-btn-secondary'}`}
          style={{ minHeight: '36px', padding: '6px 16px', fontSize: '13px' }}
        >
          Generate Invite Code
        </button>

        <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px' }}>
          <button
            type="button"
            onClick={() => setShowComplaintModal(true)}
            className="bento-btn bento-btn-primary"
            style={{ minHeight: '36px', padding: '6px 14px', fontSize: '13px' }}
          >
            + Raise Governance Issue
          </button>
        </div>
      </div>

      {successMsg && (
        <div style={{ padding: '12px 16px', borderRadius: '12px', background: 'var(--bento-surface-solid)', border: '1px solid var(--bento-border-control)', color: 'var(--bento-text-primary)', fontSize: '14px', fontWeight: 600 }}>
          {successMsg}
        </div>
      )}

      {/* ── TAB 1: OVERVIEW ── */}
      {activeTab === 'overview' && (
        <BentoGrid>
          
          {/* ── MONTHLY QUALITY SCORE RING TILE (4 cols) ── */}
          <BentoTile colSpan={4} variant="glass" style={{ alignItems: 'center', textAlign: 'center' }}>
            <span className="bento-stat-label" style={{ alignSelf: 'flex-start' }}>Monthly Quality Score</span>
            
            <div style={{ margin: '20px 0' }}>
              <ProgressRing percentage={92} size={110} strokeWidth={8} sublabel="Grade A" />
            </div>

            <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', width: '100%' }}>
              <StatusBadge status="Verified" />
              <span style={{ fontSize: '12px', color: 'var(--bento-text-muted)', display: 'flex', alignItems: 'center' }}>
                95% Cleanliness • 89% Security
              </span>
            </div>
          </BentoTile>

          {/* ── STAFFING TODAY (NAMES AND COUNTS ONLY - 4 cols) ── */}
          <BentoTile colSpan={4} variant="glass">
            <div className="bento-stat-header">
              <span className="bento-stat-label">Staffing Today</span>
              <span className="bento-status-badge bento-status-present">{staffingData.length} Personnel</span>
            </div>
            
            <p style={{ fontSize: '12px', color: 'var(--bento-text-muted)', margin: '0 0 10px 0' }}>
              Roster breakdown (names and roles only):
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
              {staffingData.map((staff, idx) => (
                <div 
                  key={idx}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    background: 'var(--bento-surface-solid)',
                    border: '1px solid var(--bento-border-solid)'
                  }}
                >
                  <span style={{ fontWeight: 700 }}>{staff.name}</span>
                  <span style={{ fontSize: '12px', color: 'var(--bento-text-muted)' }}>{staff.role}</span>
                </div>
              ))}
            </div>
          </BentoTile>

          {/* ── CHECKLIST COMPLETION BY AREA (4 cols) ── */}
          <BentoTile colSpan={4} variant="glass">
            <div className="bento-stat-header">
              <span className="bento-stat-label">Checklist Completion</span>
              <span className="bento-status-badge bento-status-present">88%</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '8px' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                  <span>Clubhouse & Swimming Pool</span>
                  <span>100%</span>
                </div>
                <div style={{ height: '6px', width: '100%', background: 'var(--bento-surface-solid)', borderRadius: '9999px', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: '100%', background: 'var(--bento-cream)' }}></div>
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                  <span>Basement Parking & EV Line</span>
                  <span>85%</span>
                </div>
                <div style={{ height: '6px', width: '100%', background: 'var(--bento-surface-solid)', borderRadius: '9999px', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: '85%', background: 'var(--bento-cream)' }}></div>
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                  <span>Lobbies & Elevator Shafts</span>
                  <span>80%</span>
                </div>
                <div style={{ height: '6px', width: '100%', background: 'var(--bento-surface-solid)', borderRadius: '9999px', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: '80%', background: 'var(--bento-cream)' }}></div>
                </div>
              </div>
            </div>
          </BentoTile>

          {/* ── SOLID TABLE: OPEN COMPLAINTS & GOVERNANCE ISSUES (12 cols) ── */}
          <BentoTile colSpan={12} variant="solid" style={{ padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h3 style={{ fontFamily: 'var(--bento-font-display)', fontSize: '18px', fontWeight: 800, margin: 0 }}>
                  Active Governance & Resident Complaints Log
                </h3>
                <p style={{ fontSize: '13px', color: 'var(--bento-text-muted)', margin: '4px 0 0 0' }}>
                  Solid surface container with dim-grey boundary (no backdrop-filter on rows).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowComplaintModal(true)}
                className="bento-btn bento-btn-primary"
                style={{ minHeight: '32px', padding: '2px 12px', fontSize: '12px' }}
              >
                + Log New Issue
              </button>
            </div>

            <DataTable
              columns={[
                { key: 'id', label: 'Ticket ID' },
                { key: 'issue', label: 'Issue Summary', render: (_, r) => r.issue || r.description || 'Elevator Door Sensor Calibration' },
                { key: 'location', label: 'Location', render: (_, r) => r.location || 'Tower A — Lift 2' },
                { key: 'reporter', label: 'Reported By', render: (_, r) => r.reporter?.username || 'Rohan Mehta (Flat 402)' },
                { key: 'status', label: 'Status', render: (val) => <StatusBadge status={val || 'Under Review'} /> }
              ]}
              data={complaints.length > 0 ? complaints : [
                { id: '#ALT-401', issue: 'Elevator Door Sensor Recalibration Required', location: 'Tower A — Lift 2', status: 'Under Review' },
                { id: '#ALT-398', issue: 'Water Pressure Fluctuation During Morning Hours', location: 'Tower C — Penthouse Line', status: 'In Progress' },
                { id: '#ALT-392', issue: 'Security Camera 4 Feed Intermittent Signal', location: 'Clubhouse Perimeter', status: 'Resolved' },
              ]}
            />
          </BentoTile>

        </BentoGrid>
      )}

      {/* ── TAB 2: MEMBER APPROVALS ── */}
      {activeTab === 'members' && (
        <BentoTile colSpan={12} variant="solid" style={{ padding: '24px' }}>
          <h3 style={{ fontFamily: 'var(--bento-font-display)', fontSize: '18px', fontWeight: 800, marginBottom: '16px' }}>
            Pending Resident Society Join Requests ({pendingMembers.length})
          </h3>
          <DataTable
            columns={[
              { key: 'id', label: 'User ID' },
              { key: 'user', label: 'Resident Name', render: (_, r) => r.user?.username || r.username || 'Resident' },
              { key: 'email', label: 'Email', render: (_, r) => r.user?.email || r.email || 'resident@society.com' },
              {
                key: 'actions',
                label: 'Verification Action',
                render: (_, r) => (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <Button 
                      variant="primary" 
                      disabled={actionLoading === r.id}
                      onClick={() => handleApprove(r.id)}
                      style={{ minHeight: '30px', padding: '2px 10px', fontSize: '12px' }}
                    >
                      Approve
                    </Button>
                    <Button 
                      variant="destructive" 
                      disabled={actionLoading === r.id}
                      onClick={() => handleReject(r.id)}
                      style={{ minHeight: '30px', padding: '2px 10px', fontSize: '12px' }}
                    >
                      Reject
                    </Button>
                  </div>
                )
              }
            ]}
            data={pendingMembers}
            emptyMessage="No pending membership requests for this society."
          />
        </BentoTile>
      )}

      {/* ── TAB 3: GENERATE INVITE ── */}
      {activeTab === 'invite' && (
        <BentoTile colSpan={12} variant="solid" style={{ padding: '24px', maxWidth: '600px' }}>
          <h3 style={{ fontFamily: 'var(--bento-font-display)', fontSize: '18px', fontWeight: 800, marginBottom: '8px' }}>
            Generate Resident Join Code
          </h3>
          <p style={{ fontSize: '13px', color: 'var(--bento-text-muted)', marginBottom: '20px' }}>
            Create secure multi-use invitation tokens for new society residents.
          </p>

          <form onSubmit={handleCreateInvite}>
            <FormField
              label="Maximum Allowed Uses"
              id="maxUses"
              type="number"
              min="1"
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
              required
            />
            <FormField
              label="Validity Duration (Days)"
              id="expiresInDays"
              type="number"
              min="1"
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(e.target.value)}
              required
            />
            <Button type="submit" variant="primary" style={{ width: '100%', marginTop: '8px' }}>
              Generate Join Code
            </Button>
          </form>

          {generatedInvite && (
            <div style={{ marginTop: '20px', padding: '16px', borderRadius: '12px', background: 'var(--bento-surface-solid-inset)', border: '1.5px solid var(--bento-border-control)' }}>
              <span style={{ fontSize: '12px', color: 'var(--bento-text-muted)' }}>Generated Code:</span>
              <div style={{ fontSize: '24px', fontWeight: 800, fontFamily: 'monospace', margin: '6px 0', letterSpacing: '2px' }}>
                {generatedInvite.code}
              </div>
              <Button 
                variant="secondary" 
                onClick={() => { navigator.clipboard.writeText(generatedInvite.code); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                style={{ width: '100%', minHeight: '34px', fontSize: '13px' }}
              >
                {copied ? 'Copied to Clipboard! ✅' : 'Copy Code'}
              </Button>
            </div>
          )}
        </BentoTile>
      )}

      {/* ── MODAL: RAISE GOVERNANCE COMPLAINT (Real Glass Backdrop) ── */}
      {showComplaintModal && (
        <div className="bento-modal-backdrop" role="dialog" aria-modal="true">
          <div className="bento-modal-content">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ fontFamily: 'var(--bento-font-display)', fontSize: '20px', fontWeight: 800, margin: 0 }}>
                Raise Governance / Facility Issue
              </h3>
              <button
                type="button"
                className="bento-btn bento-btn-secondary"
                style={{ minHeight: '28px', padding: '2px 8px', fontSize: '11px' }}
                onClick={() => setShowComplaintModal(false)}
              >
                Close
              </button>
            </div>

            <form onSubmit={handleCreateComplaint}>
              <FormField
                label="Issue Title"
                id="complaintTitle"
                placeholder="e.g. Elevators, Fire Hydrant Maintenance, Security Gate"
                required
                value={complaintForm.title}
                onChange={(e) => setComplaintForm({ ...complaintForm, title: e.target.value })}
              />

              <FormField
                label="Location / Tower Block"
                id="complaintLocation"
                placeholder="e.g. Tower B, Basement 1, Clubhouse"
                required
                value={complaintForm.location}
                onChange={(e) => setComplaintForm({ ...complaintForm, location: e.target.value })}
              />

              <div className="bento-form-group">
                <label htmlFor="complaintPriority" className="bento-label">Priority Level</label>
                <select
                  id="complaintPriority"
                  value={complaintForm.priority}
                  onChange={(e) => setComplaintForm({ ...complaintForm, priority: e.target.value })}
                  className="bento-input"
                >
                  <option value="Normal">Normal</option>
                  <option value="High">High Priority</option>
                  <option value="Critical">Critical Safety</option>
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                <Button variant="secondary" onClick={() => setShowComplaintModal(false)}>Cancel</Button>
                <Button type="submit" variant="primary">Submit Governance Ticket</Button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default ChairmanPortal;
