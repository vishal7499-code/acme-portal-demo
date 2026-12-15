import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { fmtTime, ROLE_LABEL, STAFF_STATUS_LABEL } from '../../utils/format.js';
import { todayIST } from '../../utils/money.js';
import { dayLabel, monthLabel } from '../../utils/dates.js';

// Owner/admin: daily staff register and monthly report
export default function StaffAttendance() {
  const [tab, setTab] = useState('day');
  return (
    <section>
      <h1>Staff attendance</h1>
      <p className="lede">Staff check in themselves. Here you can see the day, mark absent or half day, and correct mistakes.</p>
      <div className="seg inline mb">
        <button type="button" className={tab === 'day' ? 'on' : ''} onClick={() => setTab('day')}>Daily register</button>
        <button type="button" className={tab === 'report' ? 'on' : ''} onClick={() => setTab('report')}>Monthly report</button>
      </div>
      {tab === 'day' ? <Day /> : <Report />}
    </section>
  );
}

function Day() {
  const [date, setDate] = useState(todayIST());
  const [data, setData] = useState(null);
  const [edits, setEdits] = useState({});
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = () =>
    api
      .get('/staff-attendance/day', { params: { date } })
      .then((r) => {
        setData(r.data);
        setEdits({});
      })
      .catch((err) => setError(errMsg(err)));

  useEffect(() => {
    setMsg('');
    load();
  }, [date]); // eslint-disable-line react-hooks/exhaustive-deps

  const status = (row) => edits[row.user._id]?.status ?? row.record?.status ?? '';
  const note = (row) => edits[row.user._id]?.note ?? row.record?.note ?? '';
  const edit = (row, patch) => setEdits({ ...edits, [row.user._id]: { status: status(row), note: note(row), ...patch } });

  const save = async () => {
    setError('');
    try {
      const entries = Object.entries(edits).filter(([, e]) => e.status).map(([user, e]) => ({ user, ...e }));
      if (!entries.length) return setError('Nothing changed.');
      await api.put('/staff-attendance/day', { date, entries });
      setMsg('Saved.');
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <>
      <div className="row mb">
        <label className="fld inline-fld">Date<input type="date" max={todayIST()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
      </div>
      {msg && <p className="okmsg">{msg}</p>}
      {error && <p className="err">{error}</p>}
      {data?.sunday && <div className="card"><p>Sunday is a holiday.</p></div>}
      {data && !data.sunday && (
        <>
          <div className="card table-card mb">
            {data.staff.map((row) => (
              <div className="att-row" key={row.user._id}>
                <div>
                  <b>{row.user.name}</b>
                  <small>
                    {ROLE_LABEL[row.user.role]}
                    {row.record?.inTime ? ` · in ${fmtTime(row.record.inTime)}` : ''}
                    {row.record?.outTime ? ` · out ${fmtTime(row.record.outTime)}` : ''}
                    {!row.record ? ' · not marked yet' : ''}
                  </small>
                </div>
                <div className="row">
                  <div className="att-btns" role="group" aria-label={`Attendance for ${row.user.name}`}>
                    {['P', 'H', 'A', 'L'].map((s) => (
                      <button
                        key={s}
                        type="button"
                        title={STAFF_STATUS_LABEL[s]}
                        aria-pressed={status(row) === s}
                        className={`att ${s === 'H' ? 'L' : s} ${status(row) === s ? 'on' : ''}`}
                        onClick={() => edit(row, { status: s })}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <input className="note-input" placeholder="Note" value={note(row)} onChange={(e) => edit(row, { note: e.target.value })} aria-label={`Note for ${row.user.name}`} />
                </div>
              </div>
            ))}
          </div>
          <p className="note">P = Present, H = Half day, A = Absent, L = Leave. {dayLabel(date)}</p>
          <button onClick={save}>Save changes</button>
        </>
      )}
    </>
  );
}

function Report() {
  const [month, setMonth] = useState(todayIST().slice(0, 7));
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/staff-attendance/report', { params: { month } }).then((r) => setData(r.data)).catch((err) => setError(errMsg(err)));
  }, [month]);

  return (
    <>
      <div className="row mb">
        <label className="fld inline-fld">Month<input type="month" max={todayIST().slice(0, 7)} value={month} onChange={(e) => setMonth(e.target.value)} /></label>
      </div>
      {error && <p className="err">{error}</p>}
      {data && (
        <>
          <p className="note">{monthLabel(data.month)}: {data.workingDays} working days so far (Mon–Sat).</p>
          <div className="card table-card">
            <table className="stack">
              <thead><tr><th>Staff</th><th>Present</th><th>Half day</th><th>Leave</th><th>Absent</th><th>Not marked</th></tr></thead>
              <tbody>
                {data.staff.map((s) => (
                  <tr key={s.user._id}>
                    <td data-l="Staff"><b>{s.user.name}</b><small>{ROLE_LABEL[s.user.role]}</small></td>
                    <td data-l="Present">{s.P}</td>
                    <td data-l="Half day">{s.H}</td>
                    <td data-l="Leave">{s.L}</td>
                    <td data-l="Absent">{s.A}</td>
                    <td data-l="Not marked">{s.notMarked ? <span className="badge pending">{s.notMarked}</span> : 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
