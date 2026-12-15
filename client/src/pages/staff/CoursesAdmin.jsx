import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';

const EMPTY = { name: '', duration: '', fee: '', description: '' };

// Owner/admin: edit course names, durations, fees and descriptions shown on the website
export default function CoursesAdmin() {
  const [courses, setCourses] = useState([]);
  const [edits, setEdits] = useState({});
  const [form, setForm] = useState(EMPTY);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = () => api.get('/courses').then((r) => setCourses(r.data.courses)).catch((err) => setError(errMsg(err)));
  useEffect(() => {
    load();
  }, []);

  const value = (c, k) => (edits[c._id]?.[k] !== undefined ? edits[c._id][k] : c[k] ?? '');
  const change = (c, k, v) => setEdits({ ...edits, [c._id]: { ...edits[c._id], [k]: v } });

  const save = async (c) => {
    setError('');
    try {
      await api.patch(`/courses/${c._id}`, edits[c._id] || {});
      setEdits({ ...edits, [c._id]: undefined });
      setMsg(`Saved ${c.name}.`);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const add = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/courses', form);
      setForm(EMPTY);
      setMsg('Course added.');
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <section>
      <h1>Courses & fees</h1>
      <p className="lede">
        These show on the website. A course fee is the default total fee for new admissions. Changing it does not change fees already set for admitted students.
      </p>
      {msg && <p className="okmsg">{msg}</p>}
      {error && <p className="err">{error}</p>}

      <div className="grid mb">
        {courses.map((c) => (
          <article key={c._id} className={`card form ${value(c, 'active') ? '' : 'muted'}`}>
            <label className="fld">Name<input value={value(c, 'name')} onChange={(e) => change(c, 'name', e.target.value)} /></label>
            <div className="form-grid">
              <label className="fld">Duration<input value={value(c, 'duration')} onChange={(e) => change(c, 'duration', e.target.value)} placeholder="e.g. 3 months" /></label>
              <label className="fld">Fee (₹)<input inputMode="numeric" value={value(c, 'fee')} onChange={(e) => change(c, 'fee', e.target.value.replace(/\D/g, ''))} /></label>
            </div>
            <label className="fld">Description<textarea rows={2} value={value(c, 'description')} onChange={(e) => change(c, 'description', e.target.value)} /></label>
            <label className="check">
              <input type="checkbox" checked={Boolean(value(c, 'active'))} onChange={(e) => change(c, 'active', e.target.checked)} /> Show on website
            </label>
            <button type="button" disabled={!edits[c._id]} onClick={() => save(c)}>Save</button>
          </article>
        ))}
      </div>

      <form className="card form" onSubmit={add} noValidate>
        <h2>Add a course</h2>
        <div className="form-grid">
          <label className="fld">Name *<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="fld">Duration<input value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} /></label>
          <label className="fld">Fee (₹)<input inputMode="numeric" value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value.replace(/\D/g, '') })} /></label>
        </div>
        <label className="fld">Description<textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
        <button>Add course</button>
      </form>
    </section>
  );
}
