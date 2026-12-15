import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { rupees, fmtShort } from '../../utils/format.js';
import { MODES, MODE_LABEL, todayIST } from '../../utils/money.js';
import { monthLabel } from '../../utils/dates.js';

const STATE = {
  paid: ['approved', 'Paid'],
  overdue: ['rejected', 'Overdue'],
  'due-soon': ['pending', 'Due soon'],
  upcoming: ['', 'Upcoming'],
};
const EMPTY = { name: '', category: '', amount: '', dueDay: '', note: '' };

export default function Bills() {
  const [month, setMonth] = useState(todayIST().slice(0, 7));
  const [data, setData] = useState(null);
  const [cats, setCats] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [paying, setPaying] = useState(null); // { bill, amount, mode, date }
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = () => api.get('/bills', { params: { month } }).then((r) => setData(r.data)).catch((err) => setError(errMsg(err)));
  useEffect(() => {
    load();
  }, [month]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    api.get('/accounts/categories').then((r) => setCats(r.data.expense)).catch(() => {});
  }, []);

  const startEdit = (b) => {
    setEditing(b ? b._id : 'new');
    setForm(b ? { name: b.name, category: b.category, amount: String(b.amount || ''), dueDay: String(b.dueDay), note: b.note || '' } : EMPTY);
  };

  const saveBill = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editing === 'new') await api.post('/bills', form);
      else await api.patch(`/bills/${editing}`, form);
      setEditing(null);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const setActive = async (b, active) => {
    try {
      await api.patch(`/bills/${b._id}`, { active });
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const pay = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post(`/bills/${paying.bill._id}/pay`, { month, amount: paying.amount, mode: paying.mode, date: paying.date });
      setMsg(`${paying.bill.name} paid for ${monthLabel(month)}. Added to expenses.`);
      setPaying(null);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <section>
      <div className="row between">
        <h1>Bills & reminders</h1>
        {!editing && <button onClick={() => startEdit(null)}>+ Add bill</button>}
      </div>
      <p className="lede">Monthly bills with their due day. The dashboard warns you 5 days before the due date. “Pay” records the expense in Income & expense.</p>
      {msg && <p className="okmsg">{msg}</p>}
      {error && <p className="err">{error}</p>}

      {editing && (
        <form className="card form mb" onSubmit={saveBill} noValidate>
          <h2>{editing === 'new' ? 'New bill' : 'Edit bill'}</h2>
          <div className="form-grid">
            <label className="fld">Name *<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Shop rent" /></label>
            <label className="fld">Category *
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="">Choose</option>
                {cats.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label className="fld">Usual amount (₹)<input inputMode="numeric" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/\D/g, '') })} /></label>
            <label className="fld">Due day of month *<input inputMode="numeric" maxLength={2} value={form.dueDay} onChange={(e) => setForm({ ...form, dueDay: e.target.value.replace(/\D/g, '') })} placeholder="1–31" /></label>
          </div>
          <label className="fld">Note<input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="e.g. Pay to landlord by UPI" /></label>
          <div className="row">
            <button>Save bill</button>
            <button type="button" className="ghost" onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="row mb">
        <label className="fld inline-fld">Month<input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></label>
      </div>

      {paying && (
        <form className="card form mb alert-card" onSubmit={pay} noValidate>
          <h2>Pay {paying.bill.name} for {monthLabel(month)}</h2>
          <div className="form-grid">
            <label className="fld">Amount (₹)<input inputMode="numeric" value={paying.amount} onChange={(e) => setPaying({ ...paying, amount: e.target.value.replace(/\D/g, '') })} /></label>
            <label className="fld">Mode
              <select value={paying.mode} onChange={(e) => setPaying({ ...paying, mode: e.target.value })}>
                {MODES.map((m) => <option key={m} value={m}>{MODE_LABEL[m]}</option>)}
              </select>
            </label>
            <label className="fld">Paid on<input type="date" max={todayIST()} value={paying.date} onChange={(e) => setPaying({ ...paying, date: e.target.value })} /></label>
          </div>
          <div className="row">
            <button>Record payment</button>
            <button type="button" className="ghost" onClick={() => setPaying(null)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="card table-card mb">
        <table className="stack">
          <thead><tr><th>Bill</th><th>Due date</th><th className="num">Amount</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {(data?.bills || []).map((b) => (
              <tr key={b._id}>
                <td data-l="Bill"><b>{b.name}</b><small>{b.category}{b.note ? ` · ${b.note}` : ''}</small></td>
                <td data-l="Due date">
                  {fmtShort(b.dueDate)}
                  {b.state !== 'paid' && <small>{b.daysLeft < 0 ? `${-b.daysLeft} days late` : b.daysLeft === 0 ? 'today' : `in ${b.daysLeft} days`}</small>}
                </td>
                <td data-l="Amount" className="num">{b.payment ? rupees(b.payment.amount) : b.amount ? rupees(b.amount) : '—'}</td>
                <td data-l="Status">
                  <span className={`badge ${STATE[b.state][0]}`}>{STATE[b.state][1]}</span>
                  {b.payment && <small>{fmtShort(b.payment.date)}{b.payment.status === 'pending' ? ' · waiting approval' : ''}</small>}
                </td>
                <td data-l="" className="actions">
                  {b.state !== 'paid' && (
                    <button className="small" onClick={() => setPaying({ bill: b, amount: String(b.amount || ''), mode: 'cash', date: todayIST() })}>Pay</button>
                  )}
                  <button className="ghost small" onClick={() => startEdit(b)}>Edit</button>
                  <button className="ghost small" onClick={() => setActive(b, false)}>Stop</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && !data.bills.length && <p className="note pad">No bills yet. Add rent, electricity, internet and so on.</p>}
      </div>

      {data?.inactive?.length > 0 && (
        <details className="card">
          <summary>Stopped bills ({data.inactive.length})</summary>
          {data.inactive.map((b) => (
            <div className="row between pad-s" key={b._id}>
              <span>{b.name} · day {b.dueDay}</span>
              <button className="ghost small" onClick={() => setActive(b, true)}>Start again</button>
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
