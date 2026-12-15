import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// kind: 'student' or 'staff' (leave out to allow both); roles: optional list of staff roles allowed
export default function RequireAuth({ kind, roles, children }) {
  const { account, loading } = useAuth();
  const location = useLocation();

  if (loading) return <p className="note pad">Loading…</p>;
  if (!account || (kind && account.kind !== kind)) return <Navigate to="/login" replace state={{ from: location.pathname, kind }} />;
  if (roles && !roles.includes(account.role)) return <Navigate to="/staff" replace />;
  return children;
}
