import React from 'react';
import { Building2, Briefcase, Hotel, Lock, ShieldAlert, Stethoscope, Utensils } from 'lucide-react';
import { getTerms } from '../utils/terminology';

function ClientTypeIcon({ clientType }) {
  const ct = String(clientType || 'SOCIETY').toUpperCase();
  if (ct === 'HOSPITAL') return <Stethoscope size={20} />;
  if (ct === 'OFFICE') return <Briefcase size={20} />;
  if (ct === 'RESTAURANT') return <Utensils size={20} />;
  if (ct === 'HOTEL') return <Hotel size={20} />;
  return <Building2 size={20} />;
}

export function NoAccessPage({ portalBlocked, onSignOut }) {
  return (
    <div style={{ maxWidth: 520, margin: '64px auto', padding: 24, borderRadius: 12, background: 'var(--bg-surface, #fff)', border: '1px solid var(--border-subtle, #e2e8f0)', textAlign: 'center' }}>
      <ShieldAlert size={36} style={{ marginBottom: 12, color: 'var(--text-muted, #64748b)' }} />
      <h2 style={{ margin: '0 0 8px' }}>{portalBlocked ? 'Wrong Portal' : 'No Access Yet'}</h2>
      <p style={{ color: 'var(--text-muted, #64748b)', margin: '0 0 20px' }}>
        {portalBlocked?.detail || 'Your account does not have an active client membership yet. Please contact your administrator.'}
      </p>
      {portalBlocked?.console_url && (
        <p style={{ marginBottom: 16 }}>
          <a href={portalBlocked.console_url} style={{ color: 'var(--text-link, #1d4ed8)', fontWeight: 600 }}>
            Open Internal Portal
          </a>
        </p>
      )}
      {onSignOut && (
        <button type="button" onClick={onSignOut} style={{ padding: '10px 18px', borderRadius: 8, cursor: 'pointer' }}>
          Sign Out
        </button>
      )}
    </div>
  );
}

export function ChooseWorkspacePage({ memberships = [], onSelectClient }) {
  return (
    <div style={{ maxWidth: 680, margin: '48px auto', padding: 24 }}>
      <h2 style={{ marginTop: 0 }}>Choose Where To Go</h2>
      <p style={{ color: 'var(--text-muted, #64748b)' }}>Select a client workspace to continue.</p>
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
        {memberships.map((m) => (
          <button
            key={m.client_id}
            type="button"
            onClick={() => onSelectClient(m.client_id)}
            style={{
              display: 'grid',
              gap: 8,
              padding: 16,
              borderRadius: 12,
              textAlign: 'left',
              cursor: 'pointer',
              background: 'var(--bg-surface, #fff)',
              border: '1px solid var(--border-subtle, #cbd5e1)',
              color: 'var(--text-primary, #0f172a)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
              <ClientTypeIcon clientType={m.client_type} />
              <span>{m.name}</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted, #64748b)' }}>
              {m.client_type} · Role: {(m.roles || []).join(', ')}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

export function NotAvailablePage({ reason = 'portal_unbuilt', clientType = 'SOCIETY', lang = 'en', onGoHome }) {
  const terms = getTerms(clientType, lang);
  const termsHi = getTerms(clientType, 'hi');
  const isDisabled = reason === 'module_disabled';
  return (
    <div style={{ maxWidth: 540, margin: '64px auto', padding: 24, borderRadius: 12, background: 'var(--bg-surface, #fff)', border: '1px solid var(--border-subtle, #e2e8f0)', textAlign: 'center' }}>
      <Lock size={32} style={{ marginBottom: 12, color: 'var(--text-muted, #64748b)' }} />
      <h2 style={{ margin: '0 0 8px' }}>
        {isDisabled ? `${terms.client} Module Disabled` : `${terms.client} Portal Not Available`}
      </h2>
      <p style={{ color: 'var(--text-muted, #64748b)', margin: '0 0 8px' }}>
        {isDisabled
          ? `This feature is currently disabled for your ${terms.client.toLowerCase()}. Please contact your ${terms.admin}.`
          : `The dedicated ${terms.client.toLowerCase()} workspace is not available yet.`}
      </p>
      <p style={{ color: 'var(--text-muted, #64748b)', fontSize: 13, margin: '0 0 20px' }}>
        {isDisabled
          ? `${termsHi.client} मॉड्यूल अभी बंद है। कृपया अपने ${termsHi.admin} से संपर्क करें।`
          : `${termsHi.client} पोर्टल अभी उपलब्ध नहीं है।`}
      </p>
      {onGoHome && (
        <button type="button" onClick={onGoHome} style={{ padding: '10px 18px', borderRadius: 8, cursor: 'pointer' }}>
          Back
        </button>
      )}
    </div>
  );
}

