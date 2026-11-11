import React from 'react';
import { BentoTile } from './BentoGrid';
import { Check, Clock, X, AlertTriangle, Eye, ArrowRightLeft } from 'lucide-react';
import './Bento.css';

/**
 * StatTile
 * Translucent fill and border WITHOUT blur (per performance constraints).
 */
export const StatTile = ({
  label,
  value,
  subtext,
  icon: Icon,
  trend,
  colSpan = 4,
  rowSpan = 1,
  className = '',
  ...props
}) => {
  return (
    <BentoTile colSpan={colSpan} rowSpan={rowSpan} variant="glass" className={`bento-stat-tile ${className}`} {...props}>
      <div className="bento-stat-header">
        <span className="bento-stat-label">{label}</span>
        {Icon && <Icon size={20} className="bento-text-muted" />}
      </div>
      <div>
        <div className="bento-stat-value-row">
          <span className="bento-stat-value">{value}</span>
          {trend && <span className="bento-accent-chip">{trend}</span>}
        </div>
        {subtext && <div className="bento-stat-subtext" style={{ marginTop: '6px' }}>{subtext}</div>}
      </div>
    </BentoTile>
  );
};

/**
 * ProgressRing
 * SVG Circular indicator utilizing only Cream, Dim Grey, and Plum Wine.
 */
export const ProgressRing = ({
  percentage = 0,
  size = 72,
  strokeWidth = 6,
  label = '',
  sublabel = '',
  color = 'var(--bento-cream)',
  trackColor = 'var(--bento-border-subtle)',
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(100, Math.max(0, percentage)) / 100) * circumference;

  return (
    <div className="bento-progress-ring-container" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="none"
          style={{ transition: 'stroke-dashoffset 0.5s ease' }}
        />
      </svg>
      <div className="bento-progress-ring-center">
        <span className="bento-progress-ring-val" style={{ fontSize: size > 90 ? '22px' : '15px' }}>
          {label || `${percentage}%`}
        </span>
        {sublabel && (
          <span style={{ fontSize: '10px', color: 'var(--bento-text-muted)', textTransform: 'uppercase' }}>
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
};

/**
 * StatusBadge
 * Triple-encoded: icon + shape/border + text
 */
export const StatusBadge = ({ status, className = '' }) => {
  const norm = String(status).toLowerCase();

  switch (norm) {
    case 'present':
    case 'completed':
    case 'verified':
      return (
        <span className={`bento-status-badge bento-status-present ${className}`}>
          <Check size={12} strokeWidth={2.5} />
          <span>Present</span>
        </span>
      );

    case 'late':
      return (
        <span className={`bento-status-badge bento-status-late ${className}`}>
          <Clock size={12} strokeWidth={2.5} />
          <span>Late</span>
        </span>
      );

    case 'absent':
    case 'rejected':
      return (
        <span className={`bento-status-badge bento-status-absent ${className}`}>
          <X size={12} strokeWidth={3} />
          <span>Absent</span>
        </span>
      );

    case 'unfilled':
    case 'open':
      return (
        <span className={`bento-status-badge bento-status-unfilled ${className}`}>
          <AlertTriangle size={12} strokeWidth={2} />
          <span>Unfilled</span>
        </span>
      );

    case 'covered':
    case 'in progress':
      return (
        <span className={`bento-status-badge bento-status-covered ${className}`}>
          <ArrowRightLeft size={12} strokeWidth={2.5} />
          <span>Covered</span>
        </span>
      );

    case 'needs review':
    case 'scheduled':
    default:
      return (
        <span className={`bento-status-badge bento-status-review ${className}`}>
          <Eye size={12} strokeWidth={2.5} />
          <span>{status}</span>
        </span>
      );
  }
};

