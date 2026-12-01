import React, { useState } from 'react';
import {
  Bell,
  Building2,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Moon,
  Sun,
} from 'lucide-react';
import altsanLogo from '../../assets/altsan-logo.png';
import './Ocean.css';

export const AppShell = ({
  children,
  currentRole = 'supervisor',
  currentUser = 'User',
  currentSociety = { name: 'Altus Prime Society' },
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
  sidebarVariant = 'fixed-ocean', // 'fixed-ocean' | 'themed'
}) => {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className={`ocean-shell ${isDark ? 'theme-ocean' : 'theme-sand'}`}>
      <aside className={`ocean-rail ocean-rail--${sidebarVariant} ${collapsed ? 'collapsed' : ''}`}>
        <div className="ocean-rail-brand">
          <div className="ocean-rail-logo-wrap">
            <img src={altsanLogo} alt="Altsan" className="ocean-rail-logo" />
            {!collapsed && <span className="ocean-brand-title">Altsan</span>}
          </div>
          <button
            type="button"
            className="ocean-btn ocean-btn--quiet ocean-btn--icon"
            style={{ color: 'inherit', minHeight: '36px', minWidth: '36px' }}
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        <nav className="ocean-nav" aria-label="Main Navigation">
          {navItems.map((item) => {
            const isActive = activePath === item.path;
            const Icon = item.icon;
            return (
              <button
                key={item.path}
                type="button"
                className={`ocean-nav-item ${isActive ? 'active' : ''}`}
                onClick={() => onNavigate && onNavigate(item.path)}
                aria-current={isActive ? 'page' : undefined}
                title={collapsed ? item.label : undefined}
              >
                {isActive && <span className="ocean-nav-coral-bar" aria-hidden="true" />}
                {Icon && <Icon size={18} aria-hidden="true" />}
                {!collapsed && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div style={{ paddingTop: '16px', borderTop: '1px solid var(--border-hairline)', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              background: 'var(--coral-500)',
              color: 'var(--ocean-900)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 600,
              flexShrink: 0,
            }}
          >
            {currentUser.charAt(0).toUpperCase()}
          </div>
          {!collapsed && (
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '14px', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {currentUser}
              </div>
              <div className="ocean-rail-muted" style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {currentRole}
              </div>
            </div>
          )}
        </div>
      </aside>

      <div className="ocean-main">
        <header className="ocean-topbar">
          <div className="ocean-topbar-group">
            <div className="ocean-pill-control">
              <Building2 size={15} aria-hidden="true" />
              {societies.length > 1 ? (
                <select
                  className="ocean-pill-select"
                  value={currentSociety?.id || ''}
                  onChange={(e) => {
                    const found = societies.find((s) => String(s.id) === String(e.target.value));
                    if (found && onSelectSociety) onSelectSociety(found);
                  }}
                  aria-label="Switch Active Society"
                >
                  {societies.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              ) : (
                <span>{currentSociety?.name || 'Altus Prime Society'}</span>
              )}
              {onOpenJoinModal && (
                <button
                  type="button"
                  onClick={onOpenJoinModal}
                  style={{ border: 'none', background: 'transparent', color: 'var(--text-coral)', fontWeight: 600, fontSize: '12px', cursor: 'pointer' }}
                >
                  + Join
                </button>
              )}
            </div>

            {onRoleChange && (
              <div className="ocean-pill-control">
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>View:</span>
                <select
                  className="ocean-pill-select"
                  value={currentRole.toLowerCase()}
                  onChange={(e) => onRoleChange(e.target.value)}
                  aria-label="Switch Portal View"
                >
                  <option value="supervisor">Supervisor</option>
                  <option value="chairman">Chairman</option>
                  <option value="director">Director</option>
                  <option value="member">Resident</option>
                  <option value="worker">Worker</option>
                </select>
              </div>
            )}
          </div>

          <div className="ocean-topbar-group">
            <button
              type="button"
              className="ocean-btn ocean-btn--secondary ocean-btn--icon"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to Sand light theme' : 'Switch to Deep Ocean dark theme'}
            >
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button
              type="button"
              className="ocean-btn ocean-btn--secondary ocean-btn--icon"
              aria-label="Notifications"
            >
              <Bell size={16} />
            </button>
            {onSignOut && (
              <button
                type="button"
                className="ocean-btn ocean-btn--secondary ocean-btn--icon"
                onClick={onSignOut}
                aria-label="Sign Out"
              >
                <LogOut size={16} />
              </button>
            )}
          </div>
        </header>

        <main className="ocean-content">{children}</main>
      </div>

      <nav className="ocean-mobile-nav" aria-label="Mobile Navigation">
        {navItems.slice(0, 5).map((item) => {
          const isActive = activePath === item.path;
          const Icon = item.icon;
          return (
            <button
              key={item.path}
              type="button"
              className={`ocean-mobile-nav-btn ${isActive ? 'active' : ''}`}
              onClick={() => onNavigate && onNavigate(item.path)}
              aria-current={isActive ? 'page' : undefined}
            >
              {Icon && <Icon size={18} aria-hidden="true" />}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

