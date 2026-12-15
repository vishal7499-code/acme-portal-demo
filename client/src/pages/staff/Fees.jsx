import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { useAuth, isApprover } from '../../context/AuthContext.jsx';
import { fmtShort, rupees } from '../../utils/format.js';
import { MODES, MODE_LABEL, todayIST } from '../../utils/money.js';
import { SITE } from '../../config/site.js';

export default function Fees() {
  const { account } = useAuth();
  const approver = isApprover(account);
  const [params] = useSearchParams();
  const [tab, setTab] = useState(params.get('tab') || 'collect');

  return (
    <section>
      <h1>Fees</h1>
      <p className="lede">
        {approver
          ? 'Collect fees, check daily collection by Cash / Online (P) / Online (V), and follow up on dues.'
          : 'Record fee payments for students in your batches. Owner/admin approve them and the receipt number is created.'}
      </p>
      <div className="seg inline mb">
        <button type="button" className={tab === 'collect' ? 'on' : ''} onClick={() => setTab('collect')}>Collect fee</button>
        <button type="button" className={tab === 'payments' ? 'on' : ''} onClick={() => setTab('payments')}>{approver ? 'Payments' : 'My entries'}</button>
        {approver && <button type="button" className={tab === 'dues' ? 'on' : ''} onClick={() => setTab('dues')}>Due list</button>}
      </div>
      {tab === 'collect' && <Collect approver={approver} initialId={params.get('student')} />}
      {tab === 'payments' && <Payments approver={approver} />}
      {tab === 'dues' && approver && <Dues />}
    </section>
  );
}

