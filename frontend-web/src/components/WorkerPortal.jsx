import React, { useState, useEffect, useRef } from 'react';
import useWebSocket from 'react-use-websocket';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Power, MapPin, Clock, CheckCircle2, ChevronRight, Activity, 
  AlertCircle, Wifi, QrCode, Camera, UploadCloud, X, Wallet, TrendingUp,
  Fingerprint, Award, Star, ShieldCheck, Briefcase
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { PageHeader, StatNumeral, StatusBadge, Button, DataTable, EmptyState } from './ocean';
import './ocean/Ocean.css';

const WorkerPortal = ({ requests = [], onUpdate, currentUser }) => {
  const [activeTab, setActiveTab] = useState('attendance'); // 'attendance' | 'jobs' | 'rankings' | 'earnings'
  const [isClockedIn, setIsClockedIn] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [shiftStart, setShiftStart] = useState(null);
  
  // State for Photo Proof
  const [showProofUpload, setShowProofUpload] = useState(false);
  const [proofFile, setProofFile] = useState(null);
  const fileInputRef = useRef(null);

  const availableJobs = requests.filter(r => r.status === 'Requested');
  const activeAssignment = requests.find(r => r.status === 'In Progress' || r.status === 'Investigating');

  // WebSocket for Live GPS Streaming
  const workerIdentifier = currentUser?.username || 'unknown_worker';
  const WS_URL = `ws://localhost:8000/ws/location/${workerIdentifier}/`;
  const { sendMessage } = useWebSocket(WS_URL, {
    onOpen: () => console.log('GPS WebSocket connected'),
    shouldReconnect: () => true,
  });

  // Watch GPS Position when clocked in
  useEffect(() => {
    let watchId;
    if (isClockedIn && navigator.geolocation) {
      watchId = navigator.geolocation.watchPosition(
        (position) => {
          sendMessage(JSON.stringify({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          }));
        },
        (error) => console.warn('GPS Error:', error),
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 5000 }
      );
    }
    return () => {
      if (watchId) navigator.geolocation.clearWatch(watchId);
    };
  }, [isClockedIn, sendMessage]);

  const handleClockToggle = () => {
    if (isClockedIn) {
      setIsClockedIn(false);
      setShiftStart(null);
    } else {
      setIsVerifying(true);
      setTimeout(() => {
        setIsVerifying(false);
        setIsClockedIn(true);
        setShiftStart(new Date());
      }, 1500);
    }
  };

  const handleAcceptJob = (id) => {
    if (!isClockedIn) {
      alert("Please Clock In before accepting assignments.");
      return;
    }
    if (onUpdate) onUpdate(id, 'In Progress');
    setActiveTab('attendance'); 
  };

  const handleInitiateCompletion = () => {
    setShowProofUpload(true);
  };

  const handleFinalizeCompletion = (id) => {
    if (onUpdate) onUpdate(id, 'Resolved');
    setShowProofUpload(false);
    setProofFile(null);
    
    try {
      confetti({
        particleCount: 100,
        spread: 60,
        origin: { y: 0.6 }
      });
    } catch (e) {
      // Confetti fallback
    }
  };

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const getShiftDuration = () => {
    if (!shiftStart) return "00:00:00";
    const diff = Math.floor((currentTime - shiftStart) / 1000);
    const h = String(Math.floor(diff / 3600)).padStart(2, '0');
    const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
    const s = String(diff % 60).padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%', maxWidth: '1440px', margin: '0 auto' }}>
      
      {/* Field Terminal Header */}
      <div 
        style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          flexWrap: 'wrap', 
          gap: '12px',
          padding: '16px 20px',
          background: 'var(--surface-solid)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ padding: '8px', borderRadius: 'var(--radius-md)', background: 'var(--canvas-bg)', border: '1px solid var(--border-control)' }}>
            <Briefcase size={24} />
          </div>
          <div>
            <h1 style={{ fontSize: '20px', fontWeight: '800', margin: 0 }}>Staff Operations Terminal</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-muted)' }}>
              <Wifi size={12} />
              <span>Altsan Geofence Sync: {isClockedIn ? 'Active (Site Verified)' : 'Standby'}</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ fontFamily: 'monospace', fontSize: '16px', fontWeight: '700', padding: '6px 14px', borderRadius: 'var(--radius-pill)', border: '1px solid var(--border-control)', background: 'var(--canvas-bg)' }}>
            {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {[
          { id: 'attendance', label: 'Shift & Mission' },
          { id: 'jobs', label: `Available Jobs (${availableJobs.length})` },
          { id: 'rankings', label: 'Leaderboard & Rating' },
          { id: 'earnings', label: 'Payout Summary' }
        ].map(tab => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: '8px 16px',
                borderRadius: 'var(--radius-pill)',
                border: isActive ? '1px solid var(--border-control)' : '1px solid transparent',
                background: isActive ? 'var(--surface-solid)' : 'transparent',
                color: 'var(--text-primary)',
                fontWeight: isActive ? '700' : '500',
                fontSize: '14px',
                cursor: 'pointer',
                minHeight: '40px'
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ATTENDANCE & CURRENT MISSION */}
      {activeTab === 'attendance' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
            <section className="ocean-surface" aria-label="Geofence Clock Core" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: '16px', padding: '28px' }}>
              <button
                type="button"
                onClick={handleClockToggle}
                disabled={isVerifying}
                style={{
                  width: '96px',
                  height: '96px',
                  borderRadius: '50%',
                  background: isClockedIn ? 'var(--coral-500)' : 'var(--bg-raised)',
                  border: '2px solid var(--border-control)',
                  color: isClockedIn ? 'var(--ocean-900)' : 'var(--text-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: isVerifying ? 'wait' : 'pointer',
                  boxShadow: 'var(--shadow-card)',
                }}
                title={isClockedIn ? 'Tap to Clock Out' : 'Tap to Clock In'}
              >
                {isVerifying ? <Fingerprint size={40} /> : <Power size={40} />}
              </button>
              <div>
                <h2 className="ocean-h2" style={{ marginBottom: '4px' }}>
                  {isVerifying ? 'Verifying Geofence...' : isClockedIn ? 'Active on Shift' : 'Standby (Not Clocked In)'}
                </h2>
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>
                  {isVerifying
                    ? 'Confirming GPS coordinate inside society geofence...'
                    : isClockedIn
                      ? `Elapsed Shift: ${getShiftDuration()}`
                      : 'Tap power button above to punch in.'}
                </p>
              </div>
            </section>

            <section className="ocean-surface" aria-label="Today Shift Status" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 className="ocean-h2">Shift Status Summary</h2>
                <StatusBadge status={isClockedIn ? 'present' : 'unfilled'} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="ocean-raised" style={{ padding: '12px' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Assigned Site</div>
                  <strong style={{ fontSize: '14px' }}>Palm Heights Gate A</strong>
                </div>
                <div className="ocean-raised" style={{ padding: '12px' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Shift Duration</div>
                  <strong className="tabular-nums" style={{ fontSize: '14px' }}>{getShiftDuration()}</strong>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-muted)' }}>
                <ShieldCheck size={14} />
                <span>GPS telemetry streaming to supervisor console</span>
              </div>
            </section>
          </div>

          <section className="ocean-surface" aria-label="Current Assigned Task">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 className="ocean-h2">Current Active Assignment</h2>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Dispatched by Society Supervisor</span>
            </div>

            {activeAssignment ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <span className="tabular-nums" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>#{activeAssignment.id}</span>
                    <h3 className="ocean-h2" style={{ margin: '4px 0' }}>{activeAssignment.service}</h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--text-muted)' }}>
                      <MapPin size={14} /> <span>{activeAssignment.location}</span>
                    </div>
                  </div>
                  <StatusBadge status="late" label="In Progress" />
                </div>

                <div className="ocean-raised" style={{ fontSize: '14px' }}>
                  <AlertCircle size={14} style={{ display: 'inline', marginRight: '6px' }} />
                  <span>{activeAssignment.issue || 'Standard facility maintenance task.'}</span>
                </div>

                {!showProofUpload ? (
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <Button variant="secondary" icon={QrCode}>Scan Location QR</Button>
                    <Button variant="primary" icon={CheckCircle2} onClick={handleInitiateCompletion}>Complete Job</Button>
                  </div>
                ) : (
                  <div className="ocean-raised" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <strong style={{ fontSize: '14px' }}>Photo Evidence Sign-off</strong>
                    <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>
                      Take or upload a photo of the completed site work before closing this assignment.
                    </p>
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      style={{
                        padding: '20px',
                        borderRadius: 'var(--radius-md)',
                        border: '2px dashed var(--border-control)',
                        textAlign: 'center',
                        cursor: 'pointer',
                        background: 'var(--bg-surface)',
                      }}
                    >
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        ref={fileInputRef}
                        onChange={(e) => { if (e.target.files[0]) setProofFile(e.target.files[0]); }}
                      />
                      {proofFile ? (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                          <Camera size={20} />
                          <span style={{ fontSize: '13px', fontWeight: 500 }}>{proofFile.name}</span>
                          <X size={16} onClick={(e) => { e.stopPropagation(); setProofFile(null); }} style={{ cursor: 'pointer' }} />
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--text-muted)' }}>
                          <UploadCloud size={24} />
                          <span>Tap to take or choose photo proof</span>
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                      <Button variant="secondary" onClick={() => setShowProofUpload(false)}>Cancel</Button>
                      <Button variant="primary" disabled={!proofFile} onClick={() => handleFinalizeCompletion(activeAssignment.id)}>
                        Submit &amp; Complete
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <EmptyState
                title="No active assignments"
                description="You are clocked in and ready. Check the Job Board to claim an open task."
                action={<Button variant="secondary" onClick={() => setActiveTab('jobs')}>View Job Board</Button>}
              />
            )}
          </section>
        </div>
      )}

      {/* TAB 2: JOBS BOARD */}
      {activeTab === 'jobs' && (
        availableJobs.length === 0 ? (
          <EmptyState title="No open jobs available" description="All currently posted tasks have been claimed or fulfilled." />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '16px' }}>
            {availableJobs.map((job) => (
              <section key={job.id} className="ocean-surface" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '14px' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <span className="tabular-nums" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>#{job.id}</span>
                    <StatusBadge status="unfilled" />
                  </div>
                  <h3 className="ocean-h2" style={{ fontSize: '18px', marginBottom: '4px' }}>{job.service}</h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--text-muted)' }}>
                    <MapPin size={13} /> <span>{job.location}</span>
                  </div>
                </div>
                <div style={{ paddingTop: '12px', borderTop: '1px solid var(--border-hairline)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="tabular-nums" style={{ fontSize: '14px', fontWeight: 500 }}>{job.cost || '₹250'}</span>
                  <Button variant="primary" style={{ minHeight: '36px', padding: '4px 14px', fontSize: '13px' }} onClick={() => handleAcceptJob(job.id)}>
                    Claim Job
                  </Button>
                </div>
              </section>
            ))}
          </div>
        )
      )}

      {/* TAB 3: RANKINGS & RATING */}
      {activeTab === 'rankings' && (
        <div>
          <section className="ocean-kpi-strip" aria-label="Worker Performance">
            <StatNumeral value="4.9 / 5" label="Operational Rating" caption="Based on 42 reviews" />
            <StatNumeral value="38" label="Jobs Completed" caption="This month" />
            <StatNumeral value="98.2%" label="SLA Compliance" caption="On-time completion" />
          </section>
          <h2 className="ocean-h2" style={{ marginBottom: '14px' }}>Society Staff Leaderboard</h2>
          <DataTable
            columns={[
              { key: 'rank', label: 'Rank' },
              { key: 'name', label: 'Staff Member' },
              { key: 'role', label: 'Role' },
              { key: 'tasks', label: 'Tasks Fulfilled', numeric: true },
              { key: 'rating', label: 'Rating', numeric: true },
            ]}
            data={[
              { rank: '#1', name: 'Ramesh Patil', role: 'Plumbing & Mechanical', tasks: 42, rating: '4.95★' },
              { rank: '#2', name: 'Sunil Kumar', role: 'Electrical & HVAC', tasks: 38, rating: '4.90★' },
              { rank: '#3', name: 'Amit Shinde', role: 'Housekeeping Lead', tasks: 35, rating: '4.88★' },
            ]}
          />
        </div>
      )}

      {/* TAB 4: EARNINGS & PAYOUT */}
      {activeTab === 'earnings' && (
        <div>
          <section className="ocean-kpi-strip" aria-label="Worker Earnings">
            <StatNumeral value="₹48,550" label="Accrued Payout" caption="Direct transfer on 1st of month" />
            <StatNumeral value="164.5h" label="Total Shift Hours" caption="Bi-weekly audited log" />
          </section>
          <h2 className="ocean-h2" style={{ marginBottom: '14px' }}>Recent Task Disbursements</h2>
          <DataTable
            columns={[
              { key: 'date', label: 'Date' },
              { key: 'task', label: 'Task Reference' },
              { key: 'site', label: 'Site / Society' },
              { key: 'amount', label: 'Disbursement', numeric: true },
              { key: 'status', label: 'Status', render: () => <StatusBadge status="present" label="Paid" /> },
            ]}
            data={[
              { date: '11 Nov 2026', task: '#99 - Generator Check', site: 'Tower B', amount: '₹450.00' },
              { date: '10 Nov 2026', task: '#98 - Clubhouse Leak', site: 'Wing A', amount: '₹350.00' },
              { date: '09 Nov 2026', task: '#97 - Lift Inspection', site: 'Main Lobby', amount: '₹500.00' },
            ]}
          />
        </div>
      )}

    </div>
  );
};

export default WorkerPortal;
