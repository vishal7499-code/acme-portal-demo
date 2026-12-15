import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import useBatches from '../../components/useBatches.js';
import { todayIST } from '../../utils/money.js';
import { dayLabel, monthLabel } from '../../utils/dates.js';

const LABEL = { P: 'Present', A: 'Absent', L: 'Leave' };

export default function Attendance() {
  const batches = useBatches();
  const [tab, setTab] = useState('mark');
  const [batch, setBatch] = useState('');

  useEffect(() => {
    if (batches?.length && !batch) setBatch(batches[0]._id);
  }, [batches, batch]);

  if (batches && !batches.length) {
    return (
      <section>
        <h1>Attendance</h1>
        <div className="card"><p>You don't have any batch yet. Ask the owner/admin to assign you to a batch.</p></div>
      </section>
    );
  }

  return (
    <section>
      <h1>Attendance</h1>
      <p className="lede">Mark Present, Absent or Leave for each class. Faculty can mark today and yesterday; older changes need owner/admin.</p>
      <div className="toolbar">
        <div className="seg inline">
          <button type="button" className={tab === 'mark' ? 'on' : ''} onClick={() => setTab('mark')}>Mark attendance</button>
          <button type="button" className={tab === 'report' ? 'on' : ''} onClick={() => setTab('report')}>Monthly report</button>
        </div>
        <label className="fld inline-fld">
          Batch
          <select value={batch} onChange={(e) => setBatch(e.target.value)}>
            {(batches || []).map((b) => <option key={b._id} value={b._id}>{b.name}{b.timing ? ` (${b.timing})` : ''}</option>)}
          </select>
        </label>
      </div>
      {batch && (tab === 'mark' ? <Mark batch={batch} /> : <Report batch={batch} />)}
    </section>
  );
}

function Mark({ batch }) {
  const [date, setDate] = useState(todayIST());
  const [data, setData] = useState(null);
  const [marks, setMarks] = useState({});
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setMsg('');
    setError('');
    api
      .get('/attendance', { params: { batch, date } })
      .then(({ data }) => {
        setData(data);
        const saved = Object.fromEntries((data.record?.entries || []).map((e) => [e.student, e.status]));
        // New day: everyone starts as Present, so the teacher only taps the absentees
        setMarks(Object.fromEntries(data.students.map((s) => [s._id, saved[s._id] || (data.record ? '' : 'P')])));
      })
      .catch((err) => setError(errMsg(err)));
  }, [batch, date]);

  const save = async () => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const entries = Object.entries(marks).filter(([, s]) => s).map(([student, status]) => ({ student, status }));
      await api.put('/attendance', { batch, date, entries });
      setMsg(`Attendance saved for ${dayLabel(date)}.`);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const count = (s) => Object.values(marks).filter((v) => v === s).length;

  return (
    <>
      <div className="row mb">
        <label className="fld inline-fld">Date<input type="date" max={todayIST()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
      </div>
      {error && <p className="err">{error}</p>}
      {msg && <p className="okmsg">{msg}</p>}
      {data && data.sunday && <div className="card"><p>Sunday is a holiday.</p></div>}
      {data && !data.sunday && (
        <>
          {data.record && (
            <p className="note">
              Marked by {data.record.markedBy?.name}
              {data.record.updatedBy && data.record.updatedBy._id !== data.record.markedBy?._id ? ` · last changed by ${data.record.updatedBy.name}` : ''}
            </p>
          )}
          {!data.editable && <p className="note">This day is locked. Only owner/admin can change it.</p>}
          <div className="pstats">
            <div className="tile"><b>{count('P')}</b><span>present</span></div>
            <div className="tile"><b>{count('A')}</b><span>absent</span></div>
            <div className="tile"><b>{count('L')}</b><span>leave</span></div>
          </div>
          <div className="card table-card mb">
            {data.students.map((s) => (
              <div className="att-row" key={s._id}>
                <div><b>{s.name}</b><small>{s.studentId} · {s.course?.name}</small></div>
                <div className="att-btns" role="group" aria-label={`Attendance for ${s.name}`}>
                  {['P', 'A', 'L'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={!data.editable}
                      className={`att ${st} ${marks[s._id] === st ? 'on' : ''}`}
                      aria-pressed={marks[s._id] === st}
                      title={LABEL[st]}
                      onClick={() => setMarks({ ...marks, [s._id]: st })}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {!data.students.length && <p className="note pad">No approved students in this batch yet.</p>}
          </div>
          {data.editable && data.students.length > 0 && (
            <div className="row">
              <button onClick={save} disabled={busy}>{busy ? 'Saving…' : data.record ? 'Update attendance' : 'Save attendance'}</button>
              <button type="button" className="ghost" onClick={() => setMarks(Object.fromEntries(data.students.map((s) => [s._id, 'P'])))}>All present</button>
            </div>
          )}
        </>
      )}
    </>
  );
}

function Report({ batch }) {
  const [month, setMonth] = useState(todayIST().slice(0, 7));
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/attendance/report', { params: { batch, month } }).then((r) => setData(r.data)).catch((err) => setError(errMsg(err)));
  }, [batch, month]);

  return (
    <>
      <div className="row mb">
        <label className="fld inline-fld">Month<input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></label>
      </div>
      {error && <p className="err">{error}</p>}
      {data && (
        <>
          <p className="note">{monthLabel(data.month)}: attendance marked on {data.days.length} day{data.days.length === 1 ? '' : 's'}.</p>
          <div className="card table-card">
            <table className="stack">
              <thead><tr><th>Student</th><th>Present</th><th>Absent</th><th>Leave</th><th>Attendance</th></tr></thead>
              <tbody>
                {data.students.map((s) => (
                  <tr key={s._id}>
                    <td data-l="Student"><b>{s.name}</b><small>{s.studentId}</small></td>
                    <td data-l="Present">{s.P}</td>
                    <td data-l="Absent">{s.A}</td>
                    <td data-l="Leave">{s.L}</td>
                    <td data-l="Attendance">
                      {s.percent === null ? '—' : <span className={`badge ${s.percent >= 75 ? 'approved' : s.percent >= 50 ? 'pending' : 'rejected'}`}>{s.percent}%</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.students.length && <p className="note pad">No students in this batch.</p>}
          </div>
        </>
      )}
    </>
  );
}
