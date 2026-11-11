import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { 
  FileText, Clock, CheckCircle2, AlertCircle, Zap, Shield, ChevronRight, ArrowLeft
} from 'lucide-react';
import { BentoGrid, BentoTile, StatTile, StatusBadge, Button } from './bento';
import './bento/Bento.css';

const MemberTickets = ({ currentRole, requests = [] }) => {
  const tickets = requests.map(req => ({
    id: req.id,
    type: req.category === 'Security' || req.category === 'Housekeeping' ? 'Maintenance' : 'Amenity',
    title: req.issue || req.service,
    status: req.status,
    date: req.time || 'Today',
    location: req.location || 'Residence',
    cost: req.total_amount ? `₹${req.total_amount}` : 'Included in Society Maintenance'
  }));

  const activeCount = tickets.filter(t => t.status !== 'Resolved').length;
  const resolvedCount = tickets.filter(t => t.status === 'Resolved').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%', maxWidth: '1440px', margin: '0 auto' }}>
      
      {/* Top Bar */}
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
            <FileText size={24} />
          </div>
          <div>
            <h1 style={{ fontSize: '20px', fontWeight: '800', margin: 0 }}>Digital Maintenance Tickets & History</h1>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>Audited records of resident requests and resolution status</p>
          </div>
        </div>

        <Link to="/" style={{ textDecoration: 'none' }}>
          <Button variant="secondary" icon={ArrowLeft}>Back to Console</Button>
        </Link>
      </div>

      <BentoGrid>
        <StatTile
          size="4x1"
          title="Total Lifetime Tickets"
          value={tickets.length}
          caption="Logged across current residence"
          icon={FileText}
        />
        <StatTile
          size="4x1"
          title="In Progress / Triage"
          value={activeCount}
          caption="Currently assigned or being verified"
          icon={Clock}
        />
        <StatTile
          size="4x1"
          title="Fulfilled & Signed Off"
          value={resolvedCount}
          caption="Verified by resident or supervisor"
          icon={CheckCircle2}
        />

        {/* Tickets Grid on Solid Surfaces */}
        <BentoTile size="12x2" variant="solid" ariaLabel="Digital Tickets Archive">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h2 style={{ fontSize: '16px', fontWeight: '700', margin: 0 }}>Service Records</h2>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Sorted chronologically</span>
          </div>

          {tickets.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
              <FileText size={36} style={{ margin: '0 auto 12px', opacity: 0.5 }} />
              <p style={{ fontSize: '15px', fontWeight: '600' }}>No tickets found</p>
              <p style={{ fontSize: '13px' }}>You haven't requested any services or reported any issues yet.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '14px' }}>
              {tickets.map(ticket => (
                <div 
                  key={ticket.id}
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
                      <span style={{ fontSize: '11px', fontWeight: '700', padding: '3px 8px', borderRadius: 'var(--radius-pill)', border: '1px solid var(--border-subtle)', background: 'var(--surface-solid)' }}>
                        {ticket.type} • #{ticket.id}
                      </span>
                      <StatusBadge status={ticket.status === 'Resolved' ? 'present' : (ticket.status === 'In Progress' ? 'late' : 'unfilled')} />
                    </div>

                    <h3 style={{ fontSize: '16px', fontWeight: '700', margin: '4px 0' }}>{ticket.title}</h3>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{ticket.location}</div>
                  </div>

                  <div style={{ paddingTop: '10px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      <Clock size={12} style={{ display: 'inline', marginRight: '4px' }} />
                      {ticket.date}
                    </div>

                    {(ticket.status === 'In Progress' || ticket.status === 'Investigating') && (
                      <Link 
                        to="/tracking" 
                        style={{
                          fontSize: '12px',
                          fontWeight: '700',
                          padding: '4px 10px',
                          borderRadius: 'var(--radius-pill)',
                          border: '1px solid var(--border-control)',
                          background: 'var(--surface-solid)',
                          color: 'var(--text-primary)',
                          textDecoration: 'none'
                        }}
                      >
                        Track Unit
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </BentoTile>
      </BentoGrid>
    </div>
  );
};

export default MemberTickets;
