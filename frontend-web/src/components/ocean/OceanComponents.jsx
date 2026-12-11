import React from 'react';
import * as RadixDialog from '@radix-ui/react-dialog';
import * as RadixSelect from '@radix-ui/react-select';
import * as RadixTabs from '@radix-ui/react-tabs';
import * as RadixToast from '@radix-ui/react-toast';
import * as RadixTooltip from '@radix-ui/react-tooltip';
import {
  ArrowsLeftRight,
  CaretDown,
  Check,
  Circle,
  CircleDashed,
  Clock,
  Eye,
  Warning,
  X,
  XSquare,
} from '@phosphor-icons/react';

/* ── 1. PageHeader ──────────────────────────────────────────────────────── */
export const PageHeader = ({ eyebrow, title, subtitle, actions }) => (
  <header className="ocean-page-header">
    <div className="ocean-page-header-top">
      <div>
        {eyebrow && <p className="ocean-eyebrow">{eyebrow}</p>}
        <h1 className="ocean-h1">{title}</h1>
        {subtitle && <p className="ocean-subtitle">{subtitle}</p>}
      </div>
      {actions && <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>{actions}</div>}
    </div>
  </header>
);

/* ── 2. StatNumeral ─────────────────────────────────────────────────────── */
export const StatNumeral = ({ value, label, caption }) => (
  <div className="ocean-stat">
    <div className="ocean-stat-value-wrap">
      <span className="ocean-stat-numeral tabular-nums">{value}</span>
    </div>
    {label && <span className="ocean-stat-label">{label}</span>}
    {caption && <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{caption}</span>}
  </div>
);

