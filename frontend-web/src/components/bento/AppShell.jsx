import React, { useState } from 'react';
import { 
  Building2, 
  Bell, 
  Sun, 
  Moon, 
  LogOut, 
  ChevronLeft, 
  ChevronRight,
  Menu,
  ShieldCheck,
  Briefcase
} from 'lucide-react';
import altsanLogo from '../../assets/altsan-logo.png';
import './Bento.css';

export const AppShell = ({
  children,
  currentRole = 'supervisor',
  currentUser = 'User',
  currentSociety = { name: 'Lotus Residency' },
  societies = [],
  onSelectSociety,
  onOpenJoinModal,
  navItems = [],
  activePath = '/',
  onNavigate,
  onSignOut,
  onToggleTheme,
  onRoleChange,
  isDark = true,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showMobileDrawer, setShowMobileDrawer] = useState(false);

  return (
    <div className={`bento-app-layout ${isDark ? 'dark-theme' : 'light-theme'}`}>
      
      {/* ── Desktop Collapsible Glass Sidebar (Real Backdrop-Filter) ── */}
      <aside className={`bento-sidebar ${isCollapsed ? 'collapsed' : ''} bento-glass-shell`}>
        <div className="bento-sidebar-header">
          <div className="bento-sidebar-brand">
            <img src={altsanLogo} alt="Altsan Logo" className="bento-sidebar-logo" />
            {!isCollapsed && (
              <span style={{ fontFamily: 'var(--bento-font-display)', fontWeight: 800, fontSize: '18px', letterSpacing: '-0.5px' }}>
                Altsan
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="bento-btn bento-btn-icon"
            style={{ minHeight: '32px', width: '32px', background: 'transparent' }}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>

        <nav className="bento-sidebar-nav" aria-label="Main Navigation">
          {navItems.map((item) => {
            const isActive = activePath === item.path;
            const Icon = item.icon || Briefcase;

            return (
              <button
                key={item.path}
                type="button"
                onClick={() => onNavigate && onNavigate(item.path)}
                className={`bento-nav-item ${isActive ? 'active' : ''}`}
                title={isCollapsed ? item.label : undefined}
                aria-current={isActive ? 'page' : undefined}
              >
                {isActive && <div className="bento-nav-indicator" />}
                <Icon size={20} strokeWidth={isActive ? 2.5 : 2} />
                {!isCollapsed && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer User Info */}
        <div style={{ padding: '16px 14px', borderTop: '1px solid var(--bento-border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div 
              style={{ 
                width: '36px', 
                height: '36px', 
                borderRadius: '50%', 
                background: 'var(--bento-surface-solid)', 
                border: '1px solid var(--bento-border-solid)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: '14px',
                flexShrink: 0
              }}
            >
              {currentUser.charAt(0).toUpperCase()}
            </div>
            {!isCollapsed && (
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '14px', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {currentUser}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--bento-text-muted)', textTransform: 'uppercase' }}>
                  {currentRole}
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* ── Main Content Area ── */}
      <div className="bento-main-container">
        
        {/* Top Glass Header */}
        <header className="bento-header bento-glass-shell">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              type="button"
              className="bento-btn bento-btn-icon"
              style={{ display: 'none' }} /* Visible on mobile */
              onClick={() => setShowMobileDrawer(!showMobileDrawer)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>

            {/* Society / Tenant Switcher */}
            <div 
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '8px', 
                padding: '4px 10px', 
                borderRadius: 'var(--bento-radius-pill)', 
                background: 'var(--bento-surface-stat)',
                border: '1px solid var(--bento-border-control)'
              }}
            >
              <Building2 size={16} style={{ color: 'var(--bento-accent-plum)', flexShrink: 0 }} />
              {societies && societies.length > 1 ? (
                <select
                  value={currentSociety?.id || ''}
                  onChange={(e) => {
                    const selId = e.target.value;
                    const found = societies.find(s => String(s.id) === String(selId));
                    if (found && onSelectSociety) {
                      onSelectSociety(found);
                    }
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--bento-text-primary)',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    outline: 'none',
                    maxWidth: '170px'
                  }}
                  aria-label="Switch Active Tenant Society"
                >
                  {societies.map((soc) => (
                    <option 
                      key={soc.id} 
                      value={soc.id}
                      style={{ background: 'var(--bento-surface-solid)', color: 'var(--bento-text-primary)' }}
                    >
                      {soc.name} {soc.role ? `(${soc.role})` : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <span 
                  style={{ 
                    fontSize: '13px', 
                    fontWeight: 700, 
                    maxWidth: '160px', 
                    whiteSpace: 'nowrap', 
                    overflow: 'hidden', 
                    textOverflow: 'ellipsis' 
                  }}
                  title={currentSociety?.name || 'Grand Heights Society'}
                >
                  {currentSociety?.name || 'Grand Heights Society'}
                </span>
              )}

              {onOpenJoinModal && (
                <button
                  type="button"
                  onClick={onOpenJoinModal}
                  title="Join a society with invite code"
                  style={{
                    background: 'var(--bento-surface-glass)',
                    border: '1px solid var(--bento-border-control)',
                    color: 'var(--bento-accent-orange)',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    padding: '2px 8px',
                    borderRadius: 'var(--bento-radius-pill)',
                    lineHeight: '1.4'
                  }}
                >
                  + Join
                </button>
              )}
            </div>

            {/* Role Switcher Pill */}
            {onRoleChange && (
              <div 
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '6px', 
                  padding: '5px 12px', 
                  borderRadius: 'var(--bento-radius-pill)', 
                  background: 'var(--bento-surface-stat)',
                  border: '1px solid var(--bento-border-control)'
                }}
              >
                <span style={{ fontSize: '11px', color: 'var(--bento-text-muted)', fontWeight: 600 }}>Role:</span>
                <select
                  value={currentRole.toLowerCase()}
                  onChange={(e) => onRoleChange(e.target.value)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--bento-text-primary)',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    outline: 'none'
                  }}
                  aria-label="Switch Active Portal Role View"
                >
                  <option value="supervisor" style={{ background: 'var(--bento-surface-solid)', color: 'var(--bento-text-primary)' }}>Supervisor</option>
                  <option value="chairman" style={{ background: 'var(--bento-surface-solid)', color: 'var(--bento-text-primary)' }}>Chairman</option>
                  <option value="director" style={{ background: 'var(--bento-surface-solid)', color: 'var(--bento-text-primary)' }}>Director</option>
                  <option value="member" style={{ background: 'var(--bento-surface-solid)', color: 'var(--bento-text-primary)' }}>Resident</option>
                  <option value="worker" style={{ background: 'var(--bento-surface-solid)', color: 'var(--bento-text-primary)' }}>Worker</option>
                </select>
              </div>
            )}
          </div>

          {/* Right Action Icons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={onToggleTheme}
              className="bento-btn bento-btn-icon"
              style={{ background: 'var(--bento-surface-glass)', border: '1px solid var(--bento-border-control)' }}
              aria-label="Toggle dark/light theme"
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <button
              type="button"
              className="bento-btn bento-btn-icon"
              style={{ background: 'var(--bento-surface-glass)', border: '1px solid var(--bento-border-control)', position: 'relative' }}
              aria-label="Notifications"
            >
              <Bell size={18} />
              <span 
                style={{ 
                  position: 'absolute', 
                  top: '8px', 
                  right: '8px', 
                  width: '8px', 
                  height: '8px', 
                  borderRadius: '50%', 
                  background: 'var(--bento-accent-plum)' 
                }} 
              />
            </button>

            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="bento-btn bento-btn-icon"
                style={{ background: 'var(--bento-surface-glass)', border: '1px solid var(--bento-border-control)' }}
                aria-label="Sign Out"
              >
                <LogOut size={18} />
              </button>
            )}
          </div>
        </header>

        {/* Content Body */}
        <main className="bento-content-body">
          {children}
        </main>
      </div>

      {/* ── Mobile Bottom Navigation Bar (Phones) ── */}
      <nav className="bento-mobile-bottom-nav bento-glass-shell" aria-label="Mobile Navigation">
        {navItems.slice(0, 5).map((item) => {
          const isActive = activePath === item.path;
          const Icon = item.icon || Briefcase;

          return (
            <button
              key={item.path}
              type="button"
              onClick={() => onNavigate && onNavigate(item.path)}
              className="bento-btn bento-btn-icon"
              style={{
                background: isActive ? 'var(--bento-surface-solid)' : 'transparent',
                border: isActive ? '1px solid var(--bento-border-control)' : 'none',
                color: isActive ? 'var(--bento-text-primary)' : 'var(--bento-text-muted)',
                position: 'relative'
              }}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon size={20} strokeWidth={isActive ? 2.5 : 2} />
              {isActive && (
                <div 
                  style={{ 
                    position: 'absolute', 
                    bottom: '4px', 
                    width: '16px', 
                    height: '2px', 
                    background: 'var(--bento-accent-plum)' 
                  }} 
                />
              )}
            </button>
          );
        })}
      </nav>

    </div>
  );
};

export default AppShell;

