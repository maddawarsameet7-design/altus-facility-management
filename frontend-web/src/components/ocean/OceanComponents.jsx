import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Circle,
  CircleDashed,
  Clock,
  Eye,
  X,
  XSquare,
} from 'lucide-react';
import { TideLine, ContourTexture, HummingbirdWatermark, CoralSunDisc } from './SignatureSvgs';

/* ── Focus Trap Hook for Modals & Drawers ───────────────────────────────── */
function useFocusTrap(isOpen, onClose) {
  const containerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevFocused = document.activeElement;
    const node = containerRef.current;

    const focusables = node?.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    if (focusables && focusables.length > 0) {
      focusables[0].focus();
    }

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !focusables || focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (prevFocused && typeof prevFocused.focus === 'function') {
        prevFocused.focus();
      }
    };
  }, [isOpen, onClose]);

  return containerRef;
}

/* ── 1. PageHeader ──────────────────────────────────────────────────────── */
export const PageHeader = ({ eyebrow, title, subtitle, actions }) => (
  <header className="ocean-page-header">
    <div className="ocean-page-header-top">
      <div>
        {eyebrow && <p className="ocean-eyebrow">{eyebrow}</p>}
        <h1 className="ocean-h1">{title}</h1>
        {subtitle && <p className="ocean-subtitle">{subtitle}</p>}
      </div>
      {actions && <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>{actions}</div>}
    </div>
    <TideLine />
  </header>
);

/* ── 2. StatNumeral ─────────────────────────────────────────────────────── */
export const StatNumeral = ({ value, label, caption, showSunDisc = false }) => (
  <div className="ocean-stat">
    <div className="ocean-stat-value-wrap">
      {showSunDisc && <CoralSunDisc />}
      <span className="ocean-stat-numeral">{value}</span>
    </div>
    {label && <span className="ocean-stat-label">{label}</span>}
    {caption && <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{caption}</span>}
  </div>
);

/* ── 3. HeroPanel ───────────────────────────────────────────────────────── */
export const HeroPanel = ({ front, contextItems = [] }) => (
  <section className="ocean-hero-stage" aria-label="Overview Highlight">
    <ContourTexture />
    <div className="ocean-hero-grid">
      <div className="ocean-hero-front">{front}</div>
      {contextItems.length > 0 && (
        <div className="ocean-hero-back-stack">
          {contextItems.slice(0, 2).map((item, idx) => (
            <div key={idx} className="ocean-hero-context">
              {item}
            </div>
          ))}
        </div>
      )}
    </div>
  </section>
);

/* ── 4. Button ──────────────────────────────────────────────────────────── */
export const Button = ({
  children,
  variant = 'primary',
  icon: Icon,
  className = '',
  type = 'button',
  ...props
}) => {
  const isDestructive = variant === 'destructive';
  const EffectiveIcon = Icon || (isDestructive ? AlertTriangle : null);
  return (
    <button
      type={type}
      className={`ocean-btn ocean-btn--${variant} ${className}`}
      {...props}
    >
      {EffectiveIcon && <EffectiveIcon size={16} aria-hidden="true" />}
      {children}
    </button>
  );
};

/* ── 5. StatusBadge (Never colour alone) ────────────────────────────────── */
const STATUS_MAP = {
  present:      { tone: 'success', icon: 'filled-circle', label: 'Present' },
  late:         { tone: 'warning', icon: 'triangle',      label: 'Late' },
  absent:       { tone: 'danger',  icon: 'cross-square',  label: 'Absent' },
  unfilled:     { tone: 'muted',   icon: 'dashed-circle', label: 'Unfilled' },
  covered:      { tone: 'info',    icon: 'swap',          label: 'Covered' },
  needs_review: { tone: 'warning', icon: 'eye',           label: 'Needs Review' },
  pending_sync: { tone: 'muted',   icon: 'clock',         label: 'Pending Sync' },
};

const renderStatusIcon = (iconType) => {
  switch (iconType) {
    case 'filled-circle':
      return <Circle size={12} fill="currentColor" aria-hidden="true" />;
    case 'triangle':
      return <AlertTriangle size={13} aria-hidden="true" />;
    case 'cross-square':
      return <XSquare size={13} aria-hidden="true" />;
    case 'dashed-circle':
      return <CircleDashed size={13} aria-hidden="true" />;
    case 'swap':
      return <ArrowLeftRight size={13} aria-hidden="true" />;
    case 'eye':
      return <Eye size={13} aria-hidden="true" />;
    case 'clock':
      return <Clock size={13} aria-hidden="true" />;
    default:
      return <Circle size={10} fill="currentColor" aria-hidden="true" />;
  }
};

export const StatusBadge = ({ status = 'present', label }) => {
  const key = String(status).toLowerCase().replace(/[\s-]+/g, '_');
  const config = STATUS_MAP[key] || { tone: 'info', icon: 'filled-circle', label: status };
  return (
    <span className={`ocean-badge ocean-badge--${config.tone}`}>
      {renderStatusIcon(config.icon)}
      <span>{label || config.label}</span>
    </span>
  );
};

