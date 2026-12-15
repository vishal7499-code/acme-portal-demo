import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { useAuth, isApprover } from '../../context/AuthContext.jsx';
import { rupees, fmtShort } from '../../utils/format.js';
import { MODES, MODE_LABEL, todayIST } from '../../utils/money.js';
import { dayLabel } from '../../utils/dates.js';

const EMPTY = { kind: 'expense', date: todayIST(), amount: '', mode: 'cash', category: '', description: '' };

export default function Accounts() {
  const { account } = useAuth();
  const approver = isApprover(account);
  const [tab, setTab] = useState(approver ? 'daybook' : 'mine');
  const [cats, setCats] = useState({ expense: [], income: [] });
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    api.get('/accounts/categories').then((r) => setCats(r.data)).catch(() => {});
  }, []);

  return (
    <section>
      <h1>Income & expense</h1>
      <p className="lede">
        Fee payments are added automatically. Record every other income and expense here, with Cash / Online (P) / Online (V), the same as your register.
      </p>
      <AddEntry cats={cats} approver={approver} onSaved={() => setRefresh((n) => n + 1)} />
      <div className="seg inline mb">
        {approver && <button type="button" className={tab === 'daybook' ? 'on' : ''} onClick={() => setTab('daybook')}>Daybook</button>}
        <button type="button" className={tab === 'mine' ? 'on' : ''} onClick={() => setTab('mine')}>{approver ? 'All entries' : 'My entries'}</button>
      </div>
      {tab === 'daybook' && approver ? <Daybook key={refresh} /> : <Entries key={refresh} approver={approver} />}
    </section>
  );
}

function AddEntry({ cats, approver, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const list = form.kind === 'income' ? cats.income : cats.expense;

  const save = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    if (!(Number(form.amount) > 0)) return setError('Enter the amount.');
    if (!form.category) return setError('Choose a category.');
    try {
      const { data } = await api.post('/accounts/transactions', form);
      setMsg(data.message);
      setForm({ ...EMPTY, kind: form.kind, mode: form.mode, date: form.date });
      onSaved();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <form className="card form mb" onSubmit={save} noValidate>
      <div className="row between">
        <h2>New entry</h2>
        <div className="seg inline">
          <button type="button" className={form.kind === 'expense' ? 'on' : ''} onClick={() => setForm({ ...form, kind: 'expense', category: '' })}>Expense</button>
          <button type="button" className={form.kind === 'income' ? 'on' : ''} onClick={() => setForm({ ...form, kind: 'income', category: '' })}>Other income</button>
        </div>
      </div>
      <div className="form-grid">
        <label className="fld">Date<input type="date" max={todayIST()} value={form.date} onChange={set('date')} /></label>
        <label className="fld">Amount (₹) *<input inputMode="numeric" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/\D/g, '') })} /></label>
        <label className="fld">Mode *
          <select value={form.mode} onChange={set('mode')}>
            {MODES.map((m) => <option key={m} value={m}>{MODE_LABEL[m]}</option>)}
          </select>
        </label>
        <label className="fld">Category *
          <select value={form.category} onChange={set('category')}>
            <option value="">Choose</option>
            {list.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
      </div>
      <label className="fld">Description<input value={form.description} onChange={set('description')} placeholder="e.g. Printer cartridge for Lab 2" /></label>
      {msg && <p className="okmsg">{msg}</p>}
      {error && <p className="err">{error}</p>}
      <button>{approver ? 'Save entry' : 'Send for approval'}</button>
    </form>
  );
}

