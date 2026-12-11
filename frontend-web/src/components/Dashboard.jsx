import React, { useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  ChatCircle,
  FileText,
  Phone,
  Plus,
  Pulse,
  WarningCircle,
} from '@phosphor-icons/react';
import { useNavigate } from 'react-router-dom';
import ReportIssueModal from './ReportIssueModal';
import BookingWizard from './BookingWizard';
import { Button, DataTable, EmptyState, PageHeader, StatusBadge } from './ocean';
import './ocean/Ocean.css';

const Dashboard = ({ currentRole, requests = [], onBookingSuccess, setActiveChat }) => {
  const [showWizard, setShowWizard] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const navigate = useNavigate();

  const activeRequests = requests.filter((r) => r.status !== 'Resolved');
  const resolvedRequests = requests.filter((r) => r.status === 'Resolved');

  return (
    <div style={{ display: 'grid', gap: '18px' }}>
      <PageHeader
        eyebrow="Resident Console"
        title="Society Services & Requests"
        subtitle="Instant access to facility maintenance, housekeeping, and security assistance."
        actions={
          <>
            <Button variant="primary" icon={Plus} onClick={() => setShowWizard(true)}>
              Request Service
            </Button>
            {currentRole === 'member' && (
              <Button variant="secondary" icon={WarningCircle} onClick={() => setShowReportModal(true)}>
                Raise Issue
              </Button>
            )}
            <Button variant="secondary" icon={FileText} onClick={() => navigate('/tickets')}>
              My Tickets ({requests.length})
            </Button>
          </>
        }
      />

      {/* Single Horizontal Summary Strip (not a grid of identical cards) */}
      <section
        aria-label="Resident Summary"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-hairline)',
          borderRadius: 'var(--radius-panel)',
        }}
      >
        {[
          ['Active Requests', String(activeRequests.length), 'In triage or progress'],
          ['Fulfilled Services', String(resolvedRequests.length), 'Completed orders'],
          ['Response Time', '< 30m', 'Average staff dispatch'],
          ['Gate Security', '3 / 3', 'Main & Rear Gate active'],
        ].map(([label, val, sub], idx) => (
          <div
            key={label}
            style={{
              padding: '14px 16px',
              borderRight: idx < 3 ? '1px solid var(--border-hairline)' : 'none',
            }}
          >
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {label}
            </div>
            <div className="tabular-nums" style={{ fontFamily: 'var(--font-display)', fontSize: '24px', fontWeight: 600, marginTop: '4px' }}>
              {val}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>{sub}</div>
          </div>
        ))}
      </section>

      <section aria-label="Service Requests Feed">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <h2 className="ocean-h2" style={{ margin: 0 }}>Active Society Services &amp; Orders</h2>
          <Button variant="quiet" onClick={() => navigate('/tickets')}>View Full History</Button>
        </div>

        {requests.length === 0 ? (
          <EmptyState
            icon={Pulse}
            title="No active service requests"
            description="Tap Request Service above to schedule facility maintenance."
            action={<Button variant="primary" icon={Plus} onClick={() => setShowWizard(true)}>Request Service</Button>}
          />
        ) : (
          <DataTable
            caption="Active Society Services and Orders"
            columns={[
              {
                key: 'service',
                label: 'Service & Location',
                render: (val, row) => (
                  <div>
                    <div style={{ fontWeight: 500 }}>{val || row.title || 'Facility Service'}</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{row.location || 'Common Area'}</div>
                  </div>
                ),
              },
              { key: 'cost', label: 'Charge', numeric: true, render: (v) => v || '--' },
              { key: 'progress', label: 'Progress', numeric: true, render: (v) => (v !== undefined ? `${v}%` : '--') },
              {
                key: 'worker',
                label: 'Assigned Staff',
                render: (w) => (w ? `${w.name} (${w.rating || '4.8'})` : 'Pending assignment'),
              },
              {
                key: 'status',
                label: 'Status',
                render: (val) => (
                  <StatusBadge
                    status={val === 'Resolved' ? 'present' : (val === 'In Progress' ? 'late' : 'unfilled')}
                    label={val || 'Requested'}
                  />
                ),
              },
              {
                key: 'actions',
                label: 'Contact',
                render: (_, item) =>
                  item.worker ? (
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <a href={`tel:${item.worker.phone}`} className="ocean-btn ocean-btn--secondary ocean-btn--icon" title="Call Worker" aria-label="Call Worker">
                        <Phone size={15} weight="regular" />
                      </a>
                      <Button variant="secondary" className="ocean-btn--icon" onClick={() => setActiveChat(item)} title="Chat with Worker" aria-label="Chat with Worker">
                        <ChatCircle size={15} weight="regular" />
                      </Button>
                    </div>
                  ) : (
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>—</span>
                  ),
              },
            ]}
            data={requests}
          />
        )}
      </section>

      <AnimatePresence>
        {showWizard && (
          <BookingWizard
            currentRole={currentRole}
            onClose={() => setShowWizard(false)}
            onSuccess={onBookingSuccess}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showReportModal && (
          <ReportIssueModal
            onClose={() => setShowReportModal(false)}
            onSubmit={() => setShowReportModal(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default Dashboard;