// ---------- Collect fee ----------
function Collect({ approver, initialId }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [selectedId, setSelectedId] = useState(initialId);
  const [acc, setAcc] = useState(null);
  const [form, setForm] = useState({ amount: '', mode: 'cash', paidOn: todayIST(), note: '' });
  const [feeInput, setFeeInput] = useState('');
  const [msg, setMsg] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadAccount = (id) =>
    api
      .get(`/fees/student/${id}`)
      .then((r) => {
        setAcc(r.data);
        setFeeInput(r.data.totalFee || r.data.student.course?.fee || '');
      })
      .catch((err) => setError(errMsg(err)));

  useEffect(() => {
    if (selectedId) loadAccount(selectedId);
  }, [selectedId]);

  const search = async (e) => {
    e.preventDefault();
    setError('');
    if (!q.trim()) return;
    try {
      const { data } = await api.get('/students', { params: { q, status: 'approved' } });
      setResults(data.students.slice(0, 10));
      if (!data.students.length) setError('No approved student found.');
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const pick = (s) => {
    setResults([]);
    setMsg(null);
    setError('');
    setForm({ amount: '', mode: 'cash', paidOn: todayIST(), note: '' });
    setSelectedId(s._id);
  };

  const setTotalFee = async () => {
    setError('');
    try {
      await api.patch(`/students/${selectedId}`, { totalFee: Number(feeInput) });
      loadAccount(selectedId);
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const save = async (e) => {
    e.preventDefault();
    setError('');
    setMsg(null);
    if (!(Number(form.amount) > 0)) return setError('Enter the amount.');
    setBusy(true);
    try {
      const { data } = await api.post('/fees', { ...form, student: selectedId });
      setMsg({ text: data.message, id: data.payment.status === 'approved' ? data.payment._id : null });
      setForm({ amount: '', mode: form.mode, paidOn: todayIST(), note: '' });
      loadAccount(selectedId);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <form className="search mb" onSubmit={search}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search student by name, mobile or Student ID" aria-label="Search student" />
        <button>Search</button>
      </form>

      {results.length > 0 && (
        <div className="card list mb">
          {results.map((s) => (
            <button key={s._id} type="button" className="list-item" onClick={() => pick(s)}>
              <b>{s.name}</b>
              <span>{s.studentId} · {s.course?.name} · {s.mobile}</span>
            </button>
          ))}
        </div>
      )}

      {error && <p className="err">{error}</p>}
      {msg && (
        <p className="okmsg">
          {msg.text} {msg.id && <Link to={`/receipt/${msg.id}`}>Open receipt →</Link>}
        </p>
      )}

      {acc && (
        <>
          <div className="card mb">
            <div className="row between">
              <div>
                <h2>{acc.student.name}</h2>
                <p className="note">{acc.student.studentId} · {acc.student.course?.name} · {acc.student.batch?.name}</p>
              </div>
            </div>
            <div className="pstats">
              <div className="tile"><b>{rupees(acc.totalFee)}</b><span>total fee</span></div>
              <div className="tile"><b>{rupees(acc.paid)}</b><span>paid</span></div>
              {acc.pending > 0 && <div className="tile alert"><b>{rupees(acc.pending)}</b><span>waiting for approval</span></div>}
              <div className="tile"><b>{rupees(acc.due)}</b><span>balance due</span></div>
            </div>

            {!acc.totalFee && (
              approver ? (
                <div className="row">
                  <label className="fld">Set total course fee (₹)
                    <input inputMode="numeric" value={feeInput} onChange={(e) => setFeeInput(e.target.value.replace(/\D/g, ''))} />
                  </label>
                  <button type="button" onClick={setTotalFee}>Save fee</button>
                </div>
              ) : (
                <p className="note">The total fee is not set for this student yet. Ask the owner/admin to set it.</p>
              )
            )}

            {acc.totalFee > 0 && acc.due - acc.pending > 0 && (
              <form className="form" onSubmit={save} noValidate>
                <div className="form-grid">
                  <label className="fld">Amount (₹) *
                    <input inputMode="numeric" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/\D/g, '') })} />
                  </label>
                  <label className="fld">Mode *
                    <select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}>
                      {MODES.map((m) => <option key={m} value={m}>{MODE_LABEL[m]}</option>)}
                    </select>
                  </label>
                  <label className="fld">Date
                    <input type="date" max={todayIST()} value={form.paidOn} onChange={(e) => setForm({ ...form, paidOn: e.target.value })} />
                  </label>
                  <label className="fld">Note
                    <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="e.g. 2nd installment" />
                  </label>
                </div>
                <button disabled={busy}>{busy ? 'Saving…' : approver ? 'Save & make receipt' : 'Send for approval'}</button>
              </form>
            )}
            {acc.totalFee > 0 && acc.due === 0 && <p className="okmsg">Full fee paid. 🎉</p>}
          </div>

          <div className="card table-card">
            <table className="stack">
              <thead><tr><th>Date</th><th>Amount</th><th>Mode</th><th>Status</th><th>Receipt</th><th>By</th></tr></thead>
              <tbody>
                {acc.payments.map((p) => (
                  <tr key={p._id}>
                    <td data-l="Date">{fmtShort(p.paidOn)}</td>
                    <td data-l="Amount"><b>{rupees(p.amount)}</b></td>
                    <td data-l="Mode">{MODE_LABEL[p.mode]}</td>
                    <td data-l="Status"><span className={`badge ${p.status}`}>{p.status}</span></td>
                    <td data-l="Receipt">{p.receiptNo ? <Link to={`/receipt/${p._id}`}>{p.receiptNo}</Link> : '—'}</td>
                    <td data-l="By">{p.createdBy?.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!acc.payments.length && <p className="note pad">No payments yet.</p>}
          </div>
        </>
      )}
    </>
  );
}

// ---------- Payments list ----------
function Payments({ approver }) {
  const [filters, setFilters] = useState({ from: todayIST(), to: todayIST(), mode: '', status: '' });
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = () =>
    api
      .get('/fees', { params: Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) })
      .then((r) => setData(r.data))
      .catch((err) => setError(errMsg(err)));

  useEffect(() => {
    load();
  }, [filters]); // eslint-disable-line react-hooks/exhaustive-deps

  const cancel = async (p) => {
    const reason = window.prompt(`Cancel receipt ${p.receiptNo} (${rupees(p.amount)})? Write the reason:`);
    if (!reason) return;
    try {
      await api.post(`/fees/${p._id}/cancel`, { reason });
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const set = (k) => (e) => setFilters({ ...filters, [k]: e.target.value });

  return (
    <>
      <div className="card form mb">
        <div className="form-grid">
          <label className="fld">From<input type="date" value={filters.from} onChange={set('from')} /></label>
          <label className="fld">To<input type="date" value={filters.to} onChange={set('to')} /></label>
          <label className="fld">Mode
            <select value={filters.mode} onChange={set('mode')}>
              <option value="">All</option>
              {MODES.map((m) => <option key={m} value={m}>{MODE_LABEL[m]}</option>)}
            </select>
          </label>
          <label className="fld">Status
            <select value={filters.status} onChange={set('status')}>
              <option value="">All</option>
              {['approved', 'pending', 'rejected', 'cancelled'].map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
        </div>
      </div>
      {error && <p className="err">{error}</p>}

      {data && (
        <>
          <div className="pstats">
            <div className="tile"><b>{rupees(data.totals.cash)}</b><span>Cash</span></div>
            <div className="tile"><b>{rupees(data.totals['online-p'])}</b><span>Online (P)</span></div>
            <div className="tile"><b>{rupees(data.totals['online-v'])}</b><span>Online (V)</span></div>
            <div className="tile alert"><b>{rupees(data.totals.total)}</b><span>total approved</span></div>
          </div>
          <div className="card table-card">
            <table className="stack">
              <thead><tr><th>Date</th><th>Student</th><th>Amount</th><th>Mode</th><th>Status</th><th>Receipt</th><th>By</th>{approver && <th></th>}</tr></thead>
              <tbody>
                {data.payments.map((p) => (
                  <tr key={p._id}>
                    <td data-l="Date">{fmtShort(p.paidOn)}</td>
                    <td data-l="Student"><b>{p.student?.name}</b><small>{p.student?.studentId}</small></td>
                    <td data-l="Amount"><b>{rupees(p.amount)}</b></td>
                    <td data-l="Mode">{MODE_LABEL[p.mode]}</td>
                    <td data-l="Status"><span className={`badge ${p.status}`}>{p.status}</span></td>
                    <td data-l="Receipt">{p.receiptNo ? <Link to={`/receipt/${p._id}`}>{p.receiptNo}</Link> : '—'}</td>
                    <td data-l="By">{p.createdBy?.name}</td>
                    {approver && (
                      <td data-l="" className="actions">
                        {p.status === 'approved' && <button className="ghost small" onClick={() => cancel(p)}>Cancel</button>}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.payments.length && <p className="note pad">No payments in this period.</p>}
          </div>
        </>
      )}
    </>
  );
}

// ---------- Due list ----------
function Dues() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/fees/dues').then((r) => setData(r.data)).catch((err) => setError(errMsg(err)));
  }, []);

  if (error) return <p className="err">{error}</p>;
  if (!data) return <p className="note">Loading…</p>;

  const reminder = (s) =>
    `Namaste ${s.name}, this is a reminder from ${SITE.name}. Your fee balance of ${rupees(s.due)} for ${s.course?.name} is due. Please pay at the office. Thank you.`;

  return (
    <>
      <div className="pstats">
        <div className="tile alert"><b>{rupees(data.totalDue)}</b><span>total balance due</span></div>
        <div className="tile"><b>{data.dues.length}</b><span>students with dues</span></div>
      </div>
      <div className="card table-card">
        <table className="stack">
          <thead><tr><th>Student</th><th>Course</th><th>Batch</th><th>Total</th><th>Paid</th><th>Due</th><th>Last paid</th><th></th></tr></thead>
          <tbody>
            {data.dues.map((s) => (
              <tr key={s._id}>
                <td data-l="Student"><b>{s.name}</b><small>{s.studentId} · {s.mobile}</small></td>
                <td data-l="Course">{s.course?.name}</td>
                <td data-l="Batch">{s.batch?.name}</td>
                <td data-l="Total">{rupees(s.totalFee)}</td>
                <td data-l="Paid">{rupees(s.paid)}</td>
                <td data-l="Due"><b>{rupees(s.due)}</b></td>
                <td data-l="Last paid">{s.lastPaid ? fmtShort(s.lastPaid) : 'Never'}</td>
                <td data-l="" className="actions">
                  <a className="btn ghost small" href={`https://wa.me/91${s.mobile}?text=${encodeURIComponent(reminder(s))}`} target="_blank" rel="noreferrer">WhatsApp reminder</a>
                  <Link className="btn ghost small" to={`/staff/fees?student=${s._id}`} reloadDocument>Collect</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data.dues.length && <p className="note pad">No dues. Everyone has paid. 🎉</p>}
      </div>
    </>
  );
}
