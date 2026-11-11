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
import { useNavigate } from 'react-router-dom';
import ReportIssueModal from './ReportIssueModal';
import BookingWizard from './BookingWizard';
import { BentoGrid, BentoTile, StatTile, StatusBadge, Button } from './bento';
import './bento/Bento.css';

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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%', maxWidth: '1440px', margin: '0 auto' }}>
      
      {/* Member Bento Grid */}
      <BentoGrid>
        {/* Hero Tile 6x2 */}
        <BentoTile size="6x2" variant="glass" ariaLabel="Resident Facility Status">
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 10px', borderRadius: 'var(--radius-pill)', border: '1px solid var(--border-control)', background: 'var(--surface-solid)', fontSize: '12px', fontWeight: '600' }}>
                  <ShieldCheck size={14} />
                  <span>Society Gate & Staff Operational</span>
                </div>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Palm Heights</span>
              </div>

              <h2 style={{ fontSize: '24px', fontWeight: '800', letterSpacing: '-0.5px', marginBottom: '6px' }}>
                Resident Service Console
              </h2>
              <p style={{ fontSize: '14px', color: 'var(--text-muted)', margin: 0 }}>
                Instant access to facility maintenance, housekeeping and security assistance.
              </p>
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', paddingTop: '16px' }}>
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
            </div>
          </div>
        </BentoTile>

        {/* Stat Tile: Active Requests */}
        <StatTile
          size="3x1"
          title="Active Requests"
          value={activeRequests.length}
          caption="Currently in triage or progress"
          icon={Activity}
        />

        {/* Stat Tile: Completed Requests */}
        <StatTile
          size="3x1"
          title="Fulfilled Services"
          value={resolvedRequests.length}
          caption="Completed resident orders"
          icon={CheckCircle2}
        />

        {/* Stat Tile: Society SLA */}
        <StatTile
          size="3x1"
          title="Response Time"
          value="< 30 min"
          caption="Average staff dispatch time"
          icon={Clock}
        />

        {/* Stat Tile: Security Guard Status */}
        <StatTile
          size="3x1"
          title="Gate Security"
          value="Active (3/3)"
          caption="Main & Rear Gate coverage"
          icon={ShieldCheck}
        />

        {/* Active Amenities and Service Requests List (12x2 Solid Surface) */}
        <BentoTile size="12x2" variant="solid" ariaLabel="Service Requests Feed">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div>
              <h3 style={{ fontSize: '16px', fontWeight: '700', margin: 0 }}>Active Society Services & Orders</h3>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>Live status of requested maintenance and amenities</p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => navigate('/tickets')}>View Full History</Button>
          </div>

          {requests.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
              <FileText size={36} style={{ margin: '0 auto 12px', opacity: 0.5 }} />
              <p style={{ fontSize: '15px', fontWeight: '600' }}>No active service requests</p>
              <p style={{ fontSize: '13px' }}>Tap "Request Service" above to schedule facility maintenance.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '14px' }}>
              {requests.map((item) => {
                const Icon = item.icon || Activity;
                return (
                  <div 
                    key={item.id}
                    style={{
                      padding: '16px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-control)',
                      background: 'var(--canvas-bg)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: '12px'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{ padding: '6px', borderRadius: 'var(--radius-sm)', background: 'var(--surface-solid)', border: '1px solid var(--border-subtle)' }}>
                            <Icon size={16} />
                          </div>
                          <div>
                            <strong style={{ fontSize: '14px' }}>{item.service}</strong>
                            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{item.location}</div>
                          </div>
                        </div>
                        <StatusBadge status={item.status === 'Resolved' ? 'present' : (item.status === 'In Progress' ? 'late' : 'unfilled')} />
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-muted)', marginTop: '8px' }}>
                        <span>Charge: {item.cost}</span>
                        <span>Progress: {item.progress}%</span>
                      </div>

                      {/* Patterned / Solid Progress Bar */}
                      <div style={{ width: '100%', height: '6px', borderRadius: 'var(--radius-pill)', background: 'var(--surface-solid)', border: '1px solid var(--border-subtle)', overflow: 'hidden', marginTop: '6px' }}>
                        <div style={{ width: `${item.progress}%`, height: '100%', background: 'var(--text-primary)' }} />
                      </div>
                    </div>

                    {/* Assigned Worker Info */}
                    {item.worker && (
                      <div style={{ paddingTop: '10px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{ width: '28px', height: '28px', borderRadius: 'var(--radius-pill)', background: 'var(--surface-solid)', border: '1px solid var(--border-control)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: '700' }}>
                            {item.worker.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div style={{ fontSize: '12px', fontWeight: '600' }}>{item.worker.name}</div>
                            <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>⭐ {item.worker.rating} • Assigned</div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '6px' }}>
                          <a 
                            href={`tel:${item.worker.phone}`} 
                            style={{ display: 'inline-flex', padding: '6px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-control)', color: 'var(--text-primary)' }}
                            title="Call Worker"
                          >
                            <Phone size={14} />
                          </a>
                          <button 
                            onClick={(e) => { e.stopPropagation(); setActiveChat(item); }}
                            style={{ display: 'inline-flex', padding: '6px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-control)', background: 'transparent', color: 'var(--text-primary)', cursor: 'pointer' }}
                            title="Chat with Worker"
                          >
                            <MessageCircle size={14} />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </BentoTile>
      </BentoGrid>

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
