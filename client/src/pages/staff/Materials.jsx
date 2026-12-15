import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { useAuth, isApprover } from '../../context/AuthContext.jsx';
import useBatches from '../../components/useBatches.js';
import { embedUrl, TYPE_LABEL } from '../../utils/media.js';
import { fmtShort } from '../../utils/format.js';

const EMPTY = { title: '', type: 'video', url: '', chapter: '', order: '', description: '', batches: [] };

export default function Materials() {
  const { account } = useAuth();
  const approver = isApprover(account);
  const batches = useBatches();
  const [list, setList] = useState(null);
  const [filter, setFilter] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null); // null | 'new' | material id
  const [who, setWho] = useState(null); // { id, students }
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = () =>
    api
      .get('/materials', { params: { batch: filter || undefined } })
      .then((r) => setList(r.data.materials))
      .catch((err) => setError(errMsg(err)));

  useEffect(() => {
    load();
  }, [filter]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const toggleBatch = (id) =>
    setForm((f) => ({ ...f, batches: f.batches.includes(id) ? f.batches.filter((b) => b !== id) : [...f.batches, id] }));

  const startEdit = (m) => {
    setMsg('');
    setError('');
    setEditing(m ? m._id : 'new');
    setForm(
      m
        ? { title: m.title, type: m.type, url: m.url, chapter: m.chapter || '', order: String(m.order || ''), description: m.description || '', batches: m.batches.map((b) => b._id) }
        : EMPTY
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const save = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.batches.length) return setError('Choose at least one batch.');
    try {
      if (editing === 'new') await api.post('/materials', form);
      else await api.patch(`/materials/${editing}`, form);
      setMsg(editing === 'new' ? 'Material added. Students in the chosen batches can see it now.' : 'Material updated.');
      setEditing(null);
      setForm(EMPTY);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const toggleActive = async (m) => {
    try {
      await api.patch(`/materials/${m._id}`, { active: !m.active });
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const remove = async (m) => {
    if (!window.confirm(`Delete "${m.title}"? Students' progress for it will also be removed.`)) return;
    try {
      await api.delete(`/materials/${m._id}`);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const showWho = async (m) => {
    if (who?.id === m._id) return setWho(null);
    try {
      const { data } = await api.get(`/materials/${m._id}/progress`);
      setWho({ id: m._id, students: data.students });
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const canEdit = (m) => approver || m.createdBy?._id === account.id;
  const chapters = [...new Set((list || []).map((m) => m.chapter || 'General'))];
  const preview = form.url && embedUrl(form.url);

  return (
    <section>
      <div className="row between">
        <h1>Study material</h1>
        {!editing && <button onClick={() => startEdit(null)}>+ Add material</button>}
      </div>
      <p className="lede">
        Share notes and video lectures with your batches. Upload videos to YouTube as <b>Unlisted</b> and PDFs to Google Drive (sharing: “Anyone with the link”), then paste the link here.
      </p>
      {msg && <p className="okmsg">{msg}</p>}
      {error && <p className="err">{error}</p>}

      {editing && (
        <form className="card form mb" onSubmit={save} noValidate>
          <h2>{editing === 'new' ? 'Add material' : 'Edit material'}</h2>
          <div className="form-grid">
            <label className="fld">Title *<input value={form.title} onChange={set('title')} placeholder="e.g. MS Word – Page Layout (video)" /></label>
            <label className="fld">Type *
              <select value={form.type} onChange={set('type')}>
                <option value="video">Video lecture (YouTube)</option>
                <option value="pdf">PDF notes (Google Drive)</option>
                <option value="link">Other link</option>
              </select>
            </label>
            <label className="fld">Chapter<input value={form.chapter} onChange={set('chapter')} placeholder="e.g. MS Word" /></label>
            <label className="fld">Order in chapter<input inputMode="numeric" value={form.order} onChange={(e) => setForm({ ...form, order: e.target.value.replace(/\D/g, '') })} placeholder="1, 2, 3…" /></label>
          </div>
          <label className="fld">Link *<input value={form.url} onChange={set('url')} placeholder="https://youtu.be/…  or  https://drive.google.com/file/d/…" /></label>
          {form.url && (
            <p className="note">
              {preview ? '✓ This link will play inside the portal.' : 'This link will open in a new tab for students.'}
            </p>
          )}
          <label className="fld">Description<textarea rows={2} value={form.description} onChange={set('description')} placeholder="What students will learn, homework…" /></label>
          <fieldset className="checks">
            <legend>Share with batches *</legend>
            {(batches || []).map((b) => (
              <label key={b._id}>
                <input type="checkbox" checked={form.batches.includes(b._id)} onChange={() => toggleBatch(b._id)} /> {b.name}
              </label>
            ))}
            {batches && !batches.length && <span className="note">You have no batches yet.</span>}
          </fieldset>
          <div className="row">
            <button>{editing === 'new' ? 'Add material' : 'Save changes'}</button>
            <button type="button" className="ghost" onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="toolbar">
        <label className="fld inline-fld">Batch
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All my batches</option>
            {(batches || []).map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
          </select>
        </label>
      </div>

      {list && !list.length && <div className="card"><p>No material yet. Click “+ Add material”.</p></div>}

      {chapters.map((ch) => (
        <div key={ch} className="mb">
          <h2>{ch}</h2>
          <div className="grid">
            {list.filter((m) => (m.chapter || 'General') === ch).map((m) => (
              <article key={m._id} className={`card material ${m.active ? '' : 'muted'}`}>
                <span className={`tag type-${m.type}`}>{TYPE_LABEL[m.type]}</span>
                <h3>{m.title}</h3>
                {m.description && <p className="note">{m.description}</p>}
                <p className="note">For: {m.batches.map((b) => b.name).join(', ')} · by {m.createdBy?.name}, {fmtShort(m.createdAt)}</p>
                <div className="progress" aria-label="Students completed">
                  <i style={{ width: `${m.students ? (100 * m.completed) / m.students : 0}%` }} />
                </div>
                <p className="note">
                  <b>{m.completed}</b> of {m.students} completed · {m.opened} opened{m.active ? '' : ' · hidden from students'}
                </p>
                <div className="row">
                  <a className="btn ghost small" href={m.url} target="_blank" rel="noreferrer">Open</a>
                  <button className="ghost small" onClick={() => showWho(m)}>{who?.id === m._id ? 'Hide list' : 'Who watched'}</button>
                  {canEdit(m) && (
                    <>
                      <button className="ghost small" onClick={() => startEdit(m)}>Edit</button>
                      <button className="ghost small" onClick={() => toggleActive(m)}>{m.active ? 'Hide' : 'Show'}</button>
                      <button className="ghost small" onClick={() => remove(m)}>Delete</button>
                    </>
                  )}
                </div>
                {who?.id === m._id && (
                  <ul className="who">
                    {who.students.map((s) => (
                      <li key={s._id}>
                        <span>{s.name} <small>{s.batch}</small></span>
                        <span className={`badge ${s.completedAt ? 'approved' : s.openedAt ? 'pending' : 'rejected'}`}>
                          {s.completedAt ? 'Completed' : s.openedAt ? 'Opened' : 'Not opened'}
                        </span>
                      </li>
                    ))}
                    {!who.students.length && <li className="note">No students in these batches.</li>}
                  </ul>
                )}
              </article>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
