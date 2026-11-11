import React from 'react';
import './Bento.css';

export const BentoGrid = ({ children, className = '', ...props }) => {
  return (
    <div className={`bento-grid ${className}`} {...props}>
      {children}
    </div>
  );
};

export const BentoTile = ({
  children,
  colSpan = 4,
  rowSpan = 1,
  variant = 'glass', // 'glass' | 'solid' | 'accent'
  interactive = false,
  className = '',
  ...props
}) => {
  const colClass = `col-span-${colSpan}`;
  const rowClass = rowSpan > 1 ? `row-span-${rowSpan}` : '';
  const variantClass = `bento-tile-${variant}`;
  const interactiveClass = interactive ? 'interactive' : '';

  return (
    <div
      className={`bento-tile ${colClass} ${rowClass} ${variantClass} ${interactiveClass} ${className}`.trim()}
      {...props}
    >
      {children}
    </div>
  );
};

export default BentoGrid;

