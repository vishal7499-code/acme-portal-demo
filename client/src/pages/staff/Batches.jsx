import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { useAuth, isApprover } from '../../context/AuthContext.jsx';

const EMPTY = { name: '', timing: '', lab: '', faculty: [] };

export default function Batches() {
  const { account } = useAuth();
  const approver = isApprover(account);
  const [batches, setBatches] = useState([]);
  const [team, setTeam] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null); // batch id or 'new'
  const [error, setError] = useState('');

  const load = () => api.get('/batches').then((r) => setBatches(r.data.batches)).catch((err) => setError(errMsg(err)));

  useEffect(() => {
    load();
    if (approver) api.get('/team').then((r) => setTeam(r.data.users.filter((u) => u.active))).catch(() => {});
  }, [approver]);

  const startEdit = (b) => {
    setEditing(b ? b._id : 'new');
    setForm(b ? { name: b.name, timing: b.timing || '', lab: b.lab || '', faculty: b.faculty.map((f) => f._id) } : EMPTY);
    setError('');
  };

  const toggleFaculty = (id) =>
    setForm((f) => ({ ...f, faculty: f.faculty.includes(id) ? f.faculty.filter((x) => x !== id) : [...f.faculty, id] }));

  const save = async (e) => {
    e.preventDefault();
    try {
      if (editing === 'new') await api.post('/batches', form);
      else await api.patch(`/batches/${editing}`, form);
      setEditing(null);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <section>
      <div className="row between">
        <h1>Batches</h1>
        {approver && !editing && <button onClick={() => startEdit(null)}>+ New batch</button>}
      </div>
      <p className="lede">
        A batch is a class at a time slot. It can have students of different courses. Faculty see only the batches they are assigned to.
      </p>
      {error && <p className="err">{error}</p>}

      {editing && (
        <form className="card form mb" onSubmit={save} noValidate>
          <h2>{editing === 'new' ? 'New batch' : 'Edit batch'}</h2>
          <div className="form-grid">
            <label className="fld">Batch name *<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Morning 9 AM – Basic/CPCT" /></label>
            <label className="fld">Timing<input value={form.timing} onChange={(e) => setForm({ ...form, timing: e.target.value })} placeholder="9:00 – 10:00 AM" /></label>
            <label className="fld">Lab<input value={form.lab} onChange={(e) => setForm({ ...form, lab: e.target.value })} placeholder="Lab 1" /></label>
          </div>
          <fieldset className="checks">
            <legend>Teachers for this batch</legend>
            {team.map((u) => (
              <label key={u._id}>
                <input type="checkbox" checked={form.faculty.includes(u._id)} onChange={() => toggleFaculty(u._id)} /> {u.name}
              </label>
            ))}
          </fieldset>
          <div className="row">
            <button>Save batch</button>
            <button type="button" className="ghost" onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="grid">
        {batches.map((b) => (
          <article className={`card batch ${b.active ? '' : 'muted'}`} key={b._id}>
            <h3>{b.name}</h3>
            <p className="note">{[b.timing, b.lab].filter(Boolean).join(' · ') || 'No timing set'}</p>
            <p><b>{b.students}</b> active students</p>
            <p className="note">Teachers: {b.faculty.map((f) => f.name).join(', ') || 'none yet'}</p>
            {approver && <button className="ghost small" onClick={() => startEdit(b)}>Edit</button>}
          </article>
        ))}
      </div>
      {!batches.length && <div className="card"><p>{approver ? 'No batches yet. Create the first one.' : 'You are not assigned to any batch yet.'}</p></div>}
    </section>
  );
}
