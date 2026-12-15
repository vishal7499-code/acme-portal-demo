import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { errMsg } from '../api';
import Logo from '../components/Logo.jsx';

export default function Login() {
  const { account, loginStudent, loginStaff } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [tab, setTab] = useState(state?.kind === 'staff' ? 'staff' : 'student');
  const [id, setId] = useState('');
  const [secret, setSecret] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const home = (acc) => (acc.kind === 'student' ? '/student' : '/staff');

  const switchTab = (t) => {
    setTab(t);
    setId('');
    setSecret('');
    setError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (tab === 'student' && !/^\d{4}$/.test(secret)) return setError('PIN must be 4 digits.');
    if (tab === 'staff' && !/^[6-9]\d{9}$/.test(id)) return setError('Enter a valid 10-digit mobile number.');
    setBusy(true);
    try {
      const acc = tab === 'student' ? await loginStudent(id, secret) : await loginStaff(id, secret);
      const from = state?.from && state.from.startsWith(home(acc)) ? state.from : home(acc);
      navigate(from, { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="authpage">
      <form className="card authbox" onSubmit={submit} noValidate>
        <Link to="/" className="auth-brand"><Logo size={44} /><span>ACME Computer Institute</span></Link>
        <h2>Login</h2>
        {state?.reason === 'guest-limit' && <p className="note">Your free tests are done. ACME students can log in to keep practising.</p>}
        {state?.reason === 'idle' && <p className="note">You were logged out after 20 minutes without activity. Please log in again.</p>}
        {account && (
          <p className="note">
            You are already logged in as {account.name}. <Link to={home(account)}>Go to your portal</Link>
          </p>
        )}

        <div className="seg">
          <button type="button" className={tab === 'student' ? 'on' : ''} onClick={() => switchTab('student')}>Student</button>
          <button type="button" className={tab === 'staff' ? 'on' : ''} onClick={() => switchTab('staff')}>Staff</button>
        </div>

        {tab === 'student' ? (
          <>
            <label className="fld">
              Student ID
              <input value={id} onChange={(e) => setId(e.target.value.toUpperCase())} placeholder="e.g. ACME2026-0012" autoComplete="username" />
            </label>
            <label className="fld">
              PIN
              <input type="password" inputMode="numeric" maxLength={4} value={secret} onChange={(e) => setSecret(e.target.value.replace(/\D/g, ''))} placeholder="4 digits" autoComplete="current-password" />
            </label>
            <p className="note">Your Student ID and PIN are given by the institute after admission. Forgot your PIN? Ask the office.</p>
          </>
        ) : (
          <>
            <label className="fld">
              Mobile number
              <input inputMode="numeric" maxLength={10} value={id} onChange={(e) => setId(e.target.value.replace(/\D/g, ''))} autoComplete="username" />
            </label>
            <label className="fld">
              Password
              <input type="password" value={secret} onChange={(e) => setSecret(e.target.value)} autoComplete="current-password" />
            </label>
          </>
        )}

        <p className="err" role="alert">{error}</p>
        <button className="full" disabled={busy}>{busy ? 'Logging in…' : 'Login'}</button>
        <p className="note center"><Link to="/">← Back to website</Link></p>
      </form>
    </div>
  );
}
