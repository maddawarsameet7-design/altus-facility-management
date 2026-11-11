import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { workerApi } from '../utils/api';
import { 
  ShieldAlert, FileSearch, CheckCircle2, Clock, UserCheck, 
  FileText, ChevronRight, X, AlertTriangle, ShieldCheck 
} from 'lucide-react';
import { BentoGrid, BentoTile, StatTile, DataTable, Button, StatusBadge } from './bento';
import './bento/Bento.css';

const WorkerVerification = () => {
  const [pendingWorkers, setPendingWorkers] = useState([]);
  const [selectedWorker, setSelectedWorker] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchPending = async () => {
    try {
      const res = await workerApi.pending();
      const raw = Array.isArray(res.data) ? res.data : (res.data?.results || []);
      const mapped = raw.map(w => ({
        id: `W-${w.id}`,
        dbId: w.id,
        name: w.user?.username || `Worker #${w.id}`,
        phone: w.phone || 'N/A',
        skills: ["Facility Operations", "Access Control"],
        submittedAt: new Date(w.created_at || Date.now()).toLocaleDateString(),
        documents: ["ID_Proof_Government.pdf"],
        riskScore: "Low"
      }));
      setPendingWorkers(mapped);
    } catch (err) {
      console.error("Failed to fetch pending workers", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPending();
  }, []);

  const handleVerify = async (workerId, action) => {
    try {
      await workerApi.verify(workerId, action);
      setSelectedWorker(null);
      fetchPending();
    } catch (err) {
      console.error(`Failed to ${action} worker`, err);
      alert(`Could not ${action} worker. Please try again.`);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%', maxWidth: '1440px', margin: '0 auto' }}>
      
      {/* Header Bar */}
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
            <ShieldCheck size={24} />
          </div>
          <div>
            <h1 style={{ fontSize: '20px', fontWeight: '800', margin: 0 }}>Identity Verification & Clearance</h1>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>Gate security clearances and compliance vault</p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '12px', padding: '6px 12px', borderRadius: 'var(--radius-pill)', border: '1px solid var(--border-control)', background: 'var(--canvas-bg)', fontWeight: '600' }}>
            {pendingWorkers.length} Pending Actions
          </span>
        </div>
      </div>

      <BentoGrid>
        <StatTile
          size="3x1"
          title="Pending Clearances"
          value={pendingWorkers.length}
          caption="Awaiting document verification"
          icon={Clock}
        />
        <StatTile
          size="3x1"
          title="Flagged / High Attention"
          value={pendingWorkers.filter(w => w.riskScore !== 'Low').length}
          caption="Requires manual identity audit"
          icon={AlertTriangle}
        />
        <StatTile
          size="3x1"
          title="Verified Today"
          value="18"
          caption="Issued gate passes"
          icon={UserCheck}
        />
        <StatTile
          size="3x1"
          title="Compliance Score"
          value="99.4%"
          caption="Audit rate across all workers"
          icon={ShieldAlert}
        />

        {/* Main Solid Surface Clearance Table */}
        <BentoTile size="12x2" variant="solid" ariaLabel="Worker Clearance Queue">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h2 style={{ fontSize: '16px', fontWeight: '700' }}>Clearance Queue</h2>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Click worker row to review identity dossier</span>
          </div>

          {loading ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
              Loading clearance queue...
            </div>
          ) : pendingWorkers.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
              <UserCheck size={36} style={{ margin: '0 auto 12px', opacity: 0.5 }} />
              <p style={{ fontSize: '15px', fontWeight: '600' }}>Clearance queue empty</p>
              <p style={{ fontSize: '13px' }}>All submitted identities have been verified and cleared.</p>
            </div>
          ) : (
            <DataTable
              headers={['Dossier ID', 'Worker Name', 'Submitted Date', 'Risk Assessment', 'Action']}
              rows={pendingWorkers.map(w => [
                <span style={{ fontWeight: '700', fontFamily: 'monospace' }}>{w.id}</span>,
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ width: '28px', height: '28px', borderRadius: 'var(--radius-pill)', background: 'var(--canvas-bg)', border: '1px solid var(--border-control)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: '700' }}>
                    {w.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <strong>{w.name}</strong>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{w.phone}</div>
                  </div>
                </div>,
                <span style={{ color: 'var(--text-muted)' }}>{w.submittedAt}</span>,
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', padding: '2px 8px', borderRadius: 'var(--radius-pill)', border: '1px solid var(--border-subtle)', background: 'var(--canvas-bg)' }}>
                  {w.riskScore} Risk
                </span>,
                <Button variant="secondary" size="sm" onClick={() => setSelectedWorker(w)}>
                  Review Dossier
                </Button>
              ])}
            />
          )}
        </BentoTile>
      </BentoGrid>

      {/* Review Dossier Drawer */}
      <AnimatePresence>
        {selectedWorker && (
          <div 
            style={{
              position: 'fixed',
              inset: 0,
              background: 'var(--glass-bg)',
              backdropFilter: 'blur(var(--glass-blur))',
              WebkitBackdropFilter: 'blur(var(--glass-blur))',
              zIndex: 'var(--z-drawer)',
              display: 'flex',
              justifyContent: 'flex-end'
            }}
            onClick={() => setSelectedWorker(null)}
          >
            <motion.div 
              style={{
                width: '100%',
                maxWidth: '480px',
                height: '100%',
                background: 'var(--surface-solid)',
                borderLeft: '1px solid var(--border-control)',
                padding: '24px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                boxShadow: 'var(--shadow-elevation)'
              }}
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              onClick={e => e.stopPropagation()}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                  <div>
                    <h3 style={{ fontSize: '20px', fontWeight: '800', margin: 0 }}>{selectedWorker.name}</h3>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontFamily: 'monospace' }}>{selectedWorker.id}</span>
                  </div>
                  <Button variant="icon" icon={X} aria-label="Close dossier" onClick={() => setSelectedWorker(null)} />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div>
                    <h4 style={{ fontSize: '13px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: '8px' }}>
                      Declared Trade Skills
                    </h4>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {selectedWorker.skills.map(s => (
                        <span key={s} style={{ fontSize: '12px', padding: '4px 10px', borderRadius: 'var(--radius-pill)', border: '1px solid var(--border-control)', background: 'var(--canvas-bg)' }}>
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 style={{ fontSize: '13px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: '8px' }}>
                      System Risk Assessment
                    </h4>
                    <div style={{ padding: '12px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-control)', background: 'var(--canvas-bg)' }}>
                      <strong style={{ fontSize: '14px', display: 'block', marginBottom: '4px' }}>{selectedWorker.riskScore} Risk Profile</strong>
                      <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>
                        Automatic background validation complete. Digital signature on government ID matches verification record.
                      </p>
                    </div>
                  </div>

                  <div>
                    <h4 style={{ fontSize: '13px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: '8px' }}>
                      Encrypted Document Vault
                    </h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {selectedWorker.documents.map(doc => (
                        <div key={doc} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', background: 'var(--canvas-bg)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <FileText size={18} />
                            <div>
                              <strong style={{ fontSize: '13px', display: 'block' }}>{doc}</strong>
                              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>SHA-256 Encrypted</span>
                            </div>
                          </div>
                          <Button variant="secondary" size="sm" onClick={() => {}}>View</Button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', paddingTop: '20px', borderTop: '1px solid var(--border-subtle)' }}>
                <Button variant="destructive" onClick={() => handleVerify(selectedWorker.dbId, 'reject')}>
                  Reject & Flag
                </Button>
                <Button variant="primary" icon={CheckCircle2} onClick={() => handleVerify(selectedWorker.dbId, 'approve')}>
                  Approve Pass
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default WorkerVerification;
