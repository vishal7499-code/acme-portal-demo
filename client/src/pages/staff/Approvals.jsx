import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import CredentialCard from '../../components/CredentialCard.jsx';
import { fmtDate, fmtShort, rupees } from '../../utils/format.js';
import { MODE_LABEL } from '../../utils/money.js';
import { Link } from 'react-router-dom';

export default function Approvals() {
  const [list, setList] = useState(null);
  const [cred, setCred] = useState(null);
  const [rejecting, setRejecting] = useState(null); // student id
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const load = () =>
    api
      .get('/students', { params: { status: 'pending' } })
      .then((r) => setList(r.data.students))
      .catch((err) => setError(errMsg(err)));

  useEffect(() => {
    load();
  }, []);

  const approve = async (s) => {
    setError('');
    try {
      const { data } = await api.post(`/students/${s._id}/approve`);
      setCred(data.credentials);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const reject = async (s) => {
    setError('');
    try {
      await api.post(`/students/${s._id}/reject`, { reason });
      setRejecting(null);
      setReason('');
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <section>
      <h1>Approvals</h1>
      <p className="lede">Entries added by faculty. Admissions get a Student ID + PIN when approved; fee entries get a receipt number.</p>
      <h2>Admissions</h2>

      {cred && <CredentialCard cred={cred} onClose={() => setCred(null)} />}
      {error && <p className="err">{error}</p>}
      {!list && <p className="note">Loading…</p>}
      {list && !list.length && <div className="card"><p>Nothing waiting for approval. 🎉</p></div>}

      <div className="grid">
        {list?.map((s) => (
          <article className="card approval" key={s._id}>
            <h3>{s.name}</h3>
            <dl>
              {s.fatherName && <><dt>Father</dt><dd>{s.fatherName}</dd></>}
              <dt>Mobile</dt><dd>{s.mobile}</dd>
              <dt>Course</dt><dd>{s.course?.name}</dd>
              <dt>Batch</dt><dd>{s.batch?.name}</dd>
              {s.session && <><dt>Session</dt><dd>{s.session}</dd></>}
              <dt>Added by</dt><dd>{s.createdBy?.name}, {fmtDate(s.createdAt)}</dd>
            </dl>
            {rejecting === s._id ? (
              <div className="form">
                <label className="fld">Reason (optional)<input value={reason} onChange={(e) => setReason(e.target.value)} /></label>
                <div className="row">
                  <button className="danger" onClick={() => reject(s)}>Confirm reject</button>
                  <button className="ghost" onClick={() => setRejecting(null)}>Cancel</button>
                </div>
              </div>
            ) : (
              <div className="row">
                <button onClick={() => approve(s)}>Approve</button>
                <button className="ghost" onClick={() => { setRejecting(s._id); setReason(''); }}>Reject</button>
              </div>
            )}
          </article>
        ))}
      </div>
      <FeeApprovals />
      <EntryApprovals />
      <LeaveApprovals />
    </section>
  );
}

function FeeApprovals() {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');

  const load = () =>
    api
      .get('/fees', { params: { status: 'pending' } })
      .then((r) => setList(r.data.payments))
      .catch((err) => setError(errMsg(err)));

  useEffect(() => {
    load();
  }, []);

  const act = async (p, action) => {
    setError('');
    let body = {};
    if (action === 'reject') {
      const reason = window.prompt('Reason for rejecting (optional):');
      if (reason === null) return;
      body = { reason };
    }
    try {
      await api.post(`/fees/${p._id}/${action}`, body);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <>
      <h2 className="mt">Fee entries</h2>
      {error && <p className="err">{error}</p>}
      {list && !list.length && <div className="card"><p>No fee entries waiting.</p></div>}
      {list && list.length > 0 && (
        <div className="card table-card">
          <table className="stack">
            <thead><tr><th>Date</th><th>Student</th><th>Amount</th><th>Mode</th><th>Note</th><th>Added by</th><th></th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p._id}>
                  <td data-l="Date">{fmtShort(p.paidOn)}</td>
                  <td data-l="Student"><b>{p.student?.name}</b><small>{p.student?.studentId}</small></td>
                  <td data-l="Amount"><b>{rupees(p.amount)}</b></td>
                  <td data-l="Mode">{MODE_LABEL[p.mode]}</td>
                  <td data-l="Note">{p.note || '—'}</td>
                  <td data-l="Added by">{p.createdBy?.name}</td>
                  <td data-l="" className="actions">
                    <button className="small" onClick={() => act(p, 'approve')}>Approve</button>
                    <button className="ghost small" onClick={() => act(p, 'reject')}>Reject</button>
                    <Link className="btn ghost small" to={`/staff/fees?student=${p.student?._id}`}>Account</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function EntryApprovals() {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const load = () =>
    api.get('/accounts/transactions', { params: { status: 'pending' } }).then((r) => setList(r.data.transactions)).catch((err) => setError(errMsg(err)));
  useEffect(() => {
    load();
  }, []);

  const act = async (t, action) => {
    let body = {};
    if (action === 'reject') {
      const reason = window.prompt('Reason for rejecting (optional):');
      if (reason === null) return;
      body = { reason };
    }
    try {
      await api.post(`/accounts/transactions/${t._id}/${action}`, body);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <>
      <h2 className="mt">Income & expense entries</h2>
      {error && <p className="err">{error}</p>}
      {list && !list.length && <div className="card"><p>No entries waiting.</p></div>}
      {list && list.length > 0 && (
        <div className="card table-card">
          <table className="stack">
            <thead><tr><th>Date</th><th>Type</th><th>Category</th><th>Description</th><th>Amount</th><th>Mode</th><th>Added by</th><th></th></tr></thead>
            <tbody>
              {list.map((t) => (
                <tr key={t._id}>
                  <td data-l="Date">{fmtShort(t.date)}</td>
                  <td data-l="Type">{t.kind === 'income' ? 'Income' : 'Expense'}</td>
                  <td data-l="Category">{t.category}</td>
                  <td data-l="Description">{t.description || '—'}</td>
                  <td data-l="Amount"><b>{rupees(t.amount)}</b></td>
                  <td data-l="Mode">{MODE_LABEL[t.mode]}</td>
                  <td data-l="Added by">{t.createdBy?.name}</td>
                  <td data-l="" className="actions">
                    <button className="small" onClick={() => act(t, 'approve')}>Approve</button>
                    <button className="ghost small" onClick={() => act(t, 'reject')}>Reject</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function LeaveApprovals() {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const load = () =>
    api.get('/leaves', { params: { all: '1', status: 'pending' } }).then((r) => setList(r.data.leaves)).catch((err) => setError(errMsg(err)));
  useEffect(() => {
    load();
  }, []);

  const act = async (l, action) => {
    const note = window.prompt(action === 'approve' ? 'Note (optional):' : 'Reason for rejecting (optional):');
    if (note === null) return;
    try {
      await api.post(`/leaves/${l._id}/${action}`, { note });
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <>
      <h2 className="mt">Staff leave requests</h2>
      {error && <p className="err">{error}</p>}
      {list && !list.length && <div className="card"><p>No leave requests waiting.</p></div>}
      {list && list.length > 0 && (
        <div className="card table-card">
          <table className="stack">
            <thead><tr><th>Staff</th><th>Dates</th><th>Days</th><th>Type</th><th>Reason</th><th></th></tr></thead>
            <tbody>
              {list.map((l) => (
                <tr key={l._id}>
                  <td data-l="Staff"><b>{l.user?.name}</b></td>
                  <td data-l="Dates">{fmtShort(l.from)}{l.to !== l.from ? ` – ${fmtShort(l.to)}` : ''}</td>
                  <td data-l="Days">{l.days}</td>
                  <td data-l="Type">{l.type}</td>
                  <td data-l="Reason">{l.reason}</td>
                  <td data-l="" className="actions">
                    <button className="small" onClick={() => act(l, 'approve')}>Approve</button>
                    <button className="ghost small" onClick={() => act(l, 'reject')}>Reject</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
