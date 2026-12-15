import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { useAuth, isApprover } from '../../context/AuthContext.jsx';
import { useCourses } from '../../components/CourseList.jsx';
import CredentialCard from '../../components/CredentialCard.jsx';
import { fmtShort } from '../../utils/format.js';

const EMPTY = { name: '', fatherName: '', mobile: '', course: '', batch: '', session: '', address: '', totalFee: '' };
const STATUS_TABS = [
  ['', 'All'],
  ['approved', 'Approved'],
  ['pending', 'Pending'],
  ['rejected', 'Rejected'],
];

export default function Students() {
  const { account } = useAuth();
  const approver = isApprover(account);
  const [params, setParams] = useSearchParams();
  const { courses } = useCourses();

  const [students, setStudents] = useState([]);
  const [batches, setBatches] = useState([]);
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [showAdd, setShowAdd] = useState(params.get('add') === '1');
  const [form, setForm] = useState(EMPTY);
  const [cred, setCred] = useState(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () =>
    api
      .get('/students', { params: { status: status || undefined, q: q || undefined } })
      .then((r) => setStudents(r.data.students))
      .catch((err) => setError(errMsg(err)));

  useEffect(() => {
    load();
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    api.get('/batches').then((r) => setBatches(r.data.batches.filter((b) => b.active))).catch(() => {});
  }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: k === 'mobile' ? e.target.value.replace(/\D/g, '') : e.target.value });

  const closeAdd = () => {
    setShowAdd(false);
    setParams({});
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    if (form.name.trim().length < 2) return setError('Please enter the student name.');
    if (!/^[6-9]\d{9}$/.test(form.mobile)) return setError('Enter a valid 10-digit mobile number.');
    if (!form.course || !form.batch) return setError('Please choose a course and a batch.');
    setBusy(true);
    try {
      const { data } = await api.post('/students', form);
      if (data.credentials) setCred(data.credentials);
      else setMsg(data.message);
      setForm(EMPTY);
      closeAdd();
      load();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const resetPin = async (s) => {
    if (!window.confirm(`Give ${s.name} a new PIN? The old PIN will stop working.`)) return;
    try {
      const { data } = await api.post(`/students/${s._id}/reset-pin`);
      setCred(data.credentials);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const toggleActive = async (s) => {
    try {
      await api.patch(`/students/${s._id}/active`, { active: !s.active });
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <section>
      <div className="row between">
        <h1>Students</h1>
        {!showAdd && <button onClick={() => setShowAdd(true)}>+ New admission</button>}
      </div>
      <p className="lede">
        {approver ? 'All students of the institute.' : 'Students in your batches. New admissions go to the owner/admin for approval.'}
      </p>

      {cred && <CredentialCard cred={cred} onClose={() => setCred(null)} />}
      {msg && <p className="okmsg">{msg}</p>}
      {error && <p className="err">{error}</p>}

      {showAdd && (
        <form className="card form mb" onSubmit={submit} noValidate>
          <h2>New admission</h2>
          <div className="form-grid">
            <label className="fld">Student name *<input value={form.name} onChange={set('name')} /></label>
            <label className="fld">Father's name<input value={form.fatherName} onChange={set('fatherName')} /></label>
            <label className="fld">Mobile *<input inputMode="numeric" maxLength={10} value={form.mobile} onChange={set('mobile')} /></label>
            <label className="fld">
              Course *
              <select
                value={form.course}
                onChange={(e) => {
                  const c = courses.find((x) => x._id === e.target.value);
                  setForm({ ...form, course: e.target.value, totalFee: c?.fee ? String(c.fee) : '' });
                }}
              >
                <option value="">Choose course</option>
                {courses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </label>
            <label className="fld">
              Batch *
              <select value={form.batch} onChange={set('batch')}>
                <option value="">Choose batch</option>
                {batches.map((b) => <option key={b._id} value={b._id}>{b.name}{b.timing ? ` (${b.timing})` : ''}</option>)}
              </select>
            </label>
            <label className="fld">Total course fee (₹)<input inputMode="numeric" value={form.totalFee} onChange={(e) => setForm({ ...form, totalFee: e.target.value.replace(/\D/g, '') })} placeholder="Includes exam & certificate fee" /></label>
            <label className="fld">Session<input value={form.session} onChange={set('session')} placeholder="e.g. July 2026 (DCA/PGDCA)" /></label>
          </div>
          <label className="fld">Address<input value={form.address} onChange={set('address')} /></label>
          {!batches.length && <p className="note">No batches yet. {approver ? 'Create one in Batches first.' : 'Ask the owner/admin to assign you a batch.'}</p>}
          <div className="row">
            <button disabled={busy}>{busy ? 'Saving…' : approver ? 'Save & create login' : 'Send for approval'}</button>
            <button type="button" className="ghost" onClick={closeAdd}>Cancel</button>
          </div>
        </form>
      )}

      <div className="toolbar">
        <div className="seg inline">
          {STATUS_TABS.map(([v, l]) => (
            <button key={l} type="button" className={status === v ? 'on' : ''} onClick={() => setStatus(v)}>{l}</button>
          ))}
        </div>
        <form className="search" onSubmit={(e) => { e.preventDefault(); load(); }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, mobile or ID" aria-label="Search students" />
          <button className="ghost">Search</button>
        </form>
      </div>

      <div className="card table-card">
        <table className="stack">
          <thead>
            <tr>
              <th>Student</th><th>Student ID</th><th>Mobile</th><th>Course</th><th>Batch</th><th>Status</th><th>Added by</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {students.map((s) => (
              <tr key={s._id} className={s.active ? '' : 'muted'}>
                <td data-l="Student"><b>{s.name}</b>{s.fatherName && <small>S/o {s.fatherName}</small>}</td>
                <td data-l="Student ID">{s.studentId || '—'}</td>
                <td data-l="Mobile">{s.mobile}</td>
                <td data-l="Course">{s.course?.name}</td>
                <td data-l="Batch">{s.batch?.name}</td>
                <td data-l="Status"><span className={`badge ${s.status}`}>{s.active ? s.status : 'blocked'}</span></td>
                <td data-l="Added by">{s.createdBy?.name}<small>{fmtShort(s.createdAt)}</small></td>
                <td data-l="Actions" className="actions">
                  {s.status === 'approved' && <Link className="btn ghost small" to={`/staff/fees?student=${s._id}`}>Fees</Link>}
                  {approver && s.status === 'approved' && <button className="ghost small" onClick={() => resetPin(s)}>New PIN</button>}
                  {approver && s.status === 'approved' && (
                    <button className="ghost small" onClick={() => toggleActive(s)}>{s.active ? 'Block' : 'Unblock'}</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!students.length && <p className="note pad">No students found.</p>}
      </div>
    </section>
  );
}
