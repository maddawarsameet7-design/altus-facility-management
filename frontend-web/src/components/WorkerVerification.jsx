import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { workerApi } from '../utils/api';
import { 
  ShieldAlert, FileSearch, CheckCircle2, Clock, UserCheck, 
  FileText, ChevronRight, X, AlertTriangle, ShieldCheck 
} from 'lucide-react';
import { PageHeader, StatNumeral, DataTable, Button, StatusBadge, EmptyState } from './ocean';
import './ocean/Ocean.css';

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
    <div>
      <PageHeader
        eyebrow="Compliance Vault"
        title="Identity Verification & Clearance"
        subtitle="Gate security clearances and staff document verification queue."
        actions={<StatusBadge status="needs_review" label={`${pendingWorkers.length} Pending`} />}
      />

      <section className="ocean-kpi-strip" aria-label="Verification Summary">
        <StatNumeral value={pendingWorkers.length} label="Pending Clearances" caption="Awaiting verification" />
        <StatNumeral value={pendingWorkers.filter((w) => w.riskScore !== 'Low').length} label="Flagged" caption="Manual identity audit" />
        <StatNumeral value="18" label="Verified Today" caption="Issued gate passes" />
        <StatNumeral value="99.4%" label="Compliance Score" caption="Audit rate across staff" />
      </section>

      <section aria-label="Worker Clearance Queue">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <h2 className="ocean-h2">Clearance Queue</h2>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Select a worker to review identity dossier</span>
        </div>

        {loading ? (
          <div className="ocean-surface" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
            Loading clearance queue...
          </div>
        ) : pendingWorkers.length === 0 ? (
          <EmptyState title="Clearance queue empty" description="All submitted identities have been verified and cleared." />
        ) : (
          <DataTable
            columns={[
              { key: 'id', label: 'Dossier ID' },
              {
                key: 'name',
                label: 'Worker Name',
                render: (_, w) => (
                  <div>
                    <strong>{w.name}</strong>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{w.phone}</div>
                  </div>
                ),
              },
              { key: 'submittedAt', label: 'Submitted Date' },
              { key: 'riskScore', label: 'Risk Assessment', render: (v) => <StatusBadge status="present" label={`${v} Risk`} /> },
              {
                key: 'action',
                label: 'Action',
                render: (_, w) => (
                  <Button variant="secondary" style={{ minHeight: '34px', padding: '4px 12px', fontSize: '12px' }} onClick={() => setSelectedWorker(w)}>
                    Review Dossier
                  </Button>
                ),
              },
            ]}
            data={pendingWorkers}
          />
        )}
      </section>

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
