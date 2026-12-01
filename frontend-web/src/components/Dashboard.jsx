import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Plus, 
  Settings, 
  MapPin, 
  ChevronRight,
  AlertCircle, 
  FileText, 
  Phone, 
  Star as StarIcon, 
  MessageCircle, 
  CreditCard,
  Clock,
  CheckCircle2,
  ShieldCheck,
  Activity
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import useWebSocket from 'react-use-websocket';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useNavigate } from 'react-router-dom';
import ReportIssueModal from './ReportIssueModal';
import BookingWizard from './BookingWizard';
import { PageHeader, StatNumeral, StatusBadge, Button, EmptyState } from './ocean';
import './ocean/Ocean.css';

const Dashboard = ({ currentRole, requests = [], onBookingSuccess, setShowReviewFor, setActiveChat, setActiveCheckout }) => {
  const [showWizard, setShowWizard] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const navigate = useNavigate();

  // Fix for Leaflet marker icon in React
  const customIcon = new L.Icon({
    iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
    iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
  });

  const activeRequests = requests.filter(r => r.status !== 'Resolved');
  const resolvedRequests = requests.filter(r => r.status === 'Resolved');

  return (
    <div>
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
              <Button variant="secondary" icon={AlertCircle} onClick={() => setShowReportModal(true)}>
                Raise Issue
              </Button>
            )}
            <Button variant="secondary" icon={FileText} onClick={() => navigate('/tickets')}>
              My Tickets ({requests.length})
            </Button>
          </>
        }
      />

      <section className="ocean-kpi-strip" aria-label="Resident Summary">
        <StatNumeral value={activeRequests.length} label="Active Requests" caption="In triage or progress" />
        <StatNumeral value={resolvedRequests.length} label="Fulfilled Services" caption="Completed resident orders" />
        <StatNumeral value="< 30m" label="Response Time" caption="Average staff dispatch" />
        <StatNumeral value="3 / 3" label="Gate Security" caption="Main & Rear Gate active" />
      </section>

      <section aria-label="Service Requests Feed">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h2 className="ocean-h2">Active Society Services &amp; Orders</h2>
          <Button variant="quiet" onClick={() => navigate('/tickets')}>View Full History</Button>
        </div>

        {requests.length === 0 ? (
          <EmptyState
            title="No active service requests"
            description="Tap Request Service above to schedule facility maintenance."
            action={<Button variant="primary" icon={Plus} onClick={() => setShowWizard(true)}>Request Service</Button>}
          />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '16px' }}>
            {requests.map((item) => {
              const Icon = item.icon || Activity;
              return (
                <div key={item.id} className="ocean-surface" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '12px' }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div className="ocean-raised" style={{ padding: '8px', borderRadius: 'var(--radius-sm)' }}>
                          <Icon size={16} />
                        </div>
                        <div>
                          <strong style={{ fontSize: '15px' }}>{item.service}</strong>
                          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{item.location}</div>
                        </div>
                      </div>
                      <StatusBadge status={item.status === 'Resolved' ? 'present' : (item.status === 'In Progress' ? 'late' : 'unfilled')} label={item.status} />
                    </div>

                    <div className="tabular-nums" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-muted)', marginTop: '8px' }}>
                      <span>Charge: {item.cost}</span>
                      <span>Progress: {item.progress}%</span>
                    </div>

                    <div style={{ width: '100%', height: '6px', borderRadius: 'var(--radius-pill)', background: 'var(--bg-raised)', overflow: 'hidden', marginTop: '6px' }}>
                      <div style={{ width: `${item.progress}%`, height: '100%', background: 'var(--coral-500)' }} />
                    </div>
                  </div>

                  {item.worker && (
                    <div style={{ paddingTop: '10px', borderTop: '1px solid var(--border-hairline)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'var(--coral-500)', color: 'var(--ocean-900)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 600 }}>
                          {item.worker.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontSize: '13px', fontWeight: 500 }}>{item.worker.name}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{item.worker.rating}★ • Assigned</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <a href={`tel:${item.worker.phone}`} className="ocean-btn ocean-btn--secondary" style={{ minHeight: '36px', padding: '4px 10px' }} title="Call Worker">
                          <Phone size={14} />
                        </a>
                        <Button variant="secondary" style={{ minHeight: '36px', padding: '4px 10px' }} onClick={(e) => { e.stopPropagation(); setActiveChat(item); }} title="Chat with Worker">
                          <MessageCircle size={14} />
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Modals */}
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
