import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Clock } from '@phosphor-icons/react';
import { PageHeader, StatNumeral, StatusBadge, Button, EmptyState } from './ocean';
import './ocean/Ocean.css';

const MemberTickets = ({ currentRole, requests = [] }) => {
  const tickets = requests.map((req) => ({
    id: req.id,
    type: req.category === 'Security' || req.category === 'Housekeeping' ? 'Maintenance' : 'Amenity',
    title: req.issue || req.service,
    status: req.status,
    date: req.time || 'Today',
    location: req.location || 'Residence',
    cost: req.total_amount ? `₹${req.total_amount}` : 'Included in Society Maintenance',
  }));

  const activeCount = tickets.filter((t) => t.status !== 'Resolved').length;
  const resolvedCount = tickets.filter((t) => t.status === 'Resolved').length;

  return (
    <div>
      <PageHeader
        eyebrow="Resident History"
        title="Digital Maintenance Tickets"
        subtitle="Audited records of resident requests and resolution status."
        actions={
          <Link to="/" style={{ textDecoration: 'none' }}>
            <Button variant="secondary" icon={ArrowLeft}>Back to Console</Button>
          </Link>
        }
      />

      <section className="ocean-kpi-strip" aria-label="Ticket Summary">
        <StatNumeral value={tickets.length} label="Total Lifetime Tickets" caption="Logged across residence" />
        <StatNumeral value={activeCount} label="In Progress / Triage" caption="Currently assigned" />
        <StatNumeral value={resolvedCount} label="Fulfilled & Signed Off" caption="Verified by supervisor" />
      </section>

      <section aria-label="Service Records">
        <h2 className="ocean-h2" style={{ marginBottom: '16px' }}>Service Records</h2>

        {tickets.length === 0 ? (
          <EmptyState title="No tickets found" description="You haven't requested any services or reported any issues yet." />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '16px' }}>
            {tickets.map((ticket) => (
              <div key={ticket.id} className="ocean-surface" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '12px' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <span className="tabular-nums" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      {ticket.type} · #{ticket.id}
                    </span>
                    <StatusBadge
                      status={ticket.status === 'Resolved' ? 'present' : (ticket.status === 'In Progress' ? 'late' : 'unfilled')}
                      label={ticket.status}
                    />
                  </div>
                  <h3 className="ocean-h2" style={{ fontSize: '18px', marginBottom: '4px' }}>{ticket.title}</h3>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{ticket.location}</div>
                </div>

                <div style={{ paddingTop: '10px', borderTop: '1px solid var(--border-hairline)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Clock size={12} /> {ticket.date}
                  </span>
                  {(ticket.status === 'In Progress' || ticket.status === 'Investigating') && (
                    <Link to="/tracking" className="ocean-btn ocean-btn--secondary" style={{ minHeight: '32px', padding: '4px 12px', fontSize: '12px', textDecoration: 'none' }}>
                      Track Unit
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default MemberTickets;
