import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { useCourses } from '../../components/CourseList.jsx';
import { fmtShort } from '../../utils/format.js';

const STATUSES = ['new', 'contacted', 'demo-done', 'joined', 'closed'];
const LABEL = { new: 'New', contacted: 'Contacted', 'demo-done': 'Demo done', joined: 'Joined', closed: 'Closed' };
const EMPTY = { name: '', mobile: '', course: '', type: 'enquiry', preferredDate: '', message: '' };

export default function Enquiries() {
  const [params, setParams] = useSearchParams();
  const { courses } = useCourses();
  const [list, setList] = useState([]);
  const [filter, setFilter] = useState('');
  const [showAdd, setShowAdd] = useState(params.get('add') === '1');
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');

  const load = () =>
    api
      .get('/enquiries', { params: { status: filter || undefined } })
      .then((r) => setList(r.data.enquiries))
      .catch((err) => setError(errMsg(err)));

  useEffect(() => {
    load();
  }, [filter]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => setForm({ ...form, [k]: k === 'mobile' ? e.target.value.replace(/\D/g, '') : e.target.value });

  const add = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/enquiries', form);
      setForm(EMPTY);
      setShowAdd(false);
      setParams({});
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const update = async (id, body) => {
    try {
      await api.patch(`/enquiries/${id}`, body);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <section>
      <div className="row between">
        <h1>Enquiries</h1>
        {!showAdd && <button onClick={() => setShowAdd(true)}>+ Add enquiry</button>}
      </div>
      <p className="lede">Website enquiries and demo bookings arrive here automatically. Add walk-in and phone enquiries too.</p>
      {error && <p className="err">{error}</p>}

      {showAdd && (
        <form className="card form mb" onSubmit={add} noValidate>
          <h2>Walk-in / phone enquiry</h2>
          <div className="form-grid">
            <label className="fld">Name *<input value={form.name} onChange={set('name')} /></label>
            <label className="fld">Mobile *<input inputMode="numeric" maxLength={10} value={form.mobile} onChange={set('mobile')} /></label>
            <label className="fld">
              Course
              <select value={form.course} onChange={set('course')}>
                <option value="">Not sure yet</option>
                {courses.map((c) => <option key={c._id}>{c.name}</option>)}
              </select>
            </label>
            <label className="fld">
              Type
              <select value={form.type} onChange={set('type')}>
                <option value="enquiry">Enquiry</option>
                <option value="demo">Demo class</option>
              </select>
            </label>
            {form.type === 'demo' && <label className="fld">Demo date<input type="date" value={form.preferredDate} onChange={set('preferredDate')} /></label>}
          </div>
          <label className="fld">Note<input value={form.message} onChange={set('message')} /></label>
          <div className="row">
            <button>Save enquiry</button>
            <button type="button" className="ghost" onClick={() => { setShowAdd(false); setParams({}); }}>Cancel</button>
          </div>
        </form>
      )}

      <div className="toolbar">
        <div className="seg inline">
          <button type="button" className={filter === '' ? 'on' : ''} onClick={() => setFilter('')}>All</button>
          {STATUSES.map((s) => (
            <button key={s} type="button" className={filter === s ? 'on' : ''} onClick={() => setFilter(s)}>{LABEL[s]}</button>
          ))}
        </div>
      </div>

      <div className="card table-card">
        <table className="stack">
          <thead>
            <tr><th>Date</th><th>Name</th><th>Mobile</th><th>Course</th><th>Type</th><th>Message</th><th>Status</th></tr>
          </thead>
          <tbody>
            {list.map((e) => (
              <tr key={e._id}>
                <td data-l="Date">{fmtShort(e.createdAt)}<small>{e.source === 'website' ? 'Website' : e.source === 'chatbot' ? 'Chatbot' : e.createdBy?.name}</small></td>
                <td data-l="Name"><b>{e.name}</b></td>
                <td data-l="Mobile">
                  <a href={`tel:+91${e.mobile}`}>{e.mobile}</a>
                  <small><a href={`https://wa.me/91${e.mobile}`} target="_blank" rel="noreferrer">WhatsApp</a></small>
                </td>
                <td data-l="Course">{e.course || '—'}</td>
                <td data-l="Type">{e.type === 'demo' ? `Demo${e.preferredDate ? ' · ' + fmtShort(e.preferredDate) : ''}` : 'Enquiry'}</td>
                <td data-l="Message">{e.message || '—'}</td>
                <td data-l="Status">
                  <select value={e.status} onChange={(ev) => update(e._id, { status: ev.target.value })} aria-label="Status">
                    {STATUSES.map((s) => <option key={s} value={s}>{LABEL[s]}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <p className="note pad">No enquiries here.</p>}
      </div>
    </section>
  );
}
