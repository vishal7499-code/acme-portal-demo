import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { fmtDateTime } from '../../utils/format.js';

export default function TestResult() {
  const { id } = useParams();
  const [r, setR] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/student/online-tests/${id}/result`).then((res) => setR(res.data)).catch((err) => setError(errMsg(err)));
  }, [id]);

  if (error) return <p className="err">{error}</p>;
  if (!r) return <p className="note">Loading…</p>;

  if (!r.ready) {
    return (
      <section>
        <p><Link to="/student/tests">← Back to tests</Link></p>
        <div className="card"><p>{r.submitted ? 'Submitted ✓ ' : ''}Your result will show after {fmtDateTime(r.endAt)}.</p></div>
      </section>
    );
  }

  return (
    <section>
      <p><Link to="/student/tests">← Back to tests</Link></p>
      <h1>{r.title}</h1>
      <div className="pstats">
        <div className={`tile ${r.absent ? 'alert' : ''}`}><b>{r.absent ? 'Absent' : `${r.score} / ${r.totalMarks}`}</b><span>my score</span></div>
        {r.kind === 'mcq' && !r.absent && <div className="tile"><b>{r.correctCount} / {r.questions.length}</b><span>correct answers</span></div>}
        {!r.absent && <div className="tile"><b>{Math.round((100 * r.score) / r.totalMarks)}%</b><span>percentage</span></div>}
      </div>

      {r.kind === 'practical' && (
        <div className="card">
          <h2>Marks for each task</h2>
          {r.tasks.map((t, i) => (
            <div className="row between line" key={i}><span>{i + 1}. {t.text}</span><b>{t.marks ?? '—'} / {t.max}</b></div>
          ))}
          {r.remark && <p className="okmsg mt">Teacher's remark: {r.remark}</p>}
        </div>
      )}

      {r.kind === 'mcq' &&
        r.questions.map((q, n) => {
          const right = q.chosen === q.correct;
          return (
            <article className={`card q-card ${q.chosen === null ? '' : right ? 'q-right' : 'q-wrong'}`} key={n}>
              <p className="q-text"><b>{n + 1}.</b> {q.text}</p>
              <ol className="q-opts" type="A">
                {q.options.map((o, i) => (
                  <li key={i} className={i === q.correct ? 'right' : i === q.chosen ? 'wrong' : ''}>
                    {o}
                    {i === q.correct ? ' ✓ correct' : ''}
                    {i === q.chosen && i !== q.correct ? ' ✗ your answer' : ''}
                  </li>
                ))}
              </ol>
              {q.chosen === null && <p className="note">Not answered</p>}
              {q.explanation && <p className="note">💡 {q.explanation}</p>}
            </article>
          );
        })}
    </section>
  );
}
