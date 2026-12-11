import React, { useState } from 'react';
import {
  Bell,
  Buildings,
  CaretLeft,
  CaretRight,
  Moon,
  SignOut,
  Sun,
} from '@phosphor-icons/react';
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
  isDark = true,
  sidebarVariant = 'fixed-ocean', // 'fixed-ocean' | 'themed'
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const activeNav = navItems.find((item) => item.path === activePath);
  const activeTitle = activeNav?.label || 'Workspace';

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
            style={{ color: 'inherit', minHeight: '32px', minWidth: '32px' }}
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <CaretRight size={16} weight="regular" /> : <CaretLeft size={16} weight="regular" />}
          </button>
        </div>

        {!collapsed && <div className="ocean-rail-section-label">Workspace</div>}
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
                {Icon && <Icon size={18} weight="regular" aria-hidden="true" />}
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
            <div className="ocean-breadcrumb" aria-label="Current Page">
              <span className="ocean-breadcrumb-root">{currentSociety?.name || 'Workspace'}</span>
              <span className="ocean-breadcrumb-sep">/</span>
              <span className="ocean-breadcrumb-current">{activeTitle}</span>
            </div>
            {societies.length > 1 && (
              <div className="ocean-pill-control">
                <Buildings size={14} weight="regular" aria-hidden="true" />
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
              </div>
            )}
            {onOpenJoinModal && (
              <button
                type="button"
                className="ocean-join-link"
                onClick={onOpenJoinModal}
              >
                + Join
              </button>
            )}
          </div>

          <div className="ocean-topbar-group">
            <button
              type="button"
              className="ocean-btn ocean-btn--secondary ocean-btn--icon"
              onClick={onToggleTheme}
              title={isDark ? 'Switch to Light mode' : 'Switch to Dark mode'}
              aria-label={isDark ? 'Switch to Sand light theme' : 'Switch to Deep Ocean dark theme'}
            >
              {isDark ? <Sun size={16} weight="regular" /> : <Moon size={16} weight="regular" />}
            </button>
            <button
              type="button"
              className="ocean-btn ocean-btn--secondary ocean-btn--icon"
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell size={16} weight="regular" />
            </button>
            {onSignOut && (
              <button
                type="button"
                className="ocean-btn ocean-btn--secondary ocean-btn--icon"
                onClick={onSignOut}
                title="Sign Out"
                aria-label="Sign Out"
              >
                <SignOut size={16} weight="regular" />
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

