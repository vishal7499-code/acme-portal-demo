import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { fmtDateTime } from '../../utils/format.js';

const mmss = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export default function TakeTest() {
  const { id } = useParams();
  const [paper, setPaper] = useState(null);
  const [answers, setAnswers] = useState({});
  const [current, setCurrent] = useState(0);
  const [left, setLeft] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState(null); // { endAt } after submitting
  const [saving, setSaving] = useState('');
  const [warn, setWarn] = useState(false);
  const [error, setError] = useState('');
  const offset = useRef(0);
  const submitted = useRef(false);

  useEffect(() => {
    api
      .post(`/student/online-tests/${id}/start`)
      .then(({ data }) => {
        if (data.submitted) {
          submitted.current = true;
          setDone({});
          return;
        }
        setPaper(data);
        if (data.kind === 'mcq') {
          offset.current = new Date(data.serverNow).getTime() - Date.now();
          setAnswers(Object.fromEntries(data.questions.map((q) => [q.id, q.chosen])));
        }
      })
      .catch((err) => setError(errMsg(err)));
  }, [id]);

  const submit = useCallback(
    async (auto = false) => {
      if (submitted.current) return;
      submitted.current = true;
      try {
        const { data } = await api.post(`/student/online-tests/${id}/submit`);
        setDone({ endAt: data.resultsAt, auto });
      } catch (err) {
        // Time over on the server: answers were submitted automatically
        setDone({ auto: true, note: errMsg(err) });
      }
    },
    [id]
  );

  // Timer
  useEffect(() => {
    if (paper?.kind !== 'mcq' || done) return;
    const end = new Date(paper.deadline).getTime();
    const tick = () => {
      const ms = end - (Date.now() + offset.current);
      setLeft(ms);
      if (ms <= 0) submit(true);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [paper, done, submit]);

  // Leaving the test page is recorded
  useEffect(() => {
    if (paper?.kind !== 'mcq' || done) return;
    const onHide = () => {
      if (document.visibilityState === 'hidden') {
        setWarn(true);
        api.post(`/student/online-tests/${id}/tab-switch`).catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [paper, done, id]);

  if (error) return (<section><p className="err">{error}</p><Link to="/student/tests">← Back to tests</Link></section>);
  if (done)
    return (
      <section>
        <div className="card done-card">
          <h1>Test submitted ✓</h1>
          {done.auto && <p>Time was over, so your answers were submitted automatically.</p>}
          <p>{done.endAt ? `Your result and the correct answers will show after ${fmtDateTime(done.endAt)}.` : 'Your result will show after the test closes.'}</p>
          <Link className="btn" to="/student/tests">Back to tests</Link>
        </div>
      </section>
    );
  if (!paper) return <p className="note">Loading test…</p>;

  if (paper.kind === 'practical') {
    return (
      <section>
        <p><Link to="/student/tests">← Back to tests</Link></p>
        <h1>{paper.title}</h1>
        <p className="lede">Practical test · {paper.totalMarks} marks · closes {fmtDateTime(paper.endAt)}</p>
        {paper.instructions && <div className="card alert-card mb"><b>Instructions:</b> {paper.instructions}</div>}
        <div className="card">
          <h2>Tasks</h2>
          <ol className="task-list">{paper.tasks.map((t) => <li key={t._id}>{t.text} <b>({t.marks} marks)</b></li>)}</ol>
          <p className="note">Do these tasks on your computer. Your teacher will check your work and give marks.</p>
        </div>
      </section>
    );
  }

  const qs = paper.questions;
  const q = qs[current];
  const answered = qs.filter((x) => answers[x.id] !== null && answers[x.id] !== undefined).length;

  const choose = async (opt) => {
    const prev = answers[q.id];
    setAnswers({ ...answers, [q.id]: opt });
    setSaving('Saving…');
    try {
      await api.put(`/student/online-tests/${id}/answer`, { question: q.id, option: opt });
      setSaving('Saved ✓');
    } catch (err) {
      const m = errMsg(err);
      if (/time is over|already submitted/i.test(m)) {
        submitted.current = true;
        setDone({ auto: true });
        return;
      }
      setAnswers((a) => ({ ...a, [q.id]: prev }));
      setSaving(`Not saved: ${m} Tap the option again.`);
    }
  };

  return (
    <section className="exam">
      <div className="exam-bar">
        <b className="exam-title">{paper.title}</b>
        <span className="note">{answered} / {qs.length} answered</span>
        <span className={`timer ${left !== null && left < 60_000 ? 'low' : ''}`} aria-live="off">⏱ {left === null ? '--:--' : mmss(left)}</span>
      </div>
      {warn && <p className="err">You left the test page. This is recorded and your teacher can see it.</p>}
      {paper.instructions && current === 0 && <p className="note">{paper.instructions}</p>}

      <div className="card exam-q">
        <p className="note">Question {current + 1} of {qs.length} · {paper.marksPerQuestion} mark{paper.marksPerQuestion === 1 ? '' : 's'}</p>
        <p className="q-text">{q.text}</p>
        <div className="exam-opts" role="radiogroup" aria-label={`Question ${current + 1}`}>
          {q.options.map((o, i) => (
            <button key={i} type="button" role="radio" aria-checked={answers[q.id] === i} className={`opt ${answers[q.id] === i ? 'pick' : ''}`} onClick={() => choose(i)}>
              <em>{'ABCDEF'[i]}</em>{o}
            </button>
          ))}
        </div>
        <div className="row between">
          <button className="ghost" disabled={current === 0} onClick={() => setCurrent(current - 1)}>← Previous</button>
          <span className="note">{saving}</span>
          {current < qs.length - 1 ? (
            <button onClick={() => setCurrent(current + 1)}>Next →</button>
          ) : (
            <button onClick={() => setConfirm(true)}>Finish test</button>
          )}
        </div>
      </div>

      <div className="card">
        <p className="note">Jump to a question (filled = answered):</p>
        <div className="qnav">
          {qs.map((x, i) => (
            <button
              key={x.id}
              type="button"
              className={`qn ${answers[x.id] !== null && answers[x.id] !== undefined ? 'ans' : ''} ${i === current ? 'cur' : ''}`}
              onClick={() => setCurrent(i)}
              aria-label={`Question ${i + 1}`}
            >
              {i + 1}
            </button>
          ))}
        </div>
        {!confirm ? (
          <button className="ghost mt" onClick={() => setConfirm(true)}>Submit test</button>
        ) : (
          <div className="card alert-card mt">
            <p>
              <b>Submit now?</b> You answered {answered} of {qs.length} questions.
              {answered < qs.length ? ` ${qs.length - answered} are not answered.` : ''} You cannot change answers after submitting.
            </p>
            <div className="row">
              <button onClick={() => submit(false)}>Yes, submit</button>
              <button className="ghost" onClick={() => setConfirm(false)}>Go back</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
