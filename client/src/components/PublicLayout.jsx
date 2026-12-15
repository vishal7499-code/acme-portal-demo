import { Link, NavLink, Outlet } from 'react-router-dom';
import Logo from './Logo.jsx';
import AskAcme from './AskAcme.jsx';
import { SITE } from '../config/site.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function PublicLayout() {
  const { account } = useAuth();
  const portal = account ? (account.kind === 'student' ? '/student' : '/staff') : '/login';

  return (
    <div className="site">
      <header className="site-head">
        <div className="wrap head-row">
          <Link to="/" className="site-brand">
            <Logo size={36} />
            <span>
              ACME<small>Computer Institute</small>
            </span>
          </Link>
          <nav className="site-nav" aria-label="Main">
            <NavLink to="/" end>Home</NavLink>
            <NavLink to="/courses">Courses</NavLink>
            <NavLink to="/typing-test">Typing test</NavLink>
            <NavLink to="/contact">Contact</NavLink>
          </nav>
          <Link to={portal} className="btn small">
            {account ? 'My portal' : 'Login'}
          </Link>
        </div>
      </header>

      <main className="site-main">
        <Outlet />
      </main>

      <footer className="site-foot">
        <div className="wrap foot-grid">
          <div>
            <b>{SITE.name}</b>
            <p>{SITE.address || SITE.city}</p>
            <p>{SITE.hours}</p>
          </div>
          <div>
            <b>Contact</b>
            {SITE.phone && <p>Phone: <a href={`tel:+91${SITE.phone}`}>{SITE.phone}</a></p>}
            {SITE.email && <p>Email: {SITE.email}</p>}
            <p><Link to="/contact">Send an enquiry</Link></p>
          </div>
          <div>
            <b>Students & staff</b>
            <p><Link to="/login">Login to the portal</Link></p>
            <p><Link to="/typing-test">Free typing test</Link></p>
          </div>
        </div>
        <p className="wrap copy">© {new Date().getFullYear()} {SITE.name}, {SITE.city}</p>
      </footer>

      <AskAcme />
    </div>
  );
}
