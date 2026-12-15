import { Fragment, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { fmtDateTime } from '../../utils/format.js';

const STATE = {
  'not-started': ['rejected', 'Not started'],
  'in-progress': ['pending', 'In progress'],
  submitted: ['approved', 'Submitted'],
  graded: ['approved', 'Marked'],
  'not-graded': ['pending', 'Not marked'],
};

export default function OnlineTestResults() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [d, setD] = useState(null);
  const [grading, setGrading] = useState(null); // { studentId, marks: {taskId: value}, remark }
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = () => api.get(`/online-tests/${id}/results`).then((r) => setD(r.data)).catch((err) => setError(errMsg(err)));
  useEffect(() => {
    load();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error && !d) return <p className="err">{error}</p>;
  if (!d) return <p className="note">Loading…</p>;
  const { test, rows, analysis, summary } = d;

  const extend = async (minutes) => {
    try {
      await api.patch(`/online-tests/${id}`, { endAt: new Date(new Date(test.endAt).getTime() + minutes * 60_000).toISOString() });
      setMsg(`Window extended by ${minutes} minutes.`);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const remove = async () => {
    if (!window.confirm('Delete this test?')) return;
    try {
      await api.delete(`/online-tests/${id}`);
      navigate('/staff/online-tests');
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const openGrade = (r) =>
    setGrading({
      studentId: r.student._id,
      marks: Object.fromEntries(test.tasks.map((t) => [t._id, String(r.taskMarks.find((m) => m.task === t._id)?.marks ?? '')])),
      remark: r.remark || '',
    });

  const saveGrade = async () => {
    setError('');
    try {
      await api.put(`/online-tests/${id}/grade/${grading.studentId}`, {
        taskMarks: Object.entries(grading.marks).map(([task, marks]) => ({ task, marks })),
        remark: grading.remark,
      });
      setGrading(null);
      setMsg('Marks saved.');
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <section>
      <p><Link to="/staff/online-tests">← All online tests</Link></p>
      <h1>{test.title}</h1>
      <p className="lede">
        {test.kind === 'mcq' ? `MCQ · ${test.items.length} questions · ${test.durationMin} min` : `Practical · ${test.tasks.length} tasks`} · {test.totalMarks} marks ·{' '}
        {test.batches.map((b) => b.name).join(', ')} · {fmtDateTime(test.startAt)} – {fmtDateTime(test.endAt)}
      </p>
      {msg && <p className="okmsg">{msg}</p>}
      {error && <p className="err">{error}</p>}

      <div className="pstats">
        <div className="tile"><b>{summary.done} / {summary.students}</b><span>{test.kind === 'mcq' ? 'submitted' : 'marked'}</span></div>
        <div className="tile"><b>{summary.average ?? '—'}</b><span>average</span></div>
        <div className="tile"><b>{summary.highest ?? '—'}</b><span>highest</span></div>
        <div className={`tile ${d.status === 'live' ? 'alert' : ''}`}><b>{d.status === 'live' ? 'Live' : d.status === 'upcoming' ? 'Upcoming' : 'Ended'}</b><span>{d.status === 'ended' ? 'results visible to students' : 'results hidden until it closes'}</span></div>
      </div>
      <div className="row mb">
        {d.status !== 'ended' && <button className="ghost small" onClick={() => extend(10)}>Extend window by 10 min</button>}
        {d.status === 'ended' && <button className="ghost small" onClick={() => extend(60)}>Re-open for 1 hour</button>}
        {summary.done === 0 && !rows.some((r) => r.state === 'in-progress') && <button className="ghost small" onClick={remove}>Delete test</button>}
      </div>

      {test.kind === 'practical' && (
        <div className="card mb">
          <h2>Tasks</h2>
          <ol>{test.tasks.map((t) => <li key={t._id}>{t.text} <b>({t.marks})</b></li>)}</ol>
        </div>
      )}

      <div className="card table-card mb">
        <table className="stack">
          <thead><tr><th>Student</th><th>Batch</th><th>Status</th><th>Score</th>{test.kind === 'mcq' ? <th>Tab switches</th> : <th></th>}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <Fragment key={r.student._id}>
                <tr>
                  <td data-l="Student"><b>{r.student.name}</b><small>{r.student.studentId}</small></td>
                  <td data-l="Batch">{r.student.batch}</td>
                  <td data-l="Status">
                    <span className={`badge ${STATE[r.state][0]}`}>{STATE[r.state][1]}</span>
                    {r.autoSubmitted && <small>auto-submitted when time ran out</small>}
                  </td>
                  <td data-l="Score">{r.score !== null ? <b>{r.score} / {test.totalMarks}</b> : '—'}{r.correctCount !== null && <small>{r.correctCount} correct</small>}</td>
                  {test.kind === 'mcq' ? (
                    <td data-l="Tab switches">{r.tabSwitches > 2 ? <span className="badge rejected">{r.tabSwitches}</span> : r.tabSwitches}</td>
                  ) : (
                    <td data-l=""><button className="small" onClick={() => openGrade(r)}>{r.state === 'graded' ? 'Edit marks' : 'Mark'}</button></td>
                  )}
                </tr>
                {grading?.studentId === r.student._id && (
                  <tr className="grade-row">
                    <td colSpan={5}>
                      {test.tasks.map((t, i) => (
                        <div className="task-row" key={t._id}>
                          <span>{i + 1}. {t.text}</span>
                          <input
                            className="marks-input"
                            inputMode="decimal"
                            aria-label={`Marks for task ${i + 1}`}
                            value={grading.marks[t._id]}
                            onChange={(e) => setGrading({ ...grading, marks: { ...grading.marks, [t._id]: e.target.value.replace(/[^\d.]/g, '') } })}
                          />
                          <span className="note">/ {t.marks}</span>
                          <button type="button" className="ghost small" onClick={() => setGrading({ ...grading, marks: { ...grading.marks, [t._id]: String(t.marks) } })}>Full</button>
                        </div>
                      ))}
                      <label className="fld">Remark<input value={grading.remark} onChange={(e) => setGrading({ ...grading, remark: e.target.value })} placeholder="e.g. Good, but table border missing" /></label>
                      <div className="row">
                        <button onClick={saveGrade}>Save marks</button>
                        <button className="ghost" onClick={() => setGrading(null)}>Cancel</button>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="note pad">No students for this test.</p>}
      </div>

      {test.kind === 'mcq' && analysis.length > 0 && (
        <div className="card table-card">
          <h2 className="pad">Question analysis</h2>
          <table className="stack">
            <thead><tr><th>#</th><th>Question</th><th>Correct answer</th><th>Got it right</th></tr></thead>
            <tbody>
              {analysis.map((q) => (
                <tr key={q.no}>
                  <td data-l="#">{q.no}</td>
                  <td data-l="Question">{q.text}</td>
                  <td data-l="Correct answer">{q.correctOption}</td>
                  <td data-l="Got it right">
                    {q.percentCorrect === null ? '—' : <span className={`badge ${q.percentCorrect >= 70 ? 'approved' : q.percentCorrect >= 40 ? 'pending' : 'rejected'}`}>{q.percentCorrect}%</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="note pad">Questions in red were answered wrongly by most students. Revise these topics in class.</p>
        </div>
      )}
    </section>
  );
}
