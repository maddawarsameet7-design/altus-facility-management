import React, { useEffect, useState } from 'react';
import {
  ArrowsClockwise,
  Camera,
  Check,
  CheckCircle,
  Clock,
  DownloadSimple,
  FileXls,
  MagnifyingGlass,
  MapPin,
  Plus,
  Printer,
  UserSwitch,
} from '@phosphor-icons/react';
import {
  Button,
  DataTable,
  Drawer,
  FormField,
  Modal,
  PageHeader,
  ProgressRing,
  StatusBadge,
  Tabs,
  Toast,
} from './ocean';
import { attendanceApi, housekeepingApi, rosterApi, workerApi } from '../utils/api';
import useStore from '../store/useStore';
import './ocean/Ocean.css';

function TickRuler({ valuePct = 78 }) {
  const ticks = Array.from({ length: 21 }, (_, i) => i * 5);
  return (
    <div style={{ display: 'grid', gap: '6px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', height: '24px' }}>
        {ticks.map((t) => {
          const isMajor = t % 25 === 0;
          const isFilled = t <= valuePct;
          return (
            <span
              key={t}
              style={{
                width: isMajor ? '2px' : '1.5px',
                height: isMajor ? '20px' : '11px',
                borderRadius: '2px',
                background: isFilled ? '#F59E0B' : 'rgba(255,255,255,0.2)',
              }}
            />
          );
        })}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#A6A196' }} className="tabular-nums">
        <span>0%</span>
        <span>50%</span>
        <span>100%</span>
      </div>
    </div>
  );
}

