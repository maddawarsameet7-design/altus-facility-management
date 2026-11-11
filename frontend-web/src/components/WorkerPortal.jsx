import React, { useState, useEffect, useRef } from 'react';
import useWebSocket from 'react-use-websocket';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Power, MapPin, Clock, CheckCircle2, ChevronRight, Activity, 
  AlertCircle, Wifi, QrCode, Camera, UploadCloud, X, Wallet, TrendingUp,
  Fingerprint, Award, Star, ShieldCheck, Briefcase
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { BentoGrid, BentoTile, StatTile, StatusBadge, Button, DataTable } from './bento';
import './bento/Bento.css';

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

      {/* ── TAB 1: ATTENDANCE & CURRENT MISSION ── */}
      {activeTab === 'attendance' && (
        <BentoGrid>
          {/* Clock In / Out Bento Tile (6x2 Glass) */}
          <BentoTile size="6x2" variant="glass" ariaLabel="Geofence Clock Core">
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', textAlign: 'center', gap: '16px' }}>
              <button
                onClick={handleClockToggle}
                disabled={isVerifying}
                style={{
                  width: '96px',
                  height: '96px',
                  borderRadius: '50%',
                  background: isClockedIn ? 'var(--surface-solid)' : 'var(--canvas-bg)',
                  border: '3px solid var(--border-control)',
                  color: 'var(--text-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: isVerifying ? 'wait' : 'pointer',
                  boxShadow: 'var(--shadow-elevation)',
                  transition: 'transform 0.15s ease'
                }}
                title={isClockedIn ? 'Tap to Clock Out' : 'Tap to Clock In'}
              >
                {isVerifying ? <Fingerprint size={42} /> : <Power size={42} />}
              </button>

              <div>
                <h3 style={{ fontSize: '18px', fontWeight: '800', margin: '0 0 4px' }}>
                  {isVerifying ? 'VERIFYING GEOFENCE...' : isClockedIn ? 'ACTIVE ON SHIFT' : 'STANDBY (NOT CLOCKED IN)'}
                </h3>
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>
                  {isVerifying ? 'Confirming GPS coordinate inside society geofence...' :
                   isClockedIn ? `Elapsed Shift: ${getShiftDuration()}` :
                   'Tap power button above to punch in.'}
                </p>
              </div>
            </div>
          </BentoTile>

          {/* Shift Stats (6x2) */}
          <BentoTile size="6x2" variant="solid" ariaLabel="Today's Shift Status">
            <div style={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: '16px', fontWeight: '700', margin: 0 }}>Shift Status Summary</h3>
                <StatusBadge status={isClockedIn ? 'present' : 'unfilled'} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', margin: '14px 0' }}>
                <div style={{ padding: '12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', background: 'var(--canvas-bg)' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Assigned Site</div>
                  <strong style={{ fontSize: '14px' }}>Palm Heights Gate A</strong>
                </div>
                <div style={{ padding: '12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', background: 'var(--canvas-bg)' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Shift Duration</div>
                  <strong style={{ fontSize: '14px' }}>{getShiftDuration()}</strong>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-muted)' }}>
                <ShieldCheck size={14} />
                <span>GPS telemetry streaming to supervisor console</span>
              </div>
            </div>
          </BentoTile>

          {/* Current Mission (12x2 Solid Surface) */}
          <BentoTile size="12x2" variant="solid" ariaLabel="Current Assigned Task">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: '700', margin: 0 }}>Current Active Assignment</h3>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Dispatched by Society Supervisor</span>
            </div>

            {activeAssignment ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <span style={{ fontSize: '11px', fontWeight: '700', padding: '3px 8px', borderRadius: 'var(--radius-pill)', border: '1px solid var(--border-subtle)', background: 'var(--canvas-bg)' }}>
                      #{activeAssignment.id}
                    </span>
                    <h4 style={{ fontSize: '18px', fontWeight: '700', margin: '6px 0 4px' }}>{activeAssignment.service}</h4>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--text-muted)' }}>
                      <MapPin size={14} /> <span>{activeAssignment.location}</span>
                    </div>
                  </div>

                  <StatusBadge status="late" />
                </div>

                <div style={{ padding: '12px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', background: 'var(--canvas-bg)', fontSize: '13px' }}>
                  <AlertCircle size={14} style={{ display: 'inline', marginRight: '6px' }} />
                  <span>{activeAssignment.issue || 'Standard facility maintenance task.'}</span>
                </div>

                {!showProofUpload ? (
                  <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                    <Button variant="secondary" icon={QrCode}>Scan Location QR</Button>
                    <Button variant="primary" icon={CheckCircle2} onClick={handleInitiateCompletion}>Complete Job</Button>
                  </div>
                ) : (
                  <div style={{ padding: '16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-control)', background: 'var(--canvas-bg)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <strong style={{ fontSize: '14px' }}>Photo Evidence Sign-off</strong>
                    <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>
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
                        background: 'var(--surface-solid)'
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
                          <span style={{ fontSize: '13px', fontWeight: '600' }}>{proofFile.name}</span>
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
                      <Button 
                        variant="primary" 
                        disabled={!proofFile} 
                        onClick={() => handleFinalizeCompletion(activeAssignment.id)}
                      >
                        Submit & Complete
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
                <CheckCircle2 size={36} style={{ margin: '0 auto 12px', opacity: 0.5 }} />
                <p style={{ fontSize: '15px', fontWeight: '600' }}>No active assignments</p>
                <p style={{ fontSize: '13px' }}>You are clocked in and ready. Check the Job Board to claim an open task.</p>
                <Button variant="secondary" size="sm" onClick={() => setActiveTab('jobs')}>View Job Board</Button>
              </div>
            )}
          </BentoTile>
        </BentoGrid>
      )}

      {/* ── TAB 2: JOBS BOARD ── */}
      {activeTab === 'jobs' && (
        <BentoGrid>
          {availableJobs.length === 0 ? (
            <BentoTile size="12x2" variant="solid" ariaLabel="Empty Job Board">
              <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
                <Briefcase size={36} style={{ margin: '0 auto 12px', opacity: 0.5 }} />
                <p style={{ fontSize: '15px', fontWeight: '600' }}>No open jobs available</p>
                <p style={{ fontSize: '13px' }}>All currently posted tasks have been claimed or fulfilled.</p>
              </div>
            </BentoTile>
          ) : (
            availableJobs.map(job => (
              <BentoTile key={job.id} size="4x2" variant="solid" ariaLabel={`Job #${job.id}`}>
                <div style={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                      <span style={{ fontSize: '11px', fontWeight: '700', padding: '3px 8px', borderRadius: 'var(--radius-pill)', border: '1px solid var(--border-subtle)', background: 'var(--canvas-bg)' }}>
                        #{job.id}
                      </span>
                      <StatusBadge status="unfilled" />
                    </div>

                    <h4 style={{ fontSize: '16px', fontWeight: '700', margin: '4px 0' }}>{job.service}</h4>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-muted)' }}>
                      <MapPin size={12} /> <span>{job.location}</span>
                    </div>
                  </div>

                  <div style={{ paddingTop: '12px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '12px', fontWeight: '700' }}>{job.cost || '₹250'}</span>
                    <Button variant="primary" size="sm" onClick={() => handleAcceptJob(job.id)}>
                      Claim Job
                    </Button>
                  </div>
                </div>
              </BentoTile>
            ))
          )}
        </BentoGrid>
      )}

      {/* ── TAB 3: RANKINGS & RATING ── */}
      {activeTab === 'rankings' && (
        <BentoGrid>
          <StatTile
            size="4x1"
            title="Operational Rating"
            value="4.9 / 5.0"
            caption="Based on 42 resident reviews"
            icon={Star}
          />
          <StatTile
            size="4x1"
            title="Jobs Completed"
            value="38"
            caption="This month"
            icon={Award}
          />
          <StatTile
            size="4x1"
            title="SLA Compliance"
            value="98.2%"
            caption="On-time completion rate"
            icon={CheckCircle2}
          />

          <BentoTile size="12x2" variant="solid" ariaLabel="Monthly Quality Leaderboard">
            <h3 style={{ fontSize: '16px', fontWeight: '700', marginBottom: '14px' }}>Society Staff Leaderboard</h3>
            <DataTable
              headers={['Rank', 'Staff Member', 'Role', 'Tasks Fulfilled', 'Rating']}
              rows={[
                [<strong>#1</strong>, <span>Ramesh Patil</span>, <span>Plumbing & Mechanical</span>, <span>42</span>, <span>⭐ 4.95</span>],
                [<strong>#2</strong>, <span>Sunil Kumar</span>, <span>Electrical & HVAC</span>, <span>38</span>, <span>⭐ 4.90</span>],
                [<strong>#3</strong>, <span>Amit Shinde</span>, <span>Housekeeping Lead</span>, <span>35</span>, <span>⭐ 4.88</span>]
              ]}
            />
          </BentoTile>
        </BentoGrid>
      )}

      {/* ── TAB 4: EARNINGS & PAYOUT ── */}
      {activeTab === 'earnings' && (
        <BentoGrid>
          <StatTile
            size="6x1"
            title="Accrued Payout (Current Period)"
            value="₹48,550.00"
            caption="Direct bank transfer on the 1st of next month"
            icon={Wallet}
          />
          <StatTile
            size="6x1"
            title="Total Shift Hours"
            value="164.5 hrs"
            caption="Bi-weekly audited shift log"
            icon={Clock}
          />

          <BentoTile size="12x2" variant="solid" ariaLabel="Disbursement History">
            <h3 style={{ fontSize: '16px', fontWeight: '700', marginBottom: '14px' }}>Recent Task Disbursements</h3>
            <DataTable
              headers={['Date', 'Task Reference', 'Site / Society', 'Disbursement', 'Status']}
              rows={[
                [<span>11 Nov 2026</span>, <span>#99 - Generator Check</span>, <span>Tower B</span>, <span>₹450.00</span>, <StatusBadge status="present" />],
                [<span>10 Nov 2026</span>, <span>#98 - Clubhouse Leak</span>, <span>Wing A</span>, <span>₹350.00</span>, <StatusBadge status="present" />],
                [<span>09 Nov 2026</span>, <span>#97 - Lift Inspection</span>, <span>Main Lobby</span>, <span>₹500.00</span>, <StatusBadge status="present" />]
              ]}
            />
          </BentoTile>
        </BentoGrid>
      )}

    </div>
  );
};

export default WorkerPortal;
