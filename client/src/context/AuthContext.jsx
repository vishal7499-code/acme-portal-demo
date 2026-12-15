import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { getToken, setToken, clearToken } from '../api';

const AuthContext = createContext(null);

// account = { kind: 'staff', role, name, ... } or { kind: 'student', studentId, name, ... }
export function AuthProvider({ children }) {
  const [account, setAccount] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getToken()) {
      setLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => setAccount(res.data.account))
      .catch(() => clearToken())
      .finally(() => setLoading(false));
  }, []);

  const save = ({ token, account }) => {
    setToken(token, account.kind);
    localStorage.removeItem('acme_guest_count');
    setAccount(account);
    return account;
  };

  const loginStudent = async (studentId, pin) => save((await api.post('/auth/student/login', { studentId, pin })).data);
  const loginStaff = async (mobile, password) => save((await api.post('/auth/staff/login', { mobile, password })).data);
  const logout = useCallback(() => {
    clearToken();
    setAccount(null);
  }, []);

  return (
    <AuthContext.Provider value={{ account, loading, loginStudent, loginStaff, logout }}>{children}</AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
export const isApprover = (account) => account?.kind === 'staff' && ['owner', 'admin'].includes(account.role);
