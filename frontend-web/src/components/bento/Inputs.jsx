import React from 'react';
import './Bento.css';

/**
 * DataTable
 * Strict Rule: Sits on SOLID surface, dim-grey borders, min 14px font, NO backdrop-filter on rows.
 */
export const DataTable = ({ columns, data, keyField = 'id', className = '', emptyMessage = 'No records found' }) => {
  return (
    <div className={`bento-table-wrapper ${className}`}>
      <table className="bento-table">
        <thead>
          <tr>
            {columns.map((col, idx) => (
              <th key={col.key || idx} style={col.width ? { width: col.width } : undefined}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} style={{ textAlign: 'center', padding: '32px', color: 'var(--bento-text-muted)' }}>
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row, rowIdx) => (
              <tr key={row[keyField] || rowIdx} tabIndex={0}>
                {columns.map((col, colIdx) => (
                  <td key={col.key || colIdx}>
                    {col.render ? col.render(row[col.key], row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};

/**
 * FormField
 * Input with >= 3:1 boundary contrast and accessible label.
 */
export const FormField = ({
  label,
  id,
  type = 'text',
  error,
  helperText,
  value,
  onChange,
  placeholder,
  required = false,
  className = '',
  ...props
}) => {
  return (
    <div className={`bento-form-group ${className}`}>
      {label && (
        <label htmlFor={id} className="bento-label">
          <span>{label} {required && <span aria-hidden="true">*</span>}</span>
        </label>
      )}
      <input
        id={id}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        className="bento-input"
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : helperText ? `${id}-helper` : undefined}
        {...props}
      />
      {error && (
        <span id={`${id}-error`} style={{ fontSize: '13px', color: '#F3EEE3', fontWeight: 600 }}>
          {error}
        </span>
      )}
      {helperText && !error && (
        <span id={`${id}-helper`} style={{ fontSize: '12px', color: 'var(--bento-text-muted)' }}>
          {helperText}
        </span>
      )}
    </div>
  );
};

/**
 * Button
 * Primary (Cream on dark, Blackstone on light), Secondary (Glass with >=3:1 border), Destructive (Plum).
 */
export const Button = ({
  children,
  variant = 'primary', // 'primary' | 'secondary' | 'destructive' | 'icon'
  icon: Icon,
  disabled = false,
  type = 'button',
  onClick,
  className = '',
  ...props
}) => {
  const variantClass = `bento-btn-${variant}`;

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`bento-btn ${variantClass} ${className}`.trim()}
      {...props}
    >
      {Icon && <Icon size={18} strokeWidth={2.2} />}
      {children}
    </button>
  );
};

