import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { useAuth, isApprover } from '../../context/AuthContext.jsx';
import useBatches from '../../components/useBatches.js';
import { todayIST } from '../../utils/money.js';
import { addDays, mondayOf, dayLabel } from '../../utils/dates.js';

const STATUS_LABEL = { planned: 'Planned', done: 'Done', skipped: 'Skipped' };

export default function Planner() {
  const { account } = useAuth();
  const approver = isApprover(account);
  const batches = useBatches();
  const [week, setWeek] = useState(mondayOf(todayIST()));
  const [faculty, setFaculty] = useState(approver ? '' : account.id);
  const [team, setTeam] = useState([]);
  const [plans, setPlans] = useState([]);
  const [form, setForm] = useState({ date: todayIST(), batch: '', topic: '', notes: '' });
  const [error, setError] = useState('');

  const days = Array.from({ length: 6 }, (_, i) => addDays(week, i)); // Monday – Saturday

  const load = () =>
    api
      .get('/planner', { params: { from: week, to: addDays(week, 5), faculty: approver && faculty ? faculty : undefined } })
      .then((r) => setPlans(r.data.plans))
      .catch((err) => setError(errMsg(err)));

  useEffect(() => {
    load();
  }, [week, faculty]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (approver) api.get('/team').then((r) => setTeam(r.data.users.filter((u) => u.active))).catch(() => {});
  }, [approver]);

  const add = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/planner', form);
      setForm({ ...form, topic: '', notes: '' });
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const update = async (p, body) => {
    try {
      await api.patch(`/planner/${p._id}`, body);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.topic}"?`)) return;
    try {
      await api.delete(`/planner/${p._id}`);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const mine = (p) => p.faculty?._id === account.id;

  return (
    <section>
      <h1>Lecture planner</h1>
      <p className="lede">Plan topics for each class, then mark them Done or Skipped. Students see the topics marked Done in their class diary.</p>
      {error && <p className="err">{error}</p>}

      <form className="card form mb" onSubmit={add} noValidate>
        <div className="form-grid">
          <label className="fld">Date<input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
          <label className="fld">Batch
            <select value={form.batch} onChange={(e) => setForm({ ...form, batch: e.target.value })}>
              <option value="">Choose batch</option>
              {(batches || []).map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
          </label>
          <label className="fld">Topic *<input value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} placeholder="e.g. MS Word – Page layout" /></label>
          <label className="fld">Notes<input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Practice / homework" /></label>
        </div>
        <button>Add topic</button>
      </form>

      <div className="toolbar">
        <div className="row">
          <button type="button" className="ghost small" onClick={() => setWeek(addDays(week, -7))}>← Previous week</button>
          <b>{dayLabel(days[0])} – {dayLabel(days[5])}</b>
          <button type="button" className="ghost small" onClick={() => setWeek(addDays(week, 7))}>Next week →</button>
          <button type="button" className="ghost small" onClick={() => setWeek(mondayOf(todayIST()))}>This week</button>
        </div>
        {approver && (
          <label className="fld inline-fld">Teacher
            <select value={faculty} onChange={(e) => setFaculty(e.target.value)}>
              <option value="">All teachers</option>
              {team.map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}
            </select>
          </label>
        )}
      </div>

      <div className="week">
        {days.map((d) => {
          const list = plans.filter((p) => p.date === d);
          return (
            <div className={`card day ${d === todayIST() ? 'today' : ''}`} key={d}>
              <h3>{dayLabel(d)}{d === todayIST() ? ' · Today' : ''}</h3>
              {!list.length && <p className="note">No topics.</p>}
              {list.map((p) => (
                <div className={`plan ${p.status}`} key={p._id}>
                  <b>{p.topic}</b>
                  <small>{p.batch?.name}{approver ? ` · ${p.faculty?.name}` : ''}</small>
                  {p.notes && <small>{p.notes}</small>}
                  <div className="row">
                    <span className={`badge ${p.status === 'done' ? 'approved' : p.status === 'skipped' ? 'rejected' : 'pending'}`}>{STATUS_LABEL[p.status]}</span>
                    {(mine(p) || approver) && (
                      <>
                        {p.status !== 'done' && <button className="ghost small" onClick={() => update(p, { status: 'done' })}>Done</button>}
                        {p.status !== 'skipped' && <button className="ghost small" onClick={() => update(p, { status: 'skipped' })}>Skip</button>}
                        {p.status !== 'planned' && <button className="ghost small" onClick={() => update(p, { status: 'planned' })}>Undo</button>}
                        <button className="ghost small" onClick={() => remove(p)} aria-label="Delete topic">Delete</button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}