/* ── 6. DataTable (Solid surface, sticky header, right-aligned numbers) ── */
export const DataTable = ({ columns = [], data = [], emptyState = null, caption }) => {
  if (!data || data.length === 0) {
    return emptyState || <EmptyState title="No records yet" description="Items will appear here once recorded." />;
  }

  return (
    <div className="ocean-table-wrap">
      <table className="ocean-table">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key} scope="col" className={col.numeric ? 'num-col' : ''}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, idx) => (
            <tr key={row.id || idx}>
              {columns.map((col) => (
                <td key={col.key} className={col.numeric ? 'num-col' : ''}>
                  {col.render ? col.render(row[col.key], row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

/* ── 7. FormField ───────────────────────────────────────────────────────── */
export const FormField = ({ label, id, error, children }) => (
  <div className="ocean-field">
    {label && (
      <label className="ocean-label" htmlFor={id}>
        {label}
      </label>
    )}
    {children}
    {error && <span className="ocean-field-error">{error}</span>}
  </div>
);

/* ── 8. Drawer (Focus-trapped) ──────────────────────────────────────────── */
export const Drawer = ({ isOpen, onClose, title, children }) => {
  const ref = useFocusTrap(isOpen, onClose);
  if (!isOpen) return null;

  return (
    <div className="ocean-drawer-backdrop" onClick={onClose}>
      <aside
        ref={ref}
        className="ocean-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-hairline)', paddingBottom: '12px' }}>
          <h2 className="ocean-h2">{title}</h2>
          <Button variant="quiet" className="ocean-btn--icon" onClick={onClose} aria-label="Close drawer">
            <X size={18} />
          </Button>
        </div>
        {children}
      </aside>
    </div>
  );
};

/* ── 9. Modal (Focus-trapped) ───────────────────────────────────────────── */
export const Modal = ({ isOpen, onClose, title, children }) => {
  const ref = useFocusTrap(isOpen, onClose);
  if (!isOpen) return null;

  return (
    <div className="ocean-backdrop" onClick={onClose}>
      <div
        ref={ref}
        className="ocean-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', paddingBottom: '12px', borderBottom: '1px solid var(--border-hairline)' }}>
          <h2 className="ocean-h2">{title}</h2>
          <Button variant="quiet" className="ocean-btn--icon" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
};

/* ── 10. Tabs ───────────────────────────────────────────────────────────── */
export const Tabs = ({ items = [], activeKey, onChange }) => (
  <div className="ocean-tabs" role="tablist">
    {items.map((tab) => {
      const isActive = tab.key === activeKey;
      return (
        <button
          key={tab.key}
          type="button"
          role="tab"
          aria-selected={isActive}
          className={`ocean-tab ${isActive ? 'active' : ''}`}
          onClick={() => onChange(tab.key)}
        >
          {tab.label}
        </button>
      );
    })}
  </div>
);

/* ── 11. Toast ──────────────────────────────────────────────────────────── */
export const Toast = ({ message, onDismiss }) => {
  if (!message) return null;
  return (
    <div className="ocean-toast" role="status" aria-live="polite">
      <span style={{ fontSize: '14px' }}>{message}</span>
      {onDismiss && (
        <Button variant="quiet" onClick={onDismiss} aria-label="Dismiss notification">
          <X size={14} />
        </Button>
      )}
    </div>
  );
};

/* ── 12. EmptyState ─────────────────────────────────────────────────────── */
export const EmptyState = ({ title, description, action }) => (
  <div className="ocean-empty">
    <ContourTexture />
    <div style={{ position: 'relative', zIndex: 2 }}>
      <HummingbirdWatermark />
      <h3 className="ocean-h2" style={{ marginBottom: '8px' }}>{title}</h3>
      {description && <p style={{ color: 'var(--text-muted)', margin: '0 auto 16px', maxWidth: '420px' }}>{description}</p>}
      <TideLine opacity={0.22} />
      {action && <div style={{ marginTop: '16px' }}>{action}</div>}
    </div>
  </div>
);

/* ── 13. Tooltip ────────────────────────────────────────────────────────── */
export const Tooltip = ({ text, children }) => {
  const [open, setOpen] = useState(false);
  return (
    <span
      className="ocean-tooltip-wrap"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open && <span className="ocean-tooltip" role="tooltip">{text}</span>}
    </span>
  );
};

/* ── 14. ProgressRing ───────────────────────────────────────────────────── */
export const ProgressRing = ({ value = 0, size = 76, stroke = 6, label }) => {
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, value));
  const offset = circ - (clamped / 100) * circ;

  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
      <div style={{ position: 'relative', width: size, height: size }}>
        <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }} aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--border-hairline)"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--coral-500)"
            strokeWidth={stroke}
            strokeDasharray={circ}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </svg>
        <span
          className="tabular-nums"
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'var(--font-display)',
            fontWeight: 600,
            fontSize: '18px',
          }}
        >
          {clamped}%
        </span>
      </div>
      {label && <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{label}</span>}
    </div>
  );
};

