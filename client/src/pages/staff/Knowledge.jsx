import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { fmtDateTime } from '../../utils/format.js';

const EMPTY = { title: '', text: '' };

// Owner/admin: what the "Ask ACME" chatbot knows, and questions it could not answer
export default function Knowledge() {
  const [tab, setTab] = useState('items');
  const [items, setItems] = useState([]);
  const [logs, setLogs] = useState([]);
  const [asked, setAsked] = useState(0);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null); // id of the item being edited
  const [fromLog, setFromLog] = useState(null); // unanswered question being answered
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [tryQ, setTryQ] = useState('');
  const [tryA, setTryA] = useState(null);

  const load = () =>
    Promise.all([api.get('/knowledge'), api.get('/knowledge/unanswered')])
      .then(([k, u]) => {
        setItems(k.data.items);
        setLogs(u.data.logs);
        setAsked(u.data.askedLast30Days);
      })
      .catch((err) => setError(errMsg(err)));

  useEffect(() => {
    load();
  }, []);

  const run = async (fn, okText) => {
    setError('');
    setMsg('');
    setBusy(true);
    try {
      await fn();
      if (okText) setMsg(okText);
      await load();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const save = (e) => {
    e.preventDefault();
    run(async () => {
      if (editing) await api.patch(`/knowledge/${editing}`, form);
      else await api.post('/knowledge', form);
      if (fromLog) await api.patch(`/knowledge/unanswered/${fromLog}`);
      setForm(EMPTY);
      setEditing(null);
      setFromLog(null);
    }, editing ? 'Saved. The chatbot uses the new text now.' : 'Added. The chatbot can use it now.');
  };

  const startEdit = (it) => {
    setTab('items');
    setEditing(it._id);
    setFromLog(null);
    setForm({ title: it.title, text: it.text });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const answerLog = (log) => {
    setTab('items');
    setEditing(null);
    setFromLog(log._id);
    setForm({ title: log.question, text: '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const tryIt = async (e) => {
    e.preventDefault();
    setTryA(null);
    setError('');
    setBusy(true);
    try {
      setTryA((await api.post('/knowledge/try', { question: tryQ })).data);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const manual = items.filter((i) => i.source === 'manual');
  const courses = items.filter((i) => i.source === 'course');

  const Item = ({ it }) => (
    <article className={`card kb-item ${it.active ? '' : 'muted'}`}>
      <div className="row between">
        <b>{it.title}</b>
        <span className={`badge ${it.active ? 'approved' : ''}`}>{it.active ? 'On' : 'Off'}</span>
      </div>
      <p>{it.text}</p>
      <div className="row">
        {it.source === 'manual' && <button type="button" className="ghost small" onClick={() => startEdit(it)}>Edit</button>}
        <button type="button" className="ghost small" disabled={busy} onClick={() => run(() => api.patch(`/knowledge/${it._id}`, { active: !it.active }))}>
          {it.active ? 'Turn off' : 'Turn on'}
        </button>
        <small>{it.updatedBy?.name ? `Updated by ${it.updatedBy.name}, ` : ''}{fmtDateTime(it.updatedAt)}</small>
      </div>
    </article>
  );

  return (
    <section>
      <h1>AI Knowledge</h1>
      <p className="lede">
        The <b>Ask ACME</b> chat on the website answers only from this information. Write facts in simple words. Do not add student names or phone numbers.
      </p>
      {msg && <p className="okmsg">{msg}</p>}
      {error && <p className="err">{error}</p>}

      <div className="seg">
        <button type="button" className={tab === 'items' ? 'on' : ''} onClick={() => setTab('items')}>Knowledge ({items.length})</button>
        <button type="button" className={tab === 'logs' ? 'on' : ''} onClick={() => setTab('logs')}>Not answered ({logs.length})</button>
        <button type="button" className={tab === 'try' ? 'on' : ''} onClick={() => setTab('try')}>Try it</button>
      </div>

      {tab === 'items' && (
        <>
          <form className="card form mb" onSubmit={save} noValidate>
            <h2>{editing ? 'Edit information' : fromLog ? 'Answer this question' : 'Add information'}</h2>
            <label className="fld">
              Title or question
              <input value={form.title} maxLength={150} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Documents needed for admission" />
            </label>
            <label className="fld">
              Answer
              <textarea rows={4} value={form.text} maxLength={1500} onChange={(e) => setForm({ ...form, text: e.target.value })} placeholder="e.g. Bring 2 passport photos, Aadhaar card copy and last marksheet copy." />
              <small>{form.text.length}/1500</small>
            </label>
            <div className="row">
              <button disabled={busy}>{busy ? 'Saving…' : editing ? 'Save' : 'Add'}</button>
              {(editing || fromLog) && (
                <button type="button" className="ghost" onClick={() => { setEditing(null); setFromLog(null); setForm(EMPTY); }}>
                  Cancel
                </button>
              )}
            </div>
          </form>

          <h2>Institute information ({manual.length})</h2>
          <div className="grid mb">{manual.map((it) => <Item key={it._id} it={it} />)}</div>

          <div className="row between">
            <h2>Courses ({courses.length})</h2>
            <button type="button" className="ghost small" disabled={busy} onClick={() => run(async () => {
              const { data } = await api.post('/knowledge/sync-courses');
              setMsg(`Courses checked: ${data.courses}. Updated: ${data.updated}.`);
            })}>
              Update from courses
            </button>
          </div>
          <p className="lede">Made from <b>Courses &amp; fees</b>. After changing a fee or duration there, press <b>Update from courses</b>.</p>
          <div className="grid">{courses.map((it) => <Item key={it._id} it={it} />)}</div>
        </>
      )}

      {tab === 'logs' && (
        <>
          <p className="lede">
            Visitors asked <b>{asked}</b> questions in the last 30 days. These are the ones the chatbot could not answer. Add an answer, or dismiss questions that do not need one.
          </p>
          {logs.length === 0 ? (
            <p className="card">Nothing here. 🎉</p>
          ) : (
            <div className="list card">
              {logs.map((l) => (
                <div key={l._id} className="row between kb-log">
                  <div>
                    <b>{l.question}</b>
                    <small>{fmtDateTime(l.createdAt)}</small>
                  </div>
                  <div className="row">
                    <button type="button" className="small" onClick={() => answerLog(l)}>Add answer</button>
                    <button type="button" className="ghost small" disabled={busy} onClick={() => run(() => api.patch(`/knowledge/unanswered/${l._id}`))}>Dismiss</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'try' && (
        <form className="card form" onSubmit={tryIt} noValidate>
          <label className="fld">
            Ask a question as a visitor would
            <input value={tryQ} maxLength={300} onChange={(e) => setTryQ(e.target.value)} placeholder="e.g. Tally course kitne mahine ka hai?" />
          </label>
          <button disabled={busy || tryQ.trim().length < 2}>{busy ? 'Thinking…' : 'Ask'}</button>
          {tryA && (
            <div className="kb-try">
              <p>{tryA.answer}</p>
              <div className="row">
                <span className={`badge ${tryA.found ? 'approved' : 'rejected'}`}>{tryA.found ? 'Answered' : 'Not in knowledge'}</span>
                <small>Best match: {Math.round(tryA.topScore * 100)}%</small>
              </div>
            </div>
          )}
        </form>
      )}
    </section>
  );
}
