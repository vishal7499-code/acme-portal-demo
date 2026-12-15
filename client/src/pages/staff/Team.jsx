import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { useAuth } from '../../context/AuthContext.jsx';
import { ROLE_LABEL } from '../../utils/format.js';

const EMPTY = { name: '', mobile: '', password: '', role: 'faculty' };

export default function Team() {
  const { account } = useAuth();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [showAdd, setShowAdd] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => api.get('/team').then((r) => setUsers(r.data.users)).catch((err) => setError(errMsg(err)));
  useEffect(() => {
    load();
  }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: k === 'mobile' ? e.target.value.replace(/\D/g, '') : e.target.value });

  const add = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) return setError('Password must be at least 6 characters.');
    try {
      await api.post('/team', form);
      setMsg(`Account created for ${form.name}. They log in with mobile ${form.mobile} and the password you set.`);
      setForm(EMPTY);
      setShowAdd(false);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const patch = async (u, body, done) => {
    setError('');
    try {
      await api.patch(`/team/${u._id}`, body);
      if (done) setMsg(done);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const resetPassword = (u) => {
    const p = window.prompt(`New password for ${u.name} (at least 6 characters):`);
    if (p && p.length >= 6) patch(u, { password: p }, `Password changed for ${u.name}.`);
    else if (p) setError('Password must be at least 6 characters.');
  };

  return (
    <section>
      <div className="row between">
        <h1>Team</h1>
        {!showAdd && <button onClick={() => setShowAdd(true)}>+ Add staff</button>}
      </div>
      <p className="lede">Staff log in with their mobile number and password. Faculty entries need approval; owner and admin approve.</p>
      {msg && <p className="okmsg">{msg}</p>}
      {error && <p className="err">{error}</p>}

      {showAdd && (
        <form className="card form mb" onSubmit={add} noValidate>
          <h2>New staff account</h2>
          <div className="form-grid">
            <label className="fld">Name *<input value={form.name} onChange={set('name')} /></label>
            <label className="fld">Mobile *<input inputMode="numeric" maxLength={10} value={form.mobile} onChange={set('mobile')} /></label>
            <label className="fld">Password *<input value={form.password} onChange={set('password')} placeholder="At least 6 characters" /></label>
            <label className="fld">
              Role
              <select value={form.role} onChange={set('role')}>
                <option value="faculty">Faculty</option>
                {account.role === 'owner' && <option value="admin">Admin (can approve)</option>}
              </select>
            </label>
          </div>
          <div className="row">
            <button>Create account</button>
            <button type="button" className="ghost" onClick={() => setShowAdd(false)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="card table-card">
        <table className="stack">
          <thead><tr><th>Name</th><th>Mobile</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {users.map((u) => {
              const self = u._id === account.id;
              const canChange = u.role === 'faculty' || account.role === 'owner' || self;
              return (
                <tr key={u._id} className={u.active ? '' : 'muted'}>
                  <td data-l="Name"><b>{u.name}</b>{self && <small>You</small>}</td>
                  <td data-l="Mobile">{u.mobile}</td>
                  <td data-l="Role">{ROLE_LABEL[u.role]}</td>
                  <td data-l="Status"><span className={`badge ${u.active ? 'approved' : 'rejected'}`}>{u.active ? 'active' : 'inactive'}</span></td>
                  <td data-l="Actions" className="actions">
                    {canChange && <button className="ghost small" onClick={() => resetPassword(u)}>New password</button>}
                    {canChange && !self && u.role !== 'owner' && (
                      <button className="ghost small" onClick={() => patch(u, { active: !u.active })}>{u.active ? 'Deactivate' : 'Activate'}</button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
