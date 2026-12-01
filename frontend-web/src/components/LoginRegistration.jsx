import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, ScanFace, Building2, Sun, Moon } from 'lucide-react';
import { authApi, userApi } from '../utils/api';
import { getLoginErrorMessage } from '../utils/errorMessages';
import { useTheme } from '../context/ThemeContext';
import altsanLogo from '../assets/altsan-logo.png';
import '../tokens/tokens.css';
import './ocean/Ocean.css';
import { Button, FormField, StatNumeral, TideLine, ContourTexture } from './ocean';

const LoginRegistration = ({ onLoginSuccess }) => {
  const { isDark, toggleTheme } = useTheme();
  const [isLogin, setIsLogin] = useState(true);
  const [isRegisterSuccess, setIsRegisterSuccess] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    role: 'SUPERVISOR'
  });
  const [loading, setLoading] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    try {
      if (isLogin) {
        setIsScanning(true);
        // Biometric scan simulation
        await new Promise(resolve => setTimeout(resolve, 800));
        setIsScanning(false);
        
        // Step 1: Authenticate and get JWT tokens
        const response = await authApi.login({
          username: formData.username,
          password: formData.password
        });
        
        const { access, refresh } = response.data;
        localStorage.setItem('altsan_token', access);
        localStorage.setItem('altsan_refresh', refresh);
        
        // Step 2: Determine active portal role
        const targetRole = formData.role || 'SUPERVISOR';
        try {
          const profileResponse = await userApi.me();
          const serverRole = profileResponse.data.role && profileResponse.data.role !== 'MEMBER'
            ? profileResponse.data.role
            : targetRole;
          onLoginSuccess({
            username: profileResponse.data.username || formData.username,
            role: serverRole
          });
        } catch (profileErr) {
          console.warn("Could not fetch profile, using selected portal role:", profileErr);
          onLoginSuccess({
            username: formData.username,
            role: targetRole
          });
        }
      } else {
        // Registration Flow — call real backend API
        try {
          await authApi.register({
            username: formData.username,
            email: formData.email,
            password: formData.password,
            role: formData.role
          });
          
          setIsRegisterSuccess(true);
          
          setTimeout(async () => {
            try {
              const loginRes = await authApi.login({
                username: formData.username,
                password: formData.password
              });
              localStorage.setItem('altsan_token', loginRes.data.access);
              localStorage.setItem('altsan_refresh', loginRes.data.refresh);
              
              const profileRes = await userApi.me();
              setIsRegisterSuccess(false);
              onLoginSuccess({
                username: profileRes.data.username,
                role: profileRes.data.role
              });
            } catch (autoLoginErr) {
              setIsRegisterSuccess(false);
              setIsLogin(true);
              setError('Account created! Please sign in with your credentials.');
            }
          }, 1500);
        } catch (regErr) {
          const errMsg = regErr.response?.data?.error || 'Registration failed. Please check your details and try again.';
          setError(errMsg);
        }
      }
    } catch (err) {
      const message = getLoginErrorMessage(err);
      setError(message);
      console.error('[Auth Error]', err);
    } finally {
      setLoading(false);
      setIsScanning(false);
    }
  };

  return (
    <main
      className={isDark ? 'theme-ocean' : 'theme-sand'}
      style={{
        minHeight: '100dvh',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        boxSizing: 'border-box',
        backgroundColor: 'var(--bg-page)',
        backgroundImage: isDark
          ? 'radial-gradient(circle at 18% 22%, var(--hero-pool-teal), transparent 45%), radial-gradient(circle at 82% 24%, var(--hero-pool-coral), transparent 42%), radial-gradient(circle at 70% 85%, var(--hero-pool-seafoam), transparent 45%)'
          : 'none',
        color: 'var(--text-primary)',
        fontFamily: 'var(--font-sans)',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <ContourTexture />

      {/* Deep Ocean / Sand Theme Switch (in-flow so it never overlaps on 390px) */}
      <div style={{ position: 'relative', zIndex: 10, width: '100%', maxWidth: '940px', display: 'flex', justifyContent: 'flex-end', marginBottom: '12px' }}>
        <Button
          variant="secondary"
          onClick={toggleTheme}
          aria-label="Toggle Deep Ocean and Sand theme"
          style={{ minHeight: '40px', borderRadius: 'var(--radius-pill)', padding: '6px 14px' }}
        >
          {isDark ? <Sun size={16} /> : <Moon size={16} />}
          <span>{isDark ? 'Sand Theme' : 'Deep Ocean'}</span>
        </Button>
      </div>

      {/* Biometric Scanning Overlay */}
      <AnimatePresence>
        {isScanning && (
          <motion.div
            className="ocean-backdrop"
            style={{ flexDirection: 'column', zIndex: 2000 }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div
              className="ocean-surface"
              style={{
                width: '80px',
                height: '80px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '20px',
                padding: 0,
              }}
            >
              <ScanFace size={44} style={{ color: 'var(--text-coral)' }} />
            </div>
            <h2 className="ocean-h2" style={{ color: 'var(--sand-100)', marginBottom: '6px' }}>
              Verifying Security Identity
            </h2>
            <p style={{ color: 'rgba(239, 230, 213, 0.72)', fontSize: '14px', margin: 0 }}>
              Checking cryptographic session...
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Registration Success Overlay */}
      <AnimatePresence>
        {isRegisterSuccess && (
          <motion.div
            className="ocean-backdrop"
            style={{ flexDirection: 'column', zIndex: 2000 }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div
              className="ocean-surface"
              style={{
                width: '72px',
                height: '72px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--seafoam-400)',
                marginBottom: '18px',
                padding: 0,
              }}
            >
              <CheckCircle2 size={38} strokeWidth={2.5} />
            </div>
            <h2 className="ocean-h2" style={{ color: 'var(--sand-100)' }}>
              Account Created Successfully
            </h2>
            <p style={{ color: 'rgba(239, 230, 213, 0.72)', fontSize: '14px' }}>
              Redirecting you to your active society dashboard...
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Two-column Ocean Hero + Solid Sign-In Surface */}
      <div
        className="ocean-hero-grid"
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          maxWidth: '940px',
          alignItems: 'stretch',
        }}
      >
        <section className="ocean-hero-front" aria-label="Platform Overview" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
              <img src={altsanLogo} alt="Altsan Logo" style={{ height: '38px', width: 'auto', borderRadius: '8px' }} />
              <span style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: '22px' }}>Altsan</span>
            </div>
            <p className="ocean-eyebrow">Facility Operations</p>
            <h1 className="ocean-h1" style={{ marginBottom: '20px' }}>
              Calm precision for every site and shift.
            </h1>
          </div>

          <div>
            <StatNumeral
              value="98.4%"
              label="Verified Shift Coverage"
              caption="Multi-Society SLA Governance"
              showSunDisc
            />
            <div style={{ marginTop: '20px' }}>
              <TideLine />
            </div>
          </div>
        </section>

        <section className="ocean-surface" aria-label="Authentication Form" style={{ padding: '32px' }}>
          <h2 className="ocean-h2" style={{ marginBottom: '6px' }}>
            {isLogin ? 'Sign in to your workspace' : 'Create Account'}
          </h2>
          <p style={{ fontSize: '14px', color: 'var(--text-muted)', margin: '0 0 24px 0' }}>
            {isLogin
              ? 'Access is governed by your assigned society role.'
              : 'Register your details to access the facility network.'}
          </p>

          {error && (
            <div
              role="alert"
              style={{
                padding: '12px 14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--status-danger)',
                color: 'var(--status-danger)',
                background: 'var(--bg-raised)',
                fontSize: '13px',
                fontWeight: 500,
                marginBottom: '18px',
                lineHeight: 1.4,
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <FormField label="Username or Identifier *" id="auth-username">
              <input
                id="auth-username"
                type="text"
                required
                value={formData.username}
                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                placeholder="Enter your username"
                className="ocean-input"
                autoComplete="username"
              />
            </FormField>

            {!isLogin && (
              <FormField label="Email Address *" id="auth-email">
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="name@society.com"
                  className="ocean-input"
                  autoComplete="email"
                />
              </FormField>
            )}

            <FormField label="Password *" id="auth-password">
              <input
                id="auth-password"
                type="password"
                required
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="Enter your password"
                className="ocean-input"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
              />
            </FormField>

            <FormField label={isLogin ? 'Target Portal View' : 'Account Role'} id="auth-role">
              <select
                id="auth-role"
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="ocean-select"
              >
                <option value="SUPERVISOR">Supervisor (Today Board)</option>
                <option value="CHAIRMAN">Chairman (Overview)</option>
                <option value="DIRECTOR">Director (Portfolio)</option>
                <option value="MEMBER">Resident Console</option>
                <option value="WORKER">Field Worker</option>
              </select>
            </FormField>

            <Button type="submit" variant="primary" disabled={loading} style={{ width: '100%', marginTop: '8px' }}>
              {loading ? 'Authenticating...' : (isLogin ? 'Sign In' : 'Complete Registration')}
            </Button>
          </form>

          <div style={{ marginTop: '20px', textAlign: 'center', fontSize: '14px', color: 'var(--text-muted)' }}>
            <span>{isLogin ? "Don't have an account?" : 'Already registered?'}</span>
            <button
              type="button"
              onClick={() => { setIsLogin(!isLogin); setError(''); }}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-link)',
                fontWeight: 600,
                cursor: 'pointer',
                marginLeft: '6px',
                textDecoration: 'underline',
              }}
            >
              {isLogin ? 'Register Now' : 'Sign In Instead'}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
};

export default LoginRegistration;
