import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api';
import useBatches from '../../components/useBatches.js';
import { useCourses } from '../../components/CourseList.jsx';
import { todayIST } from '../../utils/money.js';
import { addDays, weekday, dayLabel } from '../../utils/dates.js';

// Default test date: this Saturday (or today if it is Saturday)
const nextSaturday = () => {
  const t = todayIST();
  return addDays(t, (6 - weekday(t) + 7) % 7);
};

export default function Tests() {
  const batches = useBatches();
  const { courses } = useCourses();
  const [tests, setTests] = useState(null);
  const [batchFilter, setBatchFilter] = useState('');
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ title: '', batch: '', course: '', date: nextSaturday(), maxMarks: '20' });
  const [error, setError] = useState('');

  const load = () =>
    api
      .get('/tests', { params: { batch: batchFilter || undefined } })
      .then((r) => setTests(r.data.tests))
      .catch((err) => setError(errMsg(err)));

  useEffect(() => {
    load();
  }, [batchFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const create = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/tests', { ...form, course: form.course || undefined });
      setShow(false);
      setForm({ ...form, title: '' });
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <section>
      <div className="row between">
        <h1>Tests & marks</h1>
        {!show && <button onClick={() => setShow(true)}>+ New test</button>}
      </div>
      <p className="lede">Create the Saturday test for a batch, then enter marks. Students see their marks, the class average and their rank.</p>
      {error && <p className="err">{error}</p>}

      {show && (
        <form className="card form mb" onSubmit={create} noValidate>
          <h2>New test</h2>
          <div className="form-grid">
            <label className="fld">Test name *<input value={form.title} onChange={set('title')} placeholder="e.g. Week 3 – MS Word" /></label>
            <label className="fld">Batch *
              <select value={form.batch} onChange={set('batch')}>
                <option value="">Choose batch</option>
                {(batches || []).map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
              </select>
            </label>
            <label className="fld">Only for course
              <select value={form.course} onChange={set('course')}>
                <option value="">All students in the batch</option>
                {courses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </label>
            <label className="fld">Date<input type="date" value={form.date} onChange={set('date')} /></label>
            <label className="fld">Maximum marks *<input inputMode="numeric" value={form.maxMarks} onChange={(e) => setForm({ ...form, maxMarks: e.target.value.replace(/\D/g, '') })} /></label>
          </div>
          <div className="row">
            <button>Create test</button>
            <button type="button" className="ghost" onClick={() => setShow(false)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="toolbar">
        <label className="fld inline-fld">Batch
          <select value={batchFilter} onChange={(e) => setBatchFilter(e.target.value)}>
            <option value="">All my batches</option>
            {(batches || []).map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
          </select>
        </label>
      </div>

      <div className="card table-card">
        <table className="stack">
          <thead><tr><th>Date</th><th>Test</th><th>Batch</th><th>Max</th><th>Marks entered</th><th>Average</th><th></th></tr></thead>
          <tbody>
            {(tests || []).map((t) => (
              <tr key={t._id}>
                <td data-l="Date">{dayLabel(t.date)}</td>
                <td data-l="Test"><b>{t.title}</b>{t.course && <small>{t.course.name} only</small>}</td>
                <td data-l="Batch">{t.batch?.name}</td>
                <td data-l="Max">{t.maxMarks}</td>
                <td data-l="Marks entered">{t.stats.entered}</td>
                <td data-l="Average">{t.stats.average ?? '—'}</td>
                <td data-l=""><Link className="btn small" to={`/staff/tests/${t._id}`}>{t.stats.entered ? 'Edit marks' : 'Enter marks'}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
        {tests && !tests.length && <p className="note pad">No tests yet. Create the first one.</p>}
      </div>
    </section>
  );
}
