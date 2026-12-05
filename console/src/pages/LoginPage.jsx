import React, { useState } from 'react';
import { ShieldCheck, KeyRound, AlertTriangle } from 'lucide-react';
import QRCode from 'qrcode';
import api from '../api/client';

export default function LoginPage({ onAuthenticated }) {
  const [step, setStep] = useState('credentials'); // credentials | invite | enroll | verify | recovery_ack
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [enrollmentToken, setEnrollmentToken] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [enrollData, setEnrollData] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [code, setCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [pendingAuth, setPendingAuth] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleCredentials(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/staff/auth/login/', { username, password });
      setChallengeToken(data.challenge_token);
      setStep('verify');
    } catch (err) {
      setError(err.response?.data?.detail || 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleStartInviteEnroll(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const enrollRes = await api.post('/staff/auth/mfa/enroll/', {
        enrollment_token: enrollmentToken.trim(),
        email: inviteEmail.trim(),
      });
      setEnrollData(enrollRes.data);
      if (enrollRes.data.otpauth_uri) {
        const qr = await QRCode.toDataURL(enrollRes.data.otpauth_uri, { width: 180, margin: 1 });
        setQrDataUrl(qr);
      }
      setStep('enroll');
    } catch (err) {
      setError(err.response?.data?.detail || 'Invalid or expired enrollment token.');
    } finally {
      setLoading(false);
    }
  }

  async function handleEnrollConfirm(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/staff/auth/mfa/enroll/', {
        enrollment_token: enrollmentToken.trim(),
        email: inviteEmail.trim(),
        code: code.trim(),
      });
      setRecoveryCodes(data.recovery_codes || []);
      setPendingAuth(data);
      setStep('recovery_ack');
    } catch (err) {
      setError(err.response?.data?.detail || 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/staff/auth/mfa/verify/', {
        challenge_token: challengeToken,
        code: code.trim(),
      });
      onAuthenticated(data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Invalid authentication code.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-wrap">
      <div className="card auth-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <ShieldCheck size={22} />
          <div>
            <div style={{ fontWeight: 600, fontSize: 'var(--text-h2)' }}>Altsan Console</div>
            <div style={{ fontSize: 'var(--text-caption)', color: 'var(--text-muted)' }}>
              Internal Staff Portal (MFA Required)
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="badge badge-danger"
            style={{ width: '100%', padding: '8px 10px', borderRadius: 6, marginBottom: 12 }}
          >
            <AlertTriangle size={14} />
            <span>{error}</span>
          </div>
        )}

        {step === 'credentials' && (
          <form onSubmit={handleCredentials} style={{ display: 'grid', gap: 12 }}>
            <label>
              <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Staff Username or Email</div>
              <input
                className="input"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </label>
            <label>
              <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Password</div>
              <input
                className="input"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? 'Verifying...' : 'Continue to MFA'}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setError('');
                setStep('invite');
              }}
            >
              First-time setup? Enroll with Invitation Token
            </button>
          </form>
        )}

        {step === 'invite' && (
          <form onSubmit={handleStartInviteEnroll} style={{ display: 'grid', gap: 12 }}>
            <label>
              <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Work Email (@altsan.com)</div>
              <input
                className="input"
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                required
              />
            </label>
            <label>
              <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>One-Time Enrollment Token</div>
              <input
                className="input"
                type="text"
                value={enrollmentToken}
                onChange={(e) => setEnrollmentToken(e.target.value)}
                required
              />
            </label>
            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? 'Validating...' : 'Start MFA Enrollment'}
            </button>
            <button type="button" className="btn" onClick={() => { setError(''); setStep('credentials'); }}>
              Back to Sign In
            </button>
          </form>
        )}

        {step === 'enroll' && enrollData && (
          <form onSubmit={handleEnrollConfirm} style={{ display: 'grid', gap: 12 }}>
            <div style={{ fontSize: 'var(--text-table)' }}>
              Scan this QR code in Google Authenticator (or enter the setup key below):
            </div>
            {qrDataUrl && (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 8, background: '#FFFFFF', borderRadius: 8, border: '1px solid var(--border-hairline)' }}>
                <img src={qrDataUrl} alt="TOTP Authenticator QR Code" width={180} height={180} />
              </div>
            )}
            <div
              style={{
                padding: 10,
                background: 'var(--bg-raised)',
                borderRadius: 6,
                fontFamily: 'monospace',
                fontSize: 13,
                wordBreak: 'break-all',
              }}
            >
              <div><strong>Secret:</strong> {enrollData.secret}</div>
            </div>
            <label>
              <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>Enter 6-digit TOTP code</div>
              <input
                className="input"
                type="text"
                inputMode="numeric"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </label>
            <button className="btn btn-primary" type="submit" disabled={loading}>
              <KeyRound size={15} />
              <span>{loading ? 'Confirming...' : 'Complete MFA Enrollment'}</span>
            </button>
          </form>
        )}

        {step === 'recovery_ack' && (
          <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ fontSize: 'var(--text-table)', fontWeight: 500 }}>
              Save these one-time recovery codes in your password manager. They will not be shown again:
            </div>
            <div
              style={{
                padding: 10,
                background: 'var(--bg-raised)',
                borderRadius: 6,
                fontFamily: 'monospace',
                fontSize: 13,
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 6,
              }}
            >
              {recoveryCodes.map((rc) => (
                <div key={rc}>{rc}</div>
              ))}
            </div>
            <button className="btn btn-primary" type="button" onClick={() => onAuthenticated(pendingAuth)}>
              I have saved these codes — Enter Console
            </button>
          </div>
        )}

        {step === 'verify' && (
          <form onSubmit={handleVerify} style={{ display: 'grid', gap: 12 }}>
            <label>
              <div style={{ fontSize: 'var(--text-caption)', marginBottom: 4 }}>
                Authenticator TOTP or Recovery Code
              </div>
              <input
                className="input"
                type="text"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </label>
            <button className="btn btn-primary" type="submit" disabled={loading}>
              <KeyRound size={15} />
              <span>{loading ? 'Signing in...' : 'Verify & Sign In'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
