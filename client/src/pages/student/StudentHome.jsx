import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { fmtDate } from '../../utils/format.js';
import { dayLabel } from '../../utils/dates.js';

export default function StudentHome() {
  const [me, setMe] = useState(null);
  const [sum, setSum] = useState(null);
  const [extra, setExtra] = useState({ att: null, marks: [], diary: [], materials: [], tests: [] });
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/student/me'), api.get('/student/summary')])
      .then(([a, b]) => {
        setMe(a.data.student);
        setSum(b.data);
      })
      .catch((err) => setError(errMsg(err)));
    Promise.all([api.get('/student/attendance'), api.get('/student/marks'), api.get('/student/diary'), api.get('/student/materials'), api.get('/student/online-tests')])
      .then(([a, m, d, s, t]) => setExtra({ att: a.data.overall, marks: m.data.tests, diary: d.data.topics, materials: s.data.materials, tests: t.data.tests }))
      .catch(() => {});
  }, []);

  if (error) return <p className="err">{error}</p>;
  if (!me) return <p className="note">Loading…</p>;

  return (
    <section>
      <h1>Namaste, {me.name.split(' ')[0]}!</h1>
      <p className="lede">Welcome to your student portal.</p>

      {extra.tests.filter((t) => t.status === 'live' && !t.submitted).map((t) => (
        <Link key={t._id} to={t.kind === 'mcq' ? `/student/tests/${t._id}` : '/student/tests'} className="card alert-card live-test mb">
          <b>📝 Test live now: {t.title}</b>
          <span>{t.kind === 'mcq' ? `${t.questions} questions · ${t.durationMin} minutes` : 'Practical test'} · tap to {t.inProgress ? 'continue' : 'start'}</span>
        </Link>
      ))}

      <div className="card idcard">
        <div><span>Student ID</span><b>{me.studentId}</b></div>
        <div><span>Course</span><b>{me.course?.name}</b></div>
        <div><span>Batch</span><b>{me.batch?.name}{me.batch?.timing ? ` · ${me.batch.timing}` : ''}</b></div>
        {me.session && <div><span>Session</span><b>{me.session}</b></div>}
        <div><span>Admission date</span><b>{fmtDate(me.admissionDate)}</b></div>
      </div>

      <h2 className="mt">Typing</h2>
      <div className="pstats">
        <div className="tile"><b>{sum.tests}</b><span>tests done</span></div>
        <div className="tile"><b>{sum.bestWpm}</b><span>best WPM</span></div>
        <div className="tile"><b>{sum.avgAccuracy}%</b><span>average accuracy</span></div>
      </div>
      <div className="row">
        <Link className="btn" to="/student/typing">Start typing practice</Link>
        <Link className="btn ghost" to="/student/progress">See my progress</Link>
        <Link className="btn ghost" to="/student/fees">My fees & receipts</Link>
      </div>

      <h2 className="mt">Class</h2>
      <div className="pstats">
        <Link to="/student/attendance" className={`tile link ${extra.att?.percent != null && extra.att.percent < 75 ? 'alert' : ''}`}>
          <b>{extra.att?.percent == null ? '—' : `${extra.att.percent}%`}</b><span>attendance</span>
        </Link>
        <Link to="/student/materials" className="tile link">
          <b>{extra.materials.filter((m) => m.completed).length}/{extra.materials.length}</b>
          <span>study material completed</span>
        </Link>
        <Link to="/student/marks" className="tile link">
          <b>{extra.marks[0] ? (extra.marks[0].absent ? 'Absent' : `${extra.marks[0].marks}/${extra.marks[0].maxMarks}`) : '—'}</b>
          <span>{extra.marks[0] ? `last test: ${extra.marks[0].title}` : 'no tests yet'}</span>
        </Link>
      </div>

      <div className="card mt">
        <h2>Class diary</h2>
        <p className="note">Topics taught in your batch. Missed a class? Revise these.</p>
        {extra.diary.slice(0, 8).map((t) => (
          <div className="diary" key={t._id}>
            <span>{dayLabel(t.date)}</span>
            <div><b>{t.topic}</b>{t.notes && <small>{t.notes}</small>}</div>
          </div>
        ))}
        {!extra.diary.length && <p className="note">No topics yet.</p>}
      </div>
    </section>
  );
}
