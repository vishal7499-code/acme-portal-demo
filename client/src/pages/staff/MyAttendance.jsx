import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { fmtShort, fmtTime, STAFF_STATUS_LABEL } from '../../utils/format.js';
import { todayIST } from '../../utils/money.js';
import { dayLabel, monthLabel } from '../../utils/dates.js';

const BADGE = { P: 'approved', H: 'pending', A: 'rejected', L: 'pending', pending: 'pending', approved: 'approved', rejected: 'rejected', cancelled: 'rejected' };
const TYPE = { casual: 'Casual', sick: 'Sick', other: 'Other' };

export default function MyAttendance() {
  const [month, setMonth] = useState(todayIST().slice(0, 7));
  const [att, setAtt] = useState(null);
  const [leaves, setLeaves] = useState([]);
  const [form, setForm] = useState({ from: todayIST(), to: todayIST(), type: 'casual', reason: '' });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadAtt = () => api.get('/staff-attendance/me', { params: { month } }).then((r) => setAtt(r.data)).catch((err) => setError(errMsg(err)));
  const loadLeaves = () => api.get('/leaves').then((r) => setLeaves(r.data.leaves)).catch((err) => setError(errMsg(err)));

  useEffect(() => {
    loadAtt();
  }, [month]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    loadLeaves();
  }, []);

  const apply = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      const { data } = await api.post('/leaves', form);
      setMsg(`Leave request sent for ${data.leave.days} working day${data.leave.days > 1 ? 's' : ''}. Owner/admin will approve it.`);
      setForm({ ...form, reason: '' });
      loadLeaves();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const cancel = async (l) => {
    if (!window.confirm('Cancel this leave request?')) return;
    try {
      await api.post(`/leaves/${l._id}/cancel`);
      loadLeaves();
      loadAtt();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const count = (s) => (att?.records || []).filter((r) => r.status === s).length;

  return (
    <section>
      <h1>My attendance & leave</h1>
      <p className="lede">Check in on the dashboard when you arrive. Apply for leave here; approved leave is marked automatically.</p>
      {msg && <p className="okmsg">{msg}</p>}
      {error && <p className="err">{error}</p>}

      <div className="row mb">
        <label className="fld inline-fld">Month<input type="month" max={todayIST().slice(0, 7)} value={month} onChange={(e) => setMonth(e.target.value)} /></label>
      </div>
      {att && (
        <>
          <div className="pstats">
            <div className="tile"><b>{count('P')}</b><span>present</span></div>
            <div className="tile"><b>{count('H')}</b><span>half days</span></div>
            <div className="tile"><b>{count('L')}</b><span>leave</span></div>
            <div className="tile"><b>{count('A')}</b><span>absent</span></div>
          </div>
          <div className="card table-card mb">
            <table className="stack">
              <thead><tr><th>Date</th><th>Status</th><th>In</th><th>Out</th><th>Note</th></tr></thead>
              <tbody>
                {att.records.map((r) => (
                  <tr key={r._id}>
                    <td data-l="Date">{dayLabel(r.date)}</td>
                    <td data-l="Status"><span className={`badge ${BADGE[r.status]}`}>{STAFF_STATUS_LABEL[r.status]}</span></td>
                    <td data-l="In">{fmtTime(r.inTime) || '—'}</td>
                    <td data-l="Out">{fmtTime(r.outTime) || '—'}</td>
                    <td data-l="Note">{r.note || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!att.records.length && <p className="note pad">No attendance in {monthLabel(att.month)} yet.</p>}
          </div>
        </>
      )}

      <form className="card form mb" onSubmit={apply} noValidate>
        <h2>Apply for leave</h2>
        <div className="form-grid">
          <label className="fld">From<input type="date" value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value, to: e.target.value > form.to ? e.target.value : form.to })} /></label>
          <label className="fld">To<input type="date" min={form.from} value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} /></label>
          <label className="fld">Type
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="casual">Casual</option>
              <option value="sick">Sick</option>
              <option value="other">Other</option>
            </select>
          </label>
        </div>
        <label className="fld">Reason *<input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="e.g. Family function" /></label>
        <button>Send leave request</button>
      </form>

      <h2>My leave requests</h2>
      <div className="card table-card">
        <table className="stack">
          <thead><tr><th>Dates</th><th>Days</th><th>Type</th><th>Reason</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {leaves.map((l) => (
              <tr key={l._id}>
                <td data-l="Dates">{fmtShort(l.from)}{l.to !== l.from ? ` – ${fmtShort(l.to)}` : ''}</td>
                <td data-l="Days">{l.days}</td>
                <td data-l="Type">{TYPE[l.type]}</td>
                <td data-l="Reason">{l.reason}{l.decisionNote && <small>Note: {l.decisionNote}</small>}</td>
                <td data-l="Status"><span className={`badge ${BADGE[l.status]}`}>{l.status}</span>{l.decidedBy && <small>by {l.decidedBy.name}</small>}</td>
                <td data-l="">{l.status === 'pending' && <button className="ghost small" onClick={() => cancel(l)}>Cancel</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!leaves.length && <p className="note pad">No leave requests yet.</p>}
      </div>
    </section>
  );
}
