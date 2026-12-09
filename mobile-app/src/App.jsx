import React, { useState, useEffect } from 'react';
import AttendanceScreen from './screens/AttendanceScreen.jsx';
import JobsScreen from './screens/JobsScreen.jsx';
import altsanLogo from './assets/altsan-logo.png';
import { SecureStorage } from './services/secureStorage.js';
import {
  API_BASE,
  subscribeAuthEvents,
  subscribeClockDrift,
  getIsClockDrifted,
} from './services/apiClient.js';
import {
  getPendingCount,
  hasPendingItems,
  flushQueue,
  subscribeQueueEvents,
} from './services/offlineQueue.js';
import { getDeviceId } from './utils/uuid.js';
import { useI18n } from './context/I18nContext.jsx';
import { fetchAndApplyConfigBundle } from './utils/configBundle.js';

function App() {
  const { locale, setLocale, t, getFriendlyError } = useI18n();

  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [initLoading, setInitLoading] = useState(true);

  const [activeTab, setActiveTab] = useState('attendance');
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [clockDriftAlert, setClockDriftAlert] = useState(getIsClockDrifted());
  const [configBanner, setConfigBanner] = useState(null);

  useEffect(() => {
    fetchAndApplyConfigBundle({
      apiBaseUrl: API_BASE,
      clientType: user?.client_type || '',
      societyId: user?.society_id || '',
    }).then((res) => setConfigBanner(res?.banner || null));
  }, [user?.client_type, user?.society_id]);

  // Phone + OTP State
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  // Theme State (Night Mode default, Day Mode 60-25-15 toggle)
  const [isDark, setIsDark] = useState(() => {
    try {
      return localStorage.getItem('altsan_mobile_theme') !== 'light';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    const mode = isDark ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', mode);
    document.body.classList.toggle('light-theme', !isDark);
    document.body.classList.toggle('dark-theme', isDark);
    try {
      localStorage.setItem('altsan_mobile_theme', mode);
    } catch {
      // ignore storage failure
    }
  }, [isDark]);

  const toggleTheme = () => setIsDark((prev) => !prev);

  // Password / Direct Login State
  const [usePasswordLogin, setUsePasswordLogin] = useState(false);
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');

  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginMessage, setLoginMessage] = useState('');

  // 1. Initial SecureStorage hydration
  useEffect(() => {
    (async () => {
      try {
        const storedToken = await SecureStorage.get('access_token');
        const storedUser = await SecureStorage.get('worker_profile');
        if (storedToken && storedUser) {
          setToken(storedToken);
          setUser(JSON.parse(storedUser));
        }
      } catch (err) {
        console.warn('[App] Token hydration error:', err);
      } finally {
        setInitLoading(false);
      }
    })();
  }, []);

  // 2. Auth revocation & Clock drift listeners
  useEffect(() => {
    const unsubAuth = subscribeAuthEvents((event) => {
      if (event.type === 'LOGOUT') {
        setToken(null);
        setUser(null);
      }
    });

    const unsubClock = subscribeClockDrift(({ isClockDrifted }) => {
      setClockDriftAlert(isClockDrifted);
    });

    return () => {
      unsubAuth();
      unsubClock();
    };
  }, []);

  // 3. Queue Pending Items Badge
  useEffect(() => {
    if (!user?.id) return;

    getPendingCount(user.id).then(setPendingSyncCount);
    const unsubQueue = subscribeQueueEvents(({ workerId, pendingCount }) => {
      if (workerId === user.id) {
        setPendingSyncCount(pendingCount);
      }
    });

    return () => unsubQueue();
  }, [user?.id]);

  // 4. OTP cooldown ticker
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // ── Manual Sync Action ─────────────────────────────────────────
  const handleManualSync = async () => {
    if (!user?.id || isSyncing) return;
    setIsSyncing(true);
    try {
      await flushQueue(user.id);
      const count = await getPendingCount(user.id);
      setPendingSyncCount(count);
    } finally {
      setIsSyncing(false);
    }
  };

  // ── Request OTP ────────────────────────────────────────────────
  const handleRequestOtp = async (e) => {
    e?.preventDefault();
    setLoginLoading(true);
    setLoginError('');
    setLoginMessage('');

    const trimmedPhone = phone.trim();
    if (!trimmedPhone || trimmedPhone.replace(/\D/g, '').length < 10) {
      setLoginError(t('login_phone_label'));
      setLoginLoading(false);
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/auth/otp/request/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: trimmedPhone,
          device_id: getDeviceId(),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (res.status === 429) {
          if (data.cooldown_seconds) setCooldown(data.cooldown_seconds);
          throw new Error(data.error || t('error_rate_limited', { seconds: 30 }));
        }
        throw new Error(data.error || 'Failed to dispatch verification code.');
      }

      setOtpSent(true);
      setCooldown(data.cooldown_seconds || 30);
      setLoginMessage(data.message || 'OTP sent successfully.');
    } catch (err) {
      setLoginError(getFriendlyError(err));
    } finally {
      setLoginLoading(false);
    }
  };

  // ── Verify OTP / Code ──────────────────────────────────────────
  const handleVerifyOtp = async (e) => {
    e?.preventDefault();
    setLoginLoading(true);
    setLoginError('');

    const trimmedCode = otpCode.trim();
    if (!trimmedCode || trimmedCode.length < 4) {
      setLoginError(t('login_otp_label'));
      setLoginLoading(false);
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/auth/otp/verify/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: phone.trim(),
          code: trimmedCode,
          device_id: getDeviceId(),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.error || 'Invalid or expired verification code.');
      }

      // Store credentials into Keystore SecureStorage (Amendment 4)
      await SecureStorage.set('access_token', data.access);
      if (data.refresh) {
        await SecureStorage.set('refresh_token', data.refresh);
      }

      const workerProfile = {
        id: String(data.worker_id),
        worker_id: String(data.worker_id),
        username: data.username,
        verification_status: data.verification_status,
      };

      await SecureStorage.set('worker_profile', JSON.stringify(workerProfile));
      setUser(workerProfile);
      setToken(data.access);
    } catch (err) {
      setLoginError(getFriendlyError(err));
    } finally {
      setLoginLoading(false);
    }
  };

  // ── Password / Direct Credentials Login ────────────────────────
  const handlePasswordLogin = async (e) => {
    e?.preventDefault();
    setLoginLoading(true);
    setLoginError('');
    setLoginMessage('');

    try {
      const res = await fetch(`${API_BASE}/auth/login/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: usernameInput.trim(),
          password: passwordInput,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || data.error || 'Invalid credentials');
      }

      await SecureStorage.set('access_token', data.access);
      if (data.refresh) {
        await SecureStorage.set('refresh_token', data.refresh);
      }

      let profile = {
        id: data.user_id || 'worker-1',
        worker_id: data.user_id || 'worker-1',
        username: usernameInput.trim(),
        role: 'WORKER',
        verification_status: 'VERIFIED',
      };

      try {
        const meRes = await fetch(`${API_BASE}/user/me/`, {
          headers: { Authorization: `Bearer ${data.access}` },
        });
        if (meRes.ok) {
          const meData = await meRes.json();
          profile = { ...profile, ...meData, id: meData.id || profile.id };
        }
      } catch (err) {
        console.warn('Profile fetch fallback:', err);
      }

      await SecureStorage.set('worker_profile', JSON.stringify(profile));
      setUser(profile);
      setToken(data.access);
    } catch (err) {
      setLoginError(getFriendlyError(err));
    } finally {
      setLoginLoading(false);
    }
  };

  // ── Safe Logout with Pending Items Warning (Amendment 3) ────────
  const handleLogout = async () => {
    if (user?.id) {
      const hasPending = await hasPendingItems(user.id);
      if (hasPending) {
        const count = await getPendingCount(user.id);
        const proceed = window.confirm(t('login_logout_confirm', { count }));
        if (!proceed) return;
      }
    }

    await SecureStorage.clearTokens();
    setToken(null);
    setUser(null);
    setOtpSent(false);
    setOtpCode('');
  };

  const toggleLanguage = () => {
    setLocale(locale === 'hi' ? 'en' : 'hi');
  };

  if (initLoading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-main)', color: 'var(--text-main)' }}>
        <p>Loading Altsan Worker…</p>
      </div>
    );
  }

  const isStagingEnv = import.meta.env.VITE_APP_ENV === 'staging' || import.meta.env.MODE === 'staging';

  // ── Login Screen ───────────────────────────────────────────────
  if (!token) {
    return (
      <div
        className="mobile-login-container"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          padding: '24px',
          backgroundColor: 'var(--bg-main)',
          color: 'var(--text-main)',
          position: 'relative',
        }}
      >
        {/* Staging Environment Banner (Amendment 6 & 7) */}
        {isStagingEnv && (
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              background: '#f59e0b',
              color: '#000000',
              padding: '6px 12px',
              fontSize: '11px',
              fontWeight: 900,
              letterSpacing: '0.5px',
              textAlign: 'center',
              zIndex: 9999,
            }}
          >
            🟡 STAGING ENVIRONMENT — DO NOT USE REAL DATA
          </div>
        )}
        <div
          style={{
            width: '100%',
            maxWidth: '380px',
            background: 'var(--bg-card)',
            padding: '32px 24px',
            borderRadius: '24px',
            boxShadow: 'var(--shadow-soft)',
            border: 'var(--border-strong)',
            textAlign: 'center',
          }}
        >
          {/* Header theme & language toggles */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <button
              type="button"
              className="lang-toggle-btn"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to Day Mode' : 'Switch to Night Mode'}
            >
              {isDark ? '☀️ Day' : '🌙 Night'}
            </button>
            <button type="button" className="lang-toggle-btn" onClick={toggleLanguage}>
              🌐 {locale === 'hi' ? 'English' : 'हिन्दी'}
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}>
            <img
              src={altsanLogo}
              alt="Altsan Logo"
              style={{
                height: '76px',
                width: 'auto',
                objectFit: 'contain',
                filter: 'drop-shadow(0 8px 16px rgba(0,0,0,0.5))',
              }}
            />
          </div>

          <h2 style={{ fontSize: '24px', fontWeight: 800, marginBottom: '4px' }}>
            {t('app_name')}
          </h2>
          <p style={{ color: '#cbd5e1', fontSize: '13px', marginBottom: '24px' }}>
            {t('app_tagline')}
          </p>

          {loginError && (
            <div
              style={{
                background: 'rgba(239, 68, 68, 0.2)',
                color: '#fca5a5',
                padding: '12px',
                borderRadius: '12px',
                fontSize: '13px',
                marginBottom: '16px',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                textAlign: 'left',
              }}
            >
              ⚠️ {loginError}
            </div>
          )}

          {loginMessage && (
            <div
              style={{
                background: 'rgba(16, 185, 129, 0.2)',
                color: '#86efac',
                padding: '12px',
                borderRadius: '12px',
                fontSize: '13px',
                marginBottom: '16px',
                border: '1px solid rgba(16, 185, 129, 0.4)',
                textAlign: 'left',
              }}
            >
              ℹ️ {loginMessage}
            </div>
          )}

          {/* Login Mode Toggle */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
            <button
              type="button"
              onClick={() => { setUsePasswordLogin(false); setLoginError(''); }}
              style={{
                flex: 1,
                padding: '10px',
                borderRadius: '10px',
                border: 'none',
                background: !usePasswordLogin ? '#2563eb' : '#1e293b',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              📱 Phone + OTP
            </button>
            <button
              type="button"
              onClick={() => { setUsePasswordLogin(true); setLoginError(''); }}
              style={{
                flex: 1,
                padding: '10px',
                borderRadius: '10px',
                border: 'none',
                background: usePasswordLogin ? '#2563eb' : '#1e293b',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              🔑 Username
            </button>
          </div>

          {usePasswordLogin ? (
            <form
              onSubmit={handlePasswordLogin}
              style={{ display: 'flex', flexDirection: 'column', gap: '16px', textAlign: 'left' }}
            >
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  Username / यूज़रनेम
                </label>
                <input
                  type="text"
                  placeholder="worker"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '14px 16px',
                    borderRadius: '12px',
                    background: '#17223b',
                    border: '1px solid rgba(255,255,255,0.2)',
                    color: 'white',
                    fontSize: '16px',
                    outline: 'none',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  Password / पासवर्ड
                </label>
                <input
                  type="password"
                  placeholder="altus123"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '14px 16px',
                    borderRadius: '12px',
                    background: '#17223b',
                    border: '1px solid rgba(255,255,255,0.2)',
                    color: 'white',
                    fontSize: '16px',
                    outline: 'none',
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                style={{
                  marginTop: '8px',
                  padding: '16px',
                  borderRadius: '14px',
                  background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                  color: 'white',
                  border: 'none',
                  fontSize: '16px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  minHeight: '52px',
                }}
              >
                {loginLoading ? 'प्रतीक्षा करें…' : 'साइन इन करें / Sign In'}
              </button>
            </form>
          ) : (
          <form
            onSubmit={otpSent ? handleVerifyOtp : handleRequestOtp}
            style={{ display: 'flex', flexDirection: 'column', gap: '16px', textAlign: 'left' }}
          >
            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                {t('login_phone_label')}
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="tel"
                  placeholder={t('login_phone_placeholder')}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={otpSent}
                  required
                  style={{
                    width: '100%',
                    padding: '14px 16px',
                    borderRadius: '12px',
                    background: otpSent ? '#0f172a' : '#17223b',
                    border: '1px solid rgba(255,255,255,0.2)',
                    color: 'white',
                    fontSize: '16px',
                    outline: 'none',
                  }}
                />
                {otpSent && (
                  <button
                    type="button"
                    onClick={() => {
                      setOtpSent(false);
                      setOtpCode('');
                    }}
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      color: '#60a5fa',
                      border: 'none',
                      fontSize: '12px',
                      cursor: 'pointer',
                      fontWeight: 700,
                    }}
                  >
                    बदलें / Change
                  </button>
                )}
              </div>
            </div>

            {otpSent && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '13px', fontWeight: 700, color: '#cbd5e1' }}>
                    {t('login_otp_label')}
                  </label>
                  <button
                    type="button"
                    disabled={cooldown > 0 || loginLoading}
                    onClick={handleRequestOtp}
                    style={{
                      background: 'transparent',
                      color: cooldown > 0 ? '#64748b' : '#38bdf8',
                      border: 'none',
                      fontSize: '12px',
                      cursor: cooldown > 0 ? 'default' : 'pointer',
                      fontWeight: 700,
                    }}
                  >
                    {cooldown > 0 ? t('login_resend_cooldown', { seconds: cooldown }) : t('login_resend_otp')}
                  </button>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="••••••"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  required
                  autoFocus
                  style={{
                    width: '100%',
                    padding: '14px 16px',
                    borderRadius: '12px',
                    background: '#17223b',
                    border: '2px solid #3b82f6',
                    color: 'white',
                    fontSize: '22px',
                    letterSpacing: '8px',
                    textAlign: 'center',
                    outline: 'none',
                  }}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              style={{
                marginTop: '8px',
                padding: '16px',
                borderRadius: '14px',
                background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                color: 'white',
                border: 'none',
                fontSize: '16px',
                fontWeight: 800,
                cursor: 'pointer',
                minHeight: '52px',
              }}
            >
              {loginLoading ? 'प्रतीक्षा करें…' : otpSent ? t('login_verify_button') : t('login_send_otp')}
            </button>
          </form>
          )}
        </div>
      </div>
    );
  }

  // ── Authenticated App Shell ────────────────────────────────────
  return (
    <div className="mobile-app-wrapper" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {configBanner?.active && (
        <div
          role="status"
          style={{
            background: 'var(--bg-surface, #1e293b)',
            color: 'var(--text-primary, #f8fafc)',
            padding: '8px 12px',
            fontSize: '12px',
            borderBottom: '1px solid rgba(148,163,184,0.25)',
          }}
        >
          <strong>{locale === 'hi' && configBanner.title_hi ? configBanner.title_hi : configBanner.title_en}</strong>
          {' — '}
          {locale === 'hi' && configBanner.markdown_hi ? configBanner.markdown_hi : configBanner.markdown_en}
        </div>
      )}
      {/* Staging Environment Banner (Amendment 6 & 7) */}
      {isStagingEnv && (
        <div
          style={{
            background: '#f59e0b',
            color: '#000000',
            padding: '6px 12px',
            fontSize: '11px',
            fontWeight: 900,
            letterSpacing: '0.5px',
            textAlign: 'center',
            zIndex: 9999,
          }}
        >
          🟡 STAGING ENVIRONMENT — DO NOT USE REAL DATA
        </div>
      )}

      {/* Clock Drift Alert Banner */}
      {clockDriftAlert && (
        <div
          style={{
            background: '#b45309',
            color: '#fff',
            padding: '10px 16px',
            fontSize: '12px',
            fontWeight: 700,
            textAlign: 'center',
          }}
        >
          ⚠️ {t('clock_drift_warning')}
        </div>
      )}

      {/* Persistent Queue Sync Indicator Banner */}
      {pendingSyncCount > 0 && (
        <div className="sync-banner">
          <span>⏳ {t('sync_pending_banner', { count: pendingSyncCount })}</span>
          <button type="button" onClick={handleManualSync} disabled={isSyncing}>
            {isSyncing ? t('sync_in_progress') : t('sync_button')}
          </button>
        </div>
      )}

      {/* Active Screen */}
      {activeTab === 'attendance' && (
        <AttendanceScreen
          worker={user}
          onTabChange={setActiveTab}
          onLanguageToggle={toggleLanguage}
          locale={locale}
          isDark={isDark}
          onToggleTheme={toggleTheme}
        />
      )}

      {activeTab === 'jobs' && (
        <JobsScreen
          worker={user}
          onTabChange={setActiveTab}
          onLanguageToggle={toggleLanguage}
          locale={locale}
          isDark={isDark}
          onToggleTheme={toggleTheme}
        />
      )}

      {activeTab === 'earnings' && (
        <div style={{ padding: '32px 20px', textAlign: 'center', color: 'var(--text-main)' }}>
          <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <h2>{t('nav_earnings')}</h2>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <button type="button" className="lang-toggle-btn" onClick={toggleTheme}>
                {isDark ? '☀️' : '🌙'}
              </button>
              <button
                onClick={handleLogout}
                style={{
                  background: 'rgba(239, 68, 68, 0.2)',
                  color: '#f87171',
                  border: '1px solid rgba(239, 68, 68, 0.4)',
                  padding: '8px 14px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {t('login_logout')}
              </button>
            </div>
          </header>

          <div
            style={{
              background: 'var(--bg-card)',
              borderRadius: '20px',
              padding: '24px 20px',
              border: 'var(--border-strong)',
              marginBottom: '20px',
            }}
          >
            <p style={{ color: 'var(--text-soft)', fontSize: '14px', marginBottom: '8px' }}>Verified Balance</p>
            <h1 style={{ fontSize: '36px', fontWeight: 800, color: 'var(--accent-orange)' }}>₹350.00</h1>
            <p style={{ fontSize: '13px', color: 'var(--success-glow)', marginTop: '8px' }}>● 100% Payout Reliability</p>
          </div>

          <nav className="mobile-tab-bar">
            <div className="tab-item" onClick={() => setActiveTab('attendance')}>
              <div className="tab-icon">🕒</div>
              <span>{t('nav_attendance')}</span>
            </div>
            <div className="tab-item" onClick={() => setActiveTab('jobs')}>
              <div className="tab-icon">💼</div>
              <span>{t('nav_jobs')}</span>
            </div>
            <div className="tab-item active" onClick={() => setActiveTab('earnings')}>
              <div className="tab-icon">💰</div>
              <span>{t('nav_earnings')}</span>
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}

export default App;