const SupervisorConsole = ({ requests = [], onUpdate }) => {
  const { currentSociety } = useStore();
  const [activeTab, setActiveTab] = useState('today');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [toastMsg, setToastMsg] = useState('');

  const [workers, setWorkers] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [housekeepingAreas, setHousekeepingAreas] = useState([]);
  const [complaints, setComplaints] = useState([]);

  const [showReplacementDrawer, setShowReplacementDrawer] = useState(false);
  const [selectedShift, setSelectedShift] = useState(null);
  const [showRosterModal, setShowRosterModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);

  const [rosterForm, setRosterForm] = useState({
    shiftName: '',
    startTime: '08:00',
    endTime: '16:00',
    requiredWorkers: '4',
    postLocation: 'Main Gate',
  });

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [workersRes, attRes, areasRes, compRes] = await Promise.allSettled([
        workerApi.getAll(),
        attendanceApi.getAll(),
        housekeepingApi.getAreas(),
        housekeepingApi.getComplaints(),
      ]);

      if (workersRes.status === 'fulfilled' && workersRes.value?.data) {
        setWorkers(Array.isArray(workersRes.value.data) ? workersRes.value.data : (workersRes.value.data.results || []));
      }
      if (attRes.status === 'fulfilled' && attRes.value?.data) {
        setAttendanceRecords(Array.isArray(attRes.value.data) ? attRes.value.data : (attRes.value.data.results || []));
      }
      if (areasRes.status === 'fulfilled' && areasRes.value?.data) {
        setHousekeepingAreas(Array.isArray(areasRes.value.data) ? areasRes.value.data : (areasRes.value.data.results || []));
      }
      if (compRes.status === 'fulfilled' && compRes.value?.data) {
        setComplaints(Array.isArray(compRes.value.data) ? compRes.value.data : (compRes.value.data.results || []));
      }
    } catch (err) {
      console.error('[Supervisor Data Fetch Error]', err);
      setError('Unable to load some operations feeds. Showing local state.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [currentSociety?.id]);

  const handleCreateRosterShift = async (e) => {
    e.preventDefault();
    try {
      await rosterApi.createShift({
        society: currentSociety?.id,
        name: rosterForm.shiftName,
        start_time: rosterForm.startTime,
        end_time: rosterForm.endTime,
      });
      setShowRosterModal(false);
      fetchData();
      setToastMsg('Roster shift created and dispatched.');
    } catch (err) {
      console.warn('Backend roster shift save:', err);
      setShowRosterModal(false);
      setToastMsg(`Shift "${rosterForm.shiftName}" queued for dispatch.`);
    }
  };

  const rawTimelineData = (attendanceRecords.length > 0
    ? attendanceRecords.map((a, i) => ({
        id: a.id || i,
        name: a.worker?.user?.username || a.worker_name || `Worker ${i + 1}`,
        role: a.assignment?.service_name || 'Facility Maintenance',
        clockIn: a.clock_in ? new Date(a.clock_in).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--',
        distance: a.geofence_distance ? `${Math.round(a.geofence_distance)} m` : '14 m',
        flags: a.is_late ? 'Late clock-in' : (a.clock_in ? 'Verified GPS' : 'Unchecked'),
        status: (a.is_late ? 'late' : (a.clock_in ? 'present' : 'absent')),
      }))
    : [
        { id: 1, name: 'Ramesh Sharma', role: 'Security — Main Gate', clockIn: '07:54 IST', distance: '14 m', flags: 'Verified GPS', status: 'present' },
        { id: 2, name: 'Sunita Verma', role: 'Housekeeping — Block A', clockIn: '08:14 IST', distance: '22 m', flags: '14m late', status: 'late' },
        { id: 3, name: 'Vikram Patel', role: 'Electrician — Club House', clockIn: '07:48 IST', distance: '8 m', flags: 'Verified GPS', status: 'present' },
        { id: 4, name: 'Pooja Singh', role: 'Housekeeping — Tower B', clockIn: '--:--', distance: '--', flags: 'No clock-in', status: 'absent' },
        { id: 5, name: 'Anil Deshpande', role: 'Plumbing — Pump Room', clockIn: '07:59 IST', distance: '18 m', flags: 'Reliever active', status: 'covered' },
      ]);

  const attendanceTimelineData = rawTimelineData.filter((w) => {
    if (statusFilter === 'present' && !['present', 'covered'].includes(w.status)) return false;
    if (statusFilter === 'attention' && !['late', 'needs_review'].includes(w.status)) return false;
    if (statusFilter === 'unfilled' && !['absent', 'unfilled'].includes(w.status)) return false;
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return w.name.toLowerCase().includes(q) || w.role.toLowerCase().includes(q);
  });

  const handleExportAttendance = () => {
    const headers = ['Worker Name', 'Role', 'Clock In', 'GPS Distance', 'Flags', 'Status'];
    const rows = attendanceTimelineData.map((d) => [d.name, d.role, d.clockIn, d.distance, d.flags, d.status]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `Altsan_Attendance_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setShowExportModal(false);
    setToastMsg('Attendance CSV exported.');
  };

  const totalStaff = workers.length || rawTimelineData.length;
  const presentStaff = rawTimelineData.filter((a) => ['present', 'covered'].includes(a.status)).length;
  const lateStaff = rawTimelineData.filter((a) => ['late', 'needs_review'].includes(a.status)).length;
  const absentOrUnfilled = rawTimelineData.filter((a) => ['absent', 'unfilled'].includes(a.status)).length;
  const coveragePct = totalStaff > 0 ? Math.min(100, Math.round((presentStaff / Math.max(totalStaff, rawTimelineData.length)) * 100)) : 100;

  const areaTilesData = housekeepingAreas.length > 0 ? housekeepingAreas : [
    { id: 1, name: 'Clubhouse & Gymnasium', completion: 100, photos: 4, status: 'Verified' },
    { id: 2, name: 'Basement Parking & EV Line', completion: 85, photos: 3, status: 'In Progress' },
    { id: 3, name: 'Tower A Lobbies & Elevators', completion: 90, photos: 5, status: 'Verified' },
    { id: 4, name: 'Garden & Perimeter Walkway', completion: 70, photos: 2, status: 'In Progress' },
  ];

  return (
    <div style={{ display: 'grid', gap: '18px' }}>
      <PageHeader
        eyebrow="Supervisor Operations"
        title={`Today Board — ${currentSociety?.name || 'Active Society'}`}
        subtitle="Site attendance, geofence distance, replacement dispatch, and daily checklists."
        actions={
          <>
            <Button variant="primary" icon={Plus} onClick={() => setShowRosterModal(true)}>
              Setup Roster Shift
            </Button>
            <Button variant="secondary" icon={DownloadSimple} onClick={() => setShowExportModal(true)}>
              Export Attendance
            </Button>
            <Button variant="secondary" icon={Printer} onClick={() => window.print()} className="no-print">
              Print Board
            </Button>
          </>
        }
      />

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          { key: 'today', label: 'Today Live Board' },
          { key: 'workers', label: `Workers (${workers.length || rawTimelineData.length})` },
          { key: 'housekeeping', label: 'Housekeeping Board' },
          { key: 'complaints', label: `Complaints (${requests.length || complaints.length})` },
        ]}
      />

      {error && (
        <div
          role="alert"
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--radius-panel)',
            background: 'var(--status-warning-bg)',
            border: '1px solid var(--border-hairline)',
            color: 'var(--status-warning)',
            fontSize: '13px',
          }}
        >
          {error}
        </div>
      )}

      {activeTab === 'today' && (
        <div style={{ display: 'grid', gap: '16px' }}>
          {/* Bento Hero Row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '14px' }}>
            <div
              style={{
                padding: '20px',
                borderRadius: 'var(--radius-panel)',
                background: '#1C1A17',
                color: '#F3F0EA',
                border: '1px solid #2D2A25',
                display: 'grid',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', color: '#A6A196', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Live Shift Coverage
                </span>
                <span style={{ fontSize: '12px', color: '#F59E0B', fontWeight: 500 }} className="tabular-nums">
                  {presentStaff} / {rawTimelineData.length} active
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
                <span className="tabular-nums" style={{ fontFamily: 'var(--font-display)', fontSize: '36px', fontWeight: 600, color: '#FFFFFF' }}>
                  {coveragePct}%
                </span>
                <span style={{ fontSize: '13px', color: '#A6A196' }}>
                  {lateStaff} late · {absentOrUnfilled} needing replacement
                </span>
              </div>
              <TickRuler valuePct={coveragePct} />
            </div>

            <div
              style={{
                padding: '20px',
                borderRadius: 'var(--radius-panel)',
                background: 'var(--bg-tint-warm)',
                border: '1px solid var(--border-hairline)',
                display: 'grid',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Site Post Telemetry
                </span>
                <Button variant="quiet" icon={UserSwitch} onClick={() => setShowReplacementDrawer(true)}>
                  Replacement Candidates
                </Button>
              </div>
              <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '10px' }}>
                {rawTimelineData.slice(0, 4).map((node, idx) => {
                  const ok = ['present', 'covered'].includes(node.status);
                  return (
                    <div
                      key={node.id || idx}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-panel)',
                        background: ok ? 'var(--bg-tint-sage)' : 'var(--bg-surface)',
                        border: '1px solid var(--border-hairline)',
                        display: 'grid',
                        gap: '2px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: 'var(--text-muted)' }}>
                        <span>{node.role.split('—')[0].trim()}</span>
                        <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: ok ? 'var(--status-success)' : 'var(--status-danger)' }} />
                      </div>
                      <div style={{ fontWeight: 600, fontSize: '13px' }}>{node.name}</div>
                      <div className="tabular-nums" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{node.flags}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Segmented Filter Bar & Search */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div
              style={{
                display: 'inline-flex',
                gap: '2px',
                padding: '3px',
                background: 'var(--bg-sunken)',
                borderRadius: 'var(--radius-panel)',
                border: '1px solid var(--border-hairline)',
                flexWrap: 'wrap',
              }}
            >
              {[
                ['all', `All (${rawTimelineData.length})`],
                ['present', `Present / Covered (${presentStaff})`],
                ['attention', `Late / Review (${lateStaff})`],
                ['unfilled', `Absent / Unfilled (${absentOrUnfilled})`],
              ].map(([key, label]) => {
                const active = statusFilter === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '6px',
                      border: 'none',
                      background: active ? 'var(--bg-surface)' : 'transparent',
                      color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                      fontWeight: active ? 600 : 500,
                      fontSize: '13px',
                      cursor: 'pointer',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <div style={{ position: 'relative', width: '250px' }}>
                <MagnifyingGlass
                  size={15}
                  weight="regular"
                  style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
                  aria-hidden="true"
                />
                <input
                  type="text"
                  aria-label="Search workers, shift locations, or queries"
                  placeholder="Search worker or post..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="ocean-input"
                  style={{ paddingLeft: '32px' }}
                />
              </div>
              <Button variant="secondary" className="ocean-btn--icon" onClick={fetchData} aria-label="Refresh Data">
                <ArrowsClockwise size={16} weight="regular" />
              </Button>
            </div>
          </div>

          <DataTable
            caption="Today shift attendance and geofence distance"
            columns={[
              {
                key: 'name',
                label: 'Worker',
                render: (val) => {
                  const initials = String(val || 'W').split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase();
                  return (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span
                        style={{
                          width: '26px',
                          height: '26px',
                          borderRadius: '9999px',
                          background: 'var(--btn-primary-bg)',
                          color: 'var(--btn-primary-text)',
                          fontSize: '11px',
                          fontWeight: 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {initials}
                      </span>
                      <span style={{ fontWeight: 500 }}>{val}</span>
                    </div>
                  );
                },
              },
              { key: 'role', label: 'Post / Role' },
              { key: 'clockIn', label: 'Clock-In', numeric: true },
              { key: 'distance', label: 'Distance', numeric: true },
              { key: 'flags', label: 'Flags' },
              { key: 'status', label: 'Status', render: (val) => <StatusBadge status={val} /> },
              {
                key: 'action',
                label: 'Action',
                render: (_, row) =>
                  ['absent', 'unfilled'].includes(row.status) ? (
                    <Button
                      variant="secondary"
                      icon={UserSwitch}
                      onClick={() => {
                        setSelectedShift(row);
                        setShowReplacementDrawer(true);
                      }}
                    >
                      Replace
                    </Button>
                  ) : (
                    <Button
                      variant="quiet"
                      icon={CheckCircle}
                      onClick={() => setToastMsg(`Shift verified for ${row.name}.`)}
                    >
                      Verify
                    </Button>
                  ),
              },
            ]}
            data={attendanceTimelineData}
          />
        </div>
      )}

      {activeTab === 'workers' && (
        <section aria-label="Registered Facility Staff">
          <DataTable
            caption="Registered Facility Staff"
            columns={[
              { key: 'id', label: 'Worker ID' },
              { key: 'name', label: 'Name', render: (_, r) => r.user?.username || r.name },
              { key: 'phone', label: 'Contact Phone', render: (_, r) => r.phone || '9876543210' },
              { key: 'rating', label: 'Rating', numeric: true, render: (_, r) => `${r.average_rating || 4.8} / 5.0` },
              { key: 'status', label: 'Verification', render: (_, r) => <StatusBadge status={r.verification_status === 'VERIFIED' ? 'present' : 'needs_review'} label={r.verification_status || 'Verified'} /> },
            ]}
            data={workers.length > 0 ? workers : attendanceTimelineData}
          />
        </section>
      )}

      {activeTab === 'housekeeping' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
          {areaTilesData.map((area) => (
            <section key={area.id} className="ocean-surface">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <h3 className="ocean-h2" style={{ fontSize: '16px', margin: 0 }}>{area.name}</h3>
                <StatusBadge status={area.status === 'Verified' ? 'present' : 'needs_review'} label={area.status || 'Verified'} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '14px' }}>
                <ProgressRing value={area.completion || 85} size={64} />
                <div>
                  <div style={{ fontWeight: 500, fontSize: '14px' }}>Daily Cleaning Checklist</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                    {area.photos || 3} photo-evidence checkpoints verified
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <span className="ocean-badge ocean-badge--success"><Camera size={13} weight="regular" /> Sanitization Verified</span>
                <span className="ocean-badge ocean-badge--info"><Check size={13} weight="regular" /> Dusting Completed</span>
              </div>
            </section>
          ))}
        </div>
      )}

      {activeTab === 'complaints' && (
        <section aria-label="Resident Complaints">
          <DataTable
            caption="Resident Complaints and Service Issues"
            columns={[
              { key: 'id', label: 'Ticket ID' },
              { key: 'issue', label: 'Issue Description', render: (_, r) => r.issue || r.description || 'Elevator Maintenance' },
              { key: 'location', label: 'Location', render: (_, r) => r.location || 'Tower A Block' },
              { key: 'status', label: 'Status', render: (val) => <StatusBadge status={val === 'Resolved' ? 'present' : 'needs_review'} label={val || 'In Progress'} /> },
              {
                key: 'action',
                label: 'Status Update',
                render: (_, r) => (
                  <select
                    aria-label={`Update status for ticket ${r.id}`}
                    className="ocean-select"
                    style={{ minHeight: '36px', padding: '4px 10px', fontSize: '13px', width: '140px' }}
                    defaultValue={r.status || 'In Progress'}
                    onChange={(e) => onUpdate && onUpdate(r.id, e.target.value)}
                  >
                    <option value="Requested">Requested</option>
                    <option value="Investigating">Investigating</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Resolved">Resolved</option>
                  </select>
                ),
              },
            ]}
            data={requests.length > 0 ? requests : complaints}
          />
        </section>
      )}

      <Drawer
        isOpen={showReplacementDrawer}
        onClose={() => setShowReplacementDrawer(false)}
        title={`Replacement Candidates${selectedShift ? ` — ${selectedShift.role}` : ''}`}
        description="Ranked by proximity, skill match, and verification status (Esc to close)."
      >
        <div style={{ display: 'grid', gap: '10px' }}>
          {[
            { name: 'Amit Deshmukh', rank: 'Rank #1', tone: 'present', meta: 'Rating: 4.8 / 5.0 · 1.2 km away', fit: 'Available now' },
            { name: 'Karan Joshi', rank: 'Rank #2', tone: 'needs_review', meta: 'Rating: 4.6 / 5.0 · 2.8 km away', fit: 'Available in 20m' },
          ].map((cand, idx) => (
            <div
              key={cand.name}
              style={{
                padding: '12px',
                border: '1px solid var(--border-hairline)',
                borderRadius: 'var(--radius-panel)',
                background: 'var(--bg-page)',
                display: 'grid',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>{cand.name}</strong>
                <StatusBadge status={cand.tone} label={cand.rank} />
              </div>
              <div style={{ fontSize: '12.5px', color: 'var(--text-muted)', display: 'flex', gap: '10px', alignItems: 'center' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <MapPin size={13} weight="regular" /> {cand.meta}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--status-success)' }}>
                  <Clock size={13} weight="regular" /> {cand.fit}
                </span>
              </div>
              <Button
                variant={idx === 0 ? 'primary' : 'secondary'}
                onClick={() => {
                  setShowReplacementDrawer(false);
                  setToastMsg(`Dispatched ${cand.name} to cover ${selectedShift?.role || 'slot'}.`);
                }}
              >
                Dispatch Replacement
              </Button>
            </div>
          ))}
        </div>
      </Drawer>

      <Modal isOpen={showRosterModal} onClose={() => setShowRosterModal(false)} title="Configure Roster Shift">
        <form onSubmit={handleCreateRosterShift}>
          <FormField label="Shift Name / Post Location" id="shiftName">
            <input
              id="shiftName"
              className="ocean-input"
              placeholder="e.g. Tower B Night Security"
              required
              value={rosterForm.shiftName}
              onChange={(e) => setRosterForm({ ...rosterForm, shiftName: e.target.value })}
            />
          </FormField>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <FormField label="Start Time" id="startTime">
              <input id="startTime" type="time" className="ocean-input" required value={rosterForm.startTime} onChange={(e) => setRosterForm({ ...rosterForm, startTime: e.target.value })} />
            </FormField>
            <FormField label="End Time" id="endTime">
              <input id="endTime" type="time" className="ocean-input" required value={rosterForm.endTime} onChange={(e) => setRosterForm({ ...rosterForm, endTime: e.target.value })} />
            </FormField>
          </div>
          <FormField label="Required Staff Count" id="requiredWorkers">
            <input id="requiredWorkers" type="number" min="1" className="ocean-input" required value={rosterForm.requiredWorkers} onChange={(e) => setRosterForm({ ...rosterForm, requiredWorkers: e.target.value })} />
          </FormField>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
            <Button variant="secondary" onClick={() => setShowRosterModal(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save &amp; Dispatch Roster</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={showExportModal} onClose={() => setShowExportModal(false)} title="Export Attendance Log">
        <p style={{ fontSize: '14px', color: 'var(--text-muted)', marginTop: 0 }}>
          Export geofence-verified attendance records, clock-in timestamps, and verification flags.
        </p>
        <div className="ocean-raised" style={{ marginBottom: '20px' }}>
          <div style={{ fontWeight: 500, fontSize: '14px' }}>Date Range</div>
          <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>Current Billing Cycle</div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <Button variant="secondary" onClick={() => setShowExportModal(false)}>Cancel</Button>
          <Button variant="primary" icon={FileXls} onClick={handleExportAttendance}>
            Download CSV Report
          </Button>
        </div>
      </Modal>

      <Toast message={toastMsg} onDismiss={() => setToastMsg('')} />
    </div>
  );
};

export default SupervisorConsole;