/* ── 3. HeroPanel (Flat Tonal Panel, no gradients or blur) ──────────────── */
export const HeroPanel = ({ front, contextItems = [] }) => (
  <section className="ocean-hero-stage" aria-label="Overview Highlight">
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
export const Button = React.forwardRef(({
  children,
  variant = 'primary',
  icon: Icon,
  className = '',
  type = 'button',
  ...props
}, ref) => {
  const isDestructive = variant === 'destructive';
  const EffectiveIcon = Icon || (isDestructive ? Warning : null);
  return (
    <button
      ref={ref}
      type={type}
      className={`ocean-btn ocean-btn--${variant} ${className}`}
      {...props}
    >
      {EffectiveIcon && <EffectiveIcon size={16} weight="regular" aria-hidden="true" />}
      {children}
    </button>
  );
});
Button.displayName = 'Button';

/* ── 5. StatusBadge (Icon + Label + Shape, never colour alone) ──────────── */
const STATUS_MAP = {
  present:      { tone: 'success', shape: 'pill',   icon: 'filled-circle', label: 'Present' },
  late:         { tone: 'warning', shape: 'square', icon: 'triangle',      label: 'Late' },
  absent:       { tone: 'danger',  shape: 'square', icon: 'cross-square',  label: 'Absent' },
  unfilled:     { tone: 'muted',   shape: 'dashed', icon: 'dashed-circle', label: 'Unfilled' },
  covered:      { tone: 'info',    shape: 'pill',   icon: 'swap',          label: 'Covered' },
  needs_review: { tone: 'warning', shape: 'dashed', icon: 'eye',           label: 'Needs review' },
  pending_sync: { tone: 'muted',   shape: 'square', icon: 'clock',         label: 'Pending sync' },
};

const renderStatusIcon = (iconType) => {
  switch (iconType) {
    case 'filled-circle':
      return <Circle size={14} weight="fill" aria-hidden="true" />;
    case 'triangle':
      return <Warning size={14} weight="regular" aria-hidden="true" />;
    case 'cross-square':
      return <XSquare size={14} weight="regular" aria-hidden="true" />;
    case 'dashed-circle':
      return <CircleDashed size={14} weight="regular" aria-hidden="true" />;
    case 'swap':
      return <ArrowsLeftRight size={14} weight="regular" aria-hidden="true" />;
    case 'eye':
      return <Eye size={14} weight="regular" aria-hidden="true" />;
    case 'clock':
      return <Clock size={14} weight="regular" aria-hidden="true" />;
    default:
      return <Circle size={12} weight="fill" aria-hidden="true" />;
  }
};

export const StatusBadge = ({ status = 'present', label }) => {
  const key = String(status).toLowerCase().replace(/[\s-]+/g, '_');
  const config = STATUS_MAP[key] || { tone: 'info', shape: 'pill', icon: 'filled-circle', label: status };
  return (
    <span className={`ocean-badge ocean-badge--${config.tone} ocean-badge--${config.shape}`}>
      {renderStatusIcon(config.icon)}
      <span>{label || config.label}</span>
    </span>
  );
};

/* ── 6. DataTable (Dense 36-40px rows, 1px hairlines, tabular numerals) ── */
export const DataTable = ({ columns = [], data = [], emptyState = null, caption, onRowClick }) => {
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
            <tr
              key={row.id || idx}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              onKeyDown={onRowClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onRowClick(row); } } : undefined}
              className={onRowClick ? 'ocean-table-row-interactive' : ''}
            >
              {columns.map((col) => (
                <td key={col.key} className={col.numeric ? 'num-col tabular-nums' : ''}>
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
    {error && (
      <span className="ocean-field-error" role="alert">
        <Warning size={14} weight="regular" aria-hidden="true" />
        <span>{error}</span>
      </span>
    )}
  </div>
);

/* ── 8. Select (Radix UI Primitive) ─────────────────────────────────────── */
export const Select = ({ value, onValueChange, options = [], placeholder = 'Select...', id, ariaLabel }) => (
  <RadixSelect.Root value={value} onValueChange={onValueChange}>
    <RadixSelect.Trigger id={id} className="ocean-select-trigger" aria-label={ariaLabel || placeholder}>
      <RadixSelect.Value placeholder={placeholder} />
      <RadixSelect.Icon>
        <CaretDown size={16} weight="regular" aria-hidden="true" />
      </RadixSelect.Icon>
    </RadixSelect.Trigger>
    <RadixSelect.Portal>
      <RadixSelect.Content className="ocean-select-content" position="popper" sideOffset={4}>
        <RadixSelect.Viewport className="ocean-select-viewport">
          {options.map((opt) => (
            <RadixSelect.Item key={opt.value} value={opt.value} className="ocean-select-item">
              <RadixSelect.ItemText>{opt.label}</RadixSelect.ItemText>
              <RadixSelect.ItemIndicator className="ocean-select-indicator">
                <Check size={14} weight="regular" aria-hidden="true" />
              </RadixSelect.ItemIndicator>
            </RadixSelect.Item>
          ))}
        </RadixSelect.Viewport>
      </RadixSelect.Content>
    </RadixSelect.Portal>
  </RadixSelect.Root>
);

/* ── 9. Drawer (Radix Dialog Primitive) ─────────────────────────────────── */
export const Drawer = ({ isOpen, onClose, title, description, children }) => (
  <RadixDialog.Root open={Boolean(isOpen)} onOpenChange={(open) => { if (!open && onClose) onClose(); }}>
    <RadixDialog.Portal>
      <RadixDialog.Overlay className="ocean-drawer-backdrop" />
      <RadixDialog.Content className="ocean-drawer" aria-describedby={description ? undefined : undefined}>
        <div className="ocean-drawer-header">
          <div>
            <RadixDialog.Title className="ocean-h2">{title}</RadixDialog.Title>
            {description && (
              <RadixDialog.Description style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>
                {description}
              </RadixDialog.Description>
            )}
          </div>
          <RadixDialog.Close asChild>
            <Button variant="quiet" className="ocean-btn--icon" aria-label="Close drawer">
              <X size={16} weight="regular" />
            </Button>
          </RadixDialog.Close>
        </div>
        {children}
      </RadixDialog.Content>
    </RadixDialog.Portal>
  </RadixDialog.Root>
);

/* ── 10. Dialog / Modal (Radix Dialog Primitive) ────────────────────────── */
export const Dialog = ({ isOpen, onClose, title, description, children }) => (
  <RadixDialog.Root open={Boolean(isOpen)} onOpenChange={(open) => { if (!open && onClose) onClose(); }}>
    <RadixDialog.Portal>
      <RadixDialog.Overlay className="ocean-backdrop" />
      <RadixDialog.Content className="ocean-modal">
        <div className="ocean-modal-header">
          <div>
            <RadixDialog.Title className="ocean-h2">{title}</RadixDialog.Title>
            {description && (
              <RadixDialog.Description style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>
                {description}
              </RadixDialog.Description>
            )}
          </div>
          <RadixDialog.Close asChild>
            <Button variant="quiet" className="ocean-btn--icon" aria-label="Close dialog">
              <X size={16} weight="regular" />
            </Button>
          </RadixDialog.Close>
        </div>
        {children}
      </RadixDialog.Content>
    </RadixDialog.Portal>
  </RadixDialog.Root>
);

export const Modal = Dialog;

/* ── 11. Tabs (Radix Tabs Primitive) ────────────────────────────────────── */
export const Tabs = ({ items = [], activeKey, onChange }) => (
  <RadixTabs.Root value={activeKey} onValueChange={onChange}>
    <RadixTabs.List className="ocean-tabs">
      {items.map((tab) => (
        <RadixTabs.Trigger key={tab.key} value={tab.key} className="ocean-tab">
          {tab.label}
        </RadixTabs.Trigger>
      ))}
    </RadixTabs.List>
  </RadixTabs.Root>
);

/* ── 12. Toast (Radix Toast Primitive) ──────────────────────────────────── */
export const Toast = ({ message, onDismiss }) => (
  <RadixToast.Provider swipeDirection="right" duration={4000}>
    <RadixToast.Root
      open={Boolean(message)}
      onOpenChange={(open) => { if (!open && onDismiss) onDismiss(); }}
      className="ocean-toast"
    >
      <RadixToast.Description style={{ fontSize: '14px' }}>{message}</RadixToast.Description>
      {onDismiss && (
        <RadixToast.Close asChild>
          <Button variant="quiet" className="ocean-btn--icon" aria-label="Dismiss notification">
            <X size={16} weight="regular" />
          </Button>
        </RadixToast.Close>
      )}
    </RadixToast.Root>
    <RadixToast.Viewport className="ocean-toast-viewport" />
  </RadixToast.Provider>
);

/* ── 13. EmptyState (Typographic, left-aligned, zero AI illustrations) ──── */
export const EmptyState = ({ title, description, action, icon: Icon }) => (
  <div className="ocean-empty">
    {Icon && (
      <div style={{ color: 'var(--text-muted)', marginBottom: '8px' }}>
        <Icon size={24} weight="regular" aria-hidden="true" />
      </div>
    )}
    <h3 className="ocean-h2" style={{ marginBottom: '4px' }}>{title}</h3>
    {description && (
      <p style={{ color: 'var(--text-muted)', margin: '0 0 16px', maxWidth: '480px', fontSize: '14px' }}>
        {description}
      </p>
    )}
    {action && <div>{action}</div>}
  </div>
);

/* ── 14. Tooltip (Radix Tooltip Primitive) ──────────────────────────────── */
export const Tooltip = ({ text, children }) => (
  <RadixTooltip.Provider delayDuration={200}>
    <RadixTooltip.Root>
      <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
      <RadixTooltip.Portal>
        <RadixTooltip.Content className="ocean-tooltip" sideOffset={6}>
          {text}
          <RadixTooltip.Arrow className="ocean-tooltip-arrow" />
        </RadixTooltip.Content>
      </RadixTooltip.Portal>
    </RadixTooltip.Root>
  </RadixTooltip.Provider>
);

/* ── 15. ProgressRing ───────────────────────────────────────────────────── */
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
            stroke="var(--accent)"
            strokeWidth={stroke}
            strokeDasharray={circ}
            strokeDashoffset={offset}
            strokeLinecap="butt"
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
            fontSize: '16px',
          }}
        >
          {clamped}%
        </span>
      </div>
      {label && <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{label}</span>}
    </div>
  );
};
