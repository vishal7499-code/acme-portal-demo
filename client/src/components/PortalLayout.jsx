import { useEffect } from 'react';
import { NavLink, Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Logo from './Logo.jsx';
import { ROLE_LABEL } from '../utils/format.js';

const IDLE_MINUTES = 20;

export default function PortalLayout({ links }) {
  const { account, logout } = useAuth();
  const navigate = useNavigate();
  const visible = links.filter((l) => !l.roles || l.roles.includes(account.role));
  const subtitle = account.kind === 'student' ? account.studentId : ROLE_LABEL[account.role];

  // Phone bottom menu: keep the current page's button in view
  const { pathname } = useLocation();
  useEffect(() => {
    if (window.innerWidth > 900) return;
    document.querySelector('aside nav a.active')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [pathname]);

  const signOut = () => {
    logout();
    navigate('/login');
  };

  // Students on shared lab computers: log out after 20 minutes without activity
  useEffect(() => {
    if (account.kind !== 'student') return;
    let timer;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        logout();
        navigate('/login', { state: { reason: 'idle' } });
      }, IDLE_MINUTES * 60_000);
    };
    const events = ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'];
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [account.kind, logout, navigate]);

  return (
    <div className="app">
      <aside>
        <Link to="/" className="brand">
          <Logo size={38} />
          <div>
            ACME Portal<small>{account.kind === 'student' ? 'Student' : 'Staff'} area</small>
          </div>
        </Link>

        <nav aria-label="Portal">
          {visible.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end}>
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="ubox">
          <div className="av">{account.name[0].toUpperCase()}</div>
          <div>
            <b>{account.name}</b>
            <span>{subtitle}</span>
          </div>
          <button onClick={signOut}>Logout</button>
        </div>
      </aside>

      <main>
        <div className="mhead">
          <Logo size={30} />
          <div>
            {account.name}
            <small>{subtitle}</small>
          </div>
          <button className="ghost small" onClick={signOut}>Logout</button>
        </div>
        <Outlet />
      </main>
    </div>
  );
}
