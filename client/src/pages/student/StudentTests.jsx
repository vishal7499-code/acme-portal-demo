import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { fmtDateTime } from '../../utils/format.js';

export default function StudentTests() {
  const [tests, setTests] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/student/online-tests').then((r) => setTests(r.data.tests)).catch((err) => setError(errMsg(err)));
  }, []);

  if (error) return <p className="err">{error}</p>;
  if (!tests) return <p className="note">Loading…</p>;

  const live = tests.filter((t) => t.status === 'live');
  const upcoming = tests.filter((t) => t.status === 'upcoming');
  const ended = tests.filter((t) => t.status === 'ended');

  const Card = ({ t }) => (
    <article className={`card test-card ${t.status}`}>
      <span className="tag">{t.kind === 'mcq' ? `MCQ · ${t.questions} questions · ${t.durationMin} min` : `Practical · ${t.tasks} tasks`}</span>
      <h3>{t.title}</h3>
      <p className="note">{fmtDateTime(t.startAt)} – {fmtDateTime(t.endAt)} · {t.totalMarks} marks</p>
      {t.status === 'live' && t.kind === 'mcq' && !t.submitted && (
        <Link className="btn" to={`/student/tests/${t._id}`}>{t.inProgress ? 'Continue test' : 'Start test'}</Link>
      )}
      {t.status === 'live' && t.kind === 'practical' && <Link className="btn" to={`/student/tests/${t._id}`}>View tasks</Link>}
      {t.status !== 'ended' && t.submitted && <p className="okmsg">Submitted ✓ Result will show after {fmtDateTime(t.endAt)}.</p>}
      {t.status === 'upcoming' && <p className="note">Opens {fmtDateTime(t.startAt)}.</p>}
      {t.status === 'ended' && (
        <div className="row between">
          <b>{t.score !== null ? `Score: ${t.score} / ${t.totalMarks}` : t.kind === 'practical' && !t.graded ? 'Not marked yet' : 'Absent'}</b>
          <Link className="btn ghost small" to={`/student/tests/${t._id}/result`}>View result</Link>
        </div>
      )}
    </article>
  );

  return (
    <section>
      <h1>Online tests</h1>
      <p className="lede">Tests from your teachers. You get one attempt; results and correct answers show after the test closes.</p>
      {!tests.length && <div className="card"><p>No tests yet.</p></div>}
      {live.length > 0 && (
        <>
          <h2>Live now</h2>
          <div className="grid mb">{live.map((t) => <Card key={t._id} t={t} />)}</div>
        </>
      )}
      {upcoming.length > 0 && (
        <>
          <h2>Upcoming</h2>
          <div className="grid mb">{upcoming.map((t) => <Card key={t._id} t={t} />)}</div>
        </>
      )}
      {ended.length > 0 && (
        <>
          <h2>Finished</h2>
          <div className="grid">{ended.map((t) => <Card key={t._id} t={t} />)}</div>
        </>
      )}
    </section>
  );
}
