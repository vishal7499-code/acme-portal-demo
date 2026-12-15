import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { dayLabel } from '../../utils/dates.js';

export default function TestMarks() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [rows, setRows] = useState({});
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get(`/tests/${id}`)
      .then(({ data }) => {
        setData(data);
        const saved = Object.fromEntries(data.test.marks.map((m) => [m.student, m]));
        setRows(
          Object.fromEntries(
            data.students.map((s) => [s._id, { marks: saved[s._id]?.marks ?? '', absent: Boolean(saved[s._id]?.absent) }])
          )
        );
      })
      .catch((err) => setError(errMsg(err)));
  }, [id]);

  if (error && !data) return <p className="err">{error}</p>;
  if (!data) return <p className="note">Loading…</p>;
  const { test, students } = data;

  const setRow = (sid, patch) => setRows({ ...rows, [sid]: { ...rows[sid], ...patch } });

  const save = async () => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const marks = Object.entries(rows).map(([student, r]) => ({ student, marks: r.marks, absent: r.absent }));
      const { data: res } = await api.put(`/tests/${id}/marks`, { marks });
      setData({ ...data, stats: res.stats });
      setMsg('Marks saved.');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('Delete this test?')) return;
    try {
      await api.delete(`/tests/${id}`);
      navigate('/staff/tests');
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <section>
      <p><Link to="/staff/tests">← All tests</Link></p>
      <h1>{test.title}</h1>
      <p className="lede">
        {test.batch?.name}{test.course ? ` · ${test.course.name} only` : ''} · {dayLabel(test.date)} · out of {test.maxMarks}
      </p>
      <div className="pstats">
        <div className="tile"><b>{data.stats.appeared}</b><span>appeared</span></div>
        <div className="tile"><b>{data.stats.average ?? '—'}</b><span>class average</span></div>
        <div className="tile"><b>{data.stats.highest ?? '—'}</b><span>highest</span></div>
      </div>
      {error && <p className="err">{error}</p>}
      {msg && <p className="okmsg">{msg}</p>}

      <div className="card table-card mb">
        {students.map((s) => {
          const r = rows[s._id] || { marks: '', absent: false };
          const over = r.marks !== '' && Number(r.marks) > test.maxMarks;
          return (
            <div className="att-row" key={s._id}>
              <div><b>{s.name}</b><small>{s.studentId}</small></div>
              <div className="row">
                <input
                  className={`marks-input ${over ? 'invalid' : ''}`}
                  inputMode="decimal"
                  aria-label={`Marks for ${s.name}`}
                  disabled={r.absent}
                  value={r.absent ? '' : r.marks}
                  onChange={(e) => setRow(s._id, { marks: e.target.value.replace(/[^\d.]/g, '') })}
                />
                <span className="note">/ {test.maxMarks}</span>
                <label className="check"><input type="checkbox" checked={r.absent} onChange={(e) => setRow(s._id, { absent: e.target.checked })} /> Absent</label>
              </div>
            </div>
          );
        })}
        {!students.length && <p className="note pad">No approved students for this test.</p>}
      </div>
      <div className="row">
        <button onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save marks'}</button>
        {!test.marks.length && <button className="ghost" onClick={remove}>Delete test</button>}
      </div>
      {test.updatedBy && <p className="note">Last saved by {test.updatedBy.name}</p>}
    </section>
  );
}