function Daybook() {
  const [range, setRange] = useState({ from: todayIST(), to: todayIST() });
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = () => api.get('/accounts/daybook', { params: range }).then((r) => setData(r.data)).catch((err) => setError(errMsg(err)));
  useEffect(() => {
    load();
  }, [range]); // eslint-disable-line react-hooks/exhaustive-deps

  const cancel = async (r) => {
    const reason = window.prompt(`Cancel this ${r.kind} of ${rupees(r.amount)}? Write the reason:`);
    if (!reason) return;
    try {
      await api.post(`/accounts/transactions/${r._id}/cancel`, { reason });
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const t = todayIST();
  return (
    <>
      <div className="card form mb">
        <div className="row">
          <label className="fld inline-fld">From<input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></label>
          <label className="fld inline-fld">To<input type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></label>
          <button type="button" className="ghost small" onClick={() => setRange({ from: t, to: t })}>Today</button>
          <button type="button" className="ghost small" onClick={() => setRange({ from: `${t.slice(0, 7)}-01`, to: t })}>This month</button>
        </div>
      </div>
      {error && <p className="err">{error}</p>}
      {data && (
        <>
          <div className="card table-card mb">
            <table>
              <thead><tr><th></th>{MODES.map((m) => <th key={m} className="num">{MODE_LABEL[m]}</th>)}<th className="num">Total</th></tr></thead>
              <tbody>
                <tr><th>Income (fees + other)</th>{[...MODES, 'total'].map((m) => <td key={m} className="num">{rupees(data.totals.income[m])}</td>)}</tr>
                <tr><th>Expense</th>{[...MODES, 'total'].map((m) => <td key={m} className="num">{rupees(data.totals.expense[m])}</td>)}</tr>
                <tr className="strong"><th>Net</th>{[...MODES, 'total'].map((m) => <td key={m} className={`num ${data.totals.net[m] < 0 ? 'neg' : ''}`}>{rupees(data.totals.net[m])}</td>)}</tr>
              </tbody>
            </table>
          </div>

          {Object.keys(data.expenseByCategory).length > 0 && (
            <div className="card mb">
              <h2>Expenses by category</h2>
              {Object.entries(data.expenseByCategory).sort((a, b) => b[1] - a[1]).map(([c, amt]) => (
                <div className="pbar" key={c}>
                  <span className="wide">{c}</span>
                  <i style={{ width: `${Math.max(2, (60 * amt) / data.totals.expense.total)}%`, background: 'var(--bad)' }} />
                  <b>{rupees(amt)}</b>
                </div>
              ))}
            </div>
          )}

          <div className="card table-card">
            <table className="stack">
              <thead><tr><th>Date</th><th>Type</th><th>Category</th><th>Description</th><th>Mode</th><th className="num">Amount</th><th></th></tr></thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={`${r.source}-${r._id}`}>
                    <td data-l="Date">{dayLabel(r.date)}</td>
                    <td data-l="Type"><span className={`badge ${r.kind === 'income' ? 'approved' : 'rejected'}`}>{r.kind === 'income' ? 'In' : 'Out'}</span></td>
                    <td data-l="Category">{r.category}</td>
                    <td data-l="Description">{r.description}{r.by && <small>by {r.by}</small>}</td>
                    <td data-l="Mode">{MODE_LABEL[r.mode]}</td>
                    <td data-l="Amount" className="num"><b>{rupees(r.amount)}</b></td>
                    <td data-l="">{r.source === 'entry' && <button className="ghost small" onClick={() => cancel(r)}>Cancel</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.rows.length && <p className="note pad">No entries in this period.</p>}
          </div>
          <p className="note">Fee payments are cancelled from Fees → Payments.</p>
        </>
      )}
    </>
  );
}

function Entries({ approver }) {
  const [status, setStatus] = useState('');
  const [list, setList] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/accounts/transactions', { params: { status: status || undefined } }).then((r) => setList(r.data.transactions)).catch((err) => setError(errMsg(err)));
  }, [status]);

  return (
    <>
      <div className="toolbar">
        <div className="seg inline">
          {['', 'pending', 'approved', 'rejected', 'cancelled'].map((s) => (
            <button key={s || 'all'} type="button" className={status === s ? 'on' : ''} onClick={() => setStatus(s)}>{s || 'All'}</button>
          ))}
        </div>
      </div>
      {error && <p className="err">{error}</p>}
      <div className="card table-card">
        <table className="stack">
          <thead><tr><th>Date</th><th>Type</th><th>Category</th><th>Description</th><th>Mode</th><th className="num">Amount</th><th>Status</th>{approver && <th>By</th>}</tr></thead>
          <tbody>
            {list.map((t) => (
              <tr key={t._id}>
                <td data-l="Date">{fmtShort(t.date)}</td>
                <td data-l="Type">{t.kind === 'income' ? 'Income' : 'Expense'}</td>
                <td data-l="Category">{t.category}</td>
                <td data-l="Description">{t.description}{(t.rejectReason || t.cancelReason) && <small>Reason: {t.rejectReason || t.cancelReason}</small>}</td>
                <td data-l="Mode">{MODE_LABEL[t.mode]}</td>
                <td data-l="Amount" className="num"><b>{rupees(t.amount)}</b></td>
                <td data-l="Status"><span className={`badge ${t.status}`}>{t.status}</span></td>
                {approver && <td data-l="By">{t.createdBy?.name}</td>}
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <p className="note pad">No entries.</p>}
      </div>
    </>
  );
}
