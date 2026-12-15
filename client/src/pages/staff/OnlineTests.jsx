import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api';
import useBatches from '../../components/useBatches.js';
import { useCourses } from '../../components/CourseList.jsx';
import { fmtDateTime, toLocalInput } from '../../utils/format.js';

const STATUS = { upcoming: ['pending', 'Upcoming'], live: ['approved', 'Live now'], ended: ['', 'Ended'] };

const defaultTimes = () => {
  const start = new Date();
  start.setMinutes(0, 0, 0);
  start.setHours(start.getHours() + 1);
  const end = new Date(start.getTime() + 2 * 3_600_000);
  return { startAt: toLocalInput(start), endAt: toLocalInput(end) };
};

const EMPTY = () => ({
  kind: 'mcq', title: '', batches: [], course: '', instructions: '', ...defaultTimes(),
  durationMin: '30', marksPerQuestion: '1', pick: 'random', chapters: [], count: '20', questionIds: [],
  tasks: [{ text: '', marks: '5' }],
});

export default function OnlineTests() {
  const batches = useBatches();
  const { courses } = useCourses();
  const [tests, setTests] = useState(null);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState(EMPTY());
  const [chapters, setChapters] = useState([]);
  const [bank, setBank] = useState([]);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = () => api.get('/online-tests').then((r) => setTests(r.data.tests)).catch((err) => setError(errMsg(err)));
  useEffect(() => {
    load();
  }, []);

  // Chapters and questions of the chosen course (for MCQ)
  useEffect(() => {
    if (!form.course || form.kind !== 'mcq') return;
    api.get('/questions/chapters', { params: { course: form.course } }).then((r) => setChapters(r.data.chapters)).catch(() => {});
    api.get('/questions', { params: { course: form.course } }).then((r) => setBank(r.data.questions)).catch(() => {});
  }, [form.course, form.kind]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const toggle = (k, v) => setForm((f) => ({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] }));
  const available = chapters.filter((c) => !form.chapters.length || form.chapters.includes(c.chapter)).reduce((s, c) => s + c.count, 0);

  const create = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    const body = {
      kind: form.kind,
      title: form.title,
      batches: form.batches,
      course: form.course || undefined,
      instructions: form.instructions,
      startAt: new Date(form.startAt).toISOString(),
      endAt: new Date(form.endAt).toISOString(),
    };
    if (form.kind === 'mcq') {
      Object.assign(body, { durationMin: form.durationMin, marksPerQuestion: form.marksPerQuestion });
      if (form.pick === 'random') body.random = { chapters: form.chapters, count: form.count };
      else body.questionIds = form.questionIds;
    } else {
      body.tasks = form.tasks;
    }
    try {
      await api.post('/online-tests', body);
      setMsg('Test created. Students in the chosen batches will see it in their portal.');
      setShow(false);
      setForm(EMPTY());
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <section>
      <div className="row between">
        <h1>Online tests</h1>
        {!show && <button onClick={() => setShow(true)}>+ New online test</button>}
      </div>
      <p className="lede">
        MCQ tests are checked automatically; practical tests are marked by you with a checklist. Results show to students after the test window closes, and scores go into Tests &amp; marks.
      </p>
      {msg && <p className="okmsg">{msg}</p>}
      {error && <p className="err">{error}</p>}

      {show && (
        <form className="card form mb" onSubmit={create} noValidate>
          <div className="row between">
            <h2>New online test</h2>
            <div className="seg inline">
              <button type="button" className={form.kind === 'mcq' ? 'on' : ''} onClick={() => setForm({ ...form, kind: 'mcq' })}>MCQ</button>
              <button type="button" className={form.kind === 'practical' ? 'on' : ''} onClick={() => setForm({ ...form, kind: 'practical' })}>Practical</button>
            </div>
          </div>
          <div className="form-grid">
            <label className="fld">Test name *<input value={form.title} onChange={set('title')} placeholder="e.g. MS Word – Weekly MCQ" /></label>
            <label className="fld">Course {form.kind === 'mcq' ? '*' : ''}
              <select value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value, chapters: [], questionIds: [] })}>
                <option value="">{form.kind === 'mcq' ? 'Choose course' : 'All students in the batches'}</option>
                {courses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </label>
            <label className="fld">Opens at *<input type="datetime-local" value={form.startAt} onChange={set('startAt')} /></label>
            <label className="fld">Closes at *<input type="datetime-local" value={form.endAt} onChange={set('endAt')} /></label>
          </div>
          <fieldset className="checks">
            <legend>Batches *</legend>
            {(batches || []).map((b) => (
              <label key={b._id}><input type="checkbox" checked={form.batches.includes(b._id)} onChange={() => toggle('batches', b._id)} /> {b.name}</label>
            ))}
          </fieldset>
          {form.course && form.kind === 'mcq' && <p className="note">Only students of this course in the chosen batches will get the test.</p>}

          {form.kind === 'mcq' ? (
            <>
              <div className="form-grid">
                <label className="fld">Time limit (minutes) *<input inputMode="numeric" value={form.durationMin} onChange={(e) => setForm({ ...form, durationMin: e.target.value.replace(/\D/g, '') })} /></label>
                <label className="fld">Marks per question<input inputMode="decimal" value={form.marksPerQuestion} onChange={(e) => setForm({ ...form, marksPerQuestion: e.target.value.replace(/[^\d.]/g, '') })} /></label>
              </div>
              <div className="seg inline mb">
                <button type="button" className={form.pick === 'random' ? 'on' : ''} onClick={() => setForm({ ...form, pick: 'random' })}>Random from chapters</button>
                <button type="button" className={form.pick === 'manual' ? 'on' : ''} onClick={() => setForm({ ...form, pick: 'manual' })}>Pick questions</button>
              </div>
              {!form.course && <p className="note">Choose the course to see its questions.</p>}
              {form.course && !chapters.length && <p className="note">No questions for this course yet. Add them in Question bank first.</p>}
              {form.course && chapters.length > 0 && form.pick === 'random' && (
                <>
                  <fieldset className="checks">
                    <legend>Chapters (none ticked = all)</legend>
                    {chapters.map((c) => (
                      <label key={c.chapter}><input type="checkbox" checked={form.chapters.includes(c.chapter)} onChange={() => toggle('chapters', c.chapter)} /> {c.chapter} ({c.count})</label>
                    ))}
                  </fieldset>
                  <label className="fld inline-fld">Number of questions<input inputMode="numeric" value={form.count} onChange={(e) => setForm({ ...form, count: e.target.value.replace(/\D/g, '') })} /></label>
                  <p className="note">{available} questions available. Each student gets the same questions in a different order.</p>
                </>
              )}
              {form.course && bank.length > 0 && form.pick === 'manual' && (
                <div className="pick-list">
                  <p className="note">{form.questionIds.length} selected</p>
                  {bank.map((q) => (
                    <label key={q._id} className="pick">
                      <input type="checkbox" checked={form.questionIds.includes(q._id)} onChange={() => toggle('questionIds', q._id)} />
                      <span><small>{q.chapter}</small>{q.text}</span>
                    </label>
                  ))}
                </div>
              )}
            </>
          ) : (
            <fieldset className="checks tasks">
              <legend>Tasks (students see these during the test)</legend>
              {form.tasks.map((t, i) => (
                <div className="task-row" key={i}>
                  <b>{i + 1}.</b>
                  <input value={t.text} onChange={(e) => setForm({ ...form, tasks: form.tasks.map((x, k) => (k === i ? { ...x, text: e.target.value } : x)) })} placeholder="e.g. Create a 3×4 table with a heading row" />
                  <input className="marks-input" inputMode="decimal" value={t.marks} onChange={(e) => setForm({ ...form, tasks: form.tasks.map((x, k) => (k === i ? { ...x, marks: e.target.value.replace(/[^\d.]/g, '') } : x)) })} aria-label="Marks" />
                  <span className="note">marks</span>
                  {form.tasks.length > 1 && <button type="button" className="ghost small" onClick={() => setForm({ ...form, tasks: form.tasks.filter((_, k) => k !== i) })}>Remove</button>}
                </div>
              ))}
              <button type="button" className="ghost small" onClick={() => setForm({ ...form, tasks: [...form.tasks, { text: '', marks: '5' }] })}>+ Add task</button>
            </fieldset>
          )}
          <label className="fld">Instructions for students<input value={form.instructions} onChange={set('instructions')} placeholder="e.g. Do not close the browser. Save your file on the Desktop." /></label>
          <div className="row">
            <button>Create test</button>
            <button type="button" className="ghost" onClick={() => setShow(false)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="card table-card">
        <table className="stack">
          <thead><tr><th>Test</th><th>Batches</th><th>Window</th><th>Status</th><th>Done</th><th></th></tr></thead>
          <tbody>
            {(tests || []).map((t) => (
              <tr key={t._id}>
                <td data-l="Test"><b>{t.title}</b><small>{t.kind === 'mcq' ? `MCQ · ${t.durationMin} min` : 'Practical'} · {t.totalMarks} marks</small></td>
                <td data-l="Batches">{t.batches.map((b) => b.name).join(', ')}</td>
                <td data-l="Window">{fmtDateTime(t.startAt)}<small>to {fmtDateTime(t.endAt)}</small></td>
                <td data-l="Status"><span className={`badge ${STATUS[t.status][0]}`}>{STATUS[t.status][1]}</span></td>
                <td data-l="Done">{t.done}{t.kind === 'mcq' && t.started > t.done ? <small>{t.started - t.done} in progress</small> : ''}</td>
                <td data-l=""><Link className="btn small" to={`/staff/online-tests/${t._id}`}>{t.kind === 'practical' ? 'Mark / results' : 'Results'}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
        {tests && !tests.length && <p className="note pad">No online tests yet.</p>}
      </div>
    </section>
  );
}
