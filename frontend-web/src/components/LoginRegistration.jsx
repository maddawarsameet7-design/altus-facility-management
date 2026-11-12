import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, ScanFace, Building2, Sun, Moon } from 'lucide-react';
import { authApi, userApi } from '../utils/api';
import { getLoginErrorMessage } from '../utils/errorMessages';
import { useTheme } from '../context/ThemeContext';
import altsanLogo from '../assets/altsan-logo.png';
import '../tokens/tokens.css';
import './bento/Bento.css';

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
    <div 
      style={{
        minHeight: '100dvh',
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        boxSizing: 'border-box',
        background: 'var(--bento-bg-gradient)',
        backgroundAttachment: 'fixed',
        color: 'var(--bento-text-primary)',
        fontFamily: 'var(--bento-font-sans)',
        position: 'relative'
      }}
    >
      {/* Day / Night Mode Switch */}
      <div style={{ position: 'absolute', top: '24px', right: '24px', zIndex: 100 }}>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle Day and Night mode"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 16px',
            borderRadius: 'var(--bento-radius-pill)',
            background: 'var(--bento-surface-solid)',
            border: '1.5px solid var(--bento-border-control)',
            color: 'var(--bento-text-primary)',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
            boxShadow: 'var(--bento-shadow-sm)',
            minHeight: '40px'
          }}
        >
          {isDark ? <Sun size={16} /> : <Moon size={16} />}
          <span>{isDark ? 'Day Mode (Cream)' : 'Night Mode (Dark)'}</span>
        </button>
      </div>
      {/* Biometric Scanning Overlay */}
      <AnimatePresence>
        {isScanning && (
          <motion.div 
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(33, 37, 41, 0.85)',
              backdropFilter: 'blur(12px)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 2000
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div 
              style={{
                width: '80px',
                height: '80px',
                borderRadius: '20px',
                background: 'var(--bento-surface-solid)',
                border: '1.5px solid var(--bento-border-control)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '20px'
              }}
            >
              <ScanFace size={48} style={{ color: 'var(--bento-cream)' }} />
            </div>
            <h2 style={{ fontFamily: 'var(--bento-font-display)', fontSize: '22px', fontWeight: 800, margin: '0 0 6px 0', color: 'var(--bento-cream)' }}>
              Verifying Security Identity
            </h2>
            <p style={{ color: 'var(--bento-text-muted)', fontSize: '14px', margin: 0 }}>
              Checking cryptographic session...
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Registration Success Overlay */}
      <AnimatePresence>
        {isRegisterSuccess && (
          <motion.div 
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(33, 37, 41, 0.9)',
              backdropFilter: 'blur(12px)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 2000
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div 
              style={{
                width: '72px',
                height: '72px',
                borderRadius: '50%',
                background: 'var(--bento-surface-solid)',
                border: '2px solid var(--bento-cream)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--bento-cream)',
                marginBottom: '18px'
              }}
            >
              <CheckCircle2 size={40} strokeWidth={2.5} />
            </div>
            <h2 style={{ fontFamily: 'var(--bento-font-display)', fontSize: '24px', fontWeight: 800, color: 'var(--bento-cream)' }}>
              Account Created Successfully
            </h2>
            <p style={{ color: 'var(--bento-text-muted)', fontSize: '14px' }}>
              Redirecting you to your active society dashboard...
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Centered Bento Glass Card */}
      <div 
        style={{
          width: '100%',
          maxWidth: '440px',
          background: 'var(--bento-surface-stat)',
          border: '1px solid var(--bento-border-glass)',
          borderRadius: '24px',
          padding: '36px 32px',
          boxShadow: 'var(--bento-shadow-lg)',
          boxSizing: 'border-box',
          position: 'relative'
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <div 
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '16px',
              background: 'var(--bento-surface-solid)',
              border: '1.5px solid var(--bento-border-control)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px'
            }}
          >
            <img src={altsanLogo} alt="Altsan Logo" style={{ height: '42px', width: 'auto', objectFit: 'contain' }} />
          </div>
          <h1 style={{ fontFamily: 'var(--bento-font-display)', fontSize: '26px', fontWeight: 800, margin: '0 0 6px 0', letterSpacing: '-0.5px' }}>
            {isLogin ? 'Welcome Back' : 'Create Account'}
          </h1>
          <p style={{ fontSize: '14px', color: 'var(--bento-text-muted)', margin: 0 }}>
            {isLogin 
              ? 'Enter your credentials to manage your society operations.' 
              : 'Register your details to access the facility network.'}
          </p>
        </div>

        {error && (
          <div 
            role="alert" 
            style={{
              padding: '12px 14px',
              borderRadius: 'var(--bento-radius-control)',
              background: 'var(--bento-destructive-bg)',
              border: '1.5px solid var(--bento-destructive-border)',
              color: 'var(--bento-destructive-text)',
              fontSize: '13px',
              fontWeight: 600,
              marginBottom: '18px',
              lineHeight: 1.4
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column' }}>
          
          <div className="bento-form-group">
            <label htmlFor="auth-username" className="bento-label">
              <span>Username or Identifier <span aria-hidden="true">*</span></span>
            </label>
            <input
              id="auth-username"
              type="text"
              required
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              placeholder="e.g. 9876543210 or your_username"
              className="bento-input"
              autoComplete="username"
            />
          </div>

          {!isLogin && (
            <div className="bento-form-group">
              <label htmlFor="auth-email" className="bento-label">
                <span>Email Address <span aria-hidden="true">*</span></span>
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="name@society.com"
                className="bento-input"
                autoComplete="email"
              />
            </div>
          )}

          <div className="bento-form-group">
            <label htmlFor="auth-password" className="bento-label">
              <span>Password <span aria-hidden="true">*</span></span>
            </label>
            <input
              id="auth-password"
              type="password"
              required
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder="••••••••••••"
              className="bento-input"
              autoComplete={isLogin ? 'current-password' : 'new-password'}
            />
          </div>

          <div className="bento-form-group">
            <label htmlFor="auth-role" className="bento-label">
              <span>{isLogin ? 'Target Portal View' : 'Account Role'}</span>
            </label>
            <select
              id="auth-role"
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value })}
              className="bento-input"
            >
              <option value="SUPERVISOR">Facility Supervisor (Today Board)</option>
              <option value="CHAIRMAN">Society Chairman (Overview)</option>
              <option value="DIRECTOR">Operations Director (Command Center)</option>
              <option value="MEMBER">Resident / Member Console</option>
              <option value="WORKER">Field Operations Terminal</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="bento-btn bento-btn-primary"
            style={{ width: '100%', marginTop: '8px' }}
          >
            {loading ? 'Authenticating...' : (isLogin ? 'Sign In' : 'Complete Registration')}
          </button>
        </form>

        <div style={{ marginTop: '24px', textAlign: 'center', fontSize: '14px', color: 'var(--bento-text-muted)' }}>
          <span>{isLogin ? "Don't have an account?" : "Already registered?"}</span>
          <button
            type="button"
            onClick={() => { setIsLogin(!isLogin); setError(''); }}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--bento-text-primary)',
              fontWeight: 700,
              marginLeft: '8px',
              cursor: 'pointer',
              fontSize: '14px',
              textDecoration: 'underline'
            }}
          >
            {isLogin ? 'Register Now' : 'Sign In Instead'}
          </button>
        </div>

      </div>
    </div>
  );
};

export default LoginRegistration;
