import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { embedUrl, TYPE_LABEL } from '../../utils/media.js';

export default function StudentMaterials() {
  const [list, setList] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/student/materials').then((r) => setList(r.data.materials)).catch((err) => setError(errMsg(err)));
  }, []);

  if (error) return <p className="err">{error}</p>;
  if (!list) return <p className="note">Loading…</p>;

  const patch = (id, change) => setList((l) => l.map((m) => (m._id === id ? { ...m, ...change } : m)));

  const open = (m) => {
    setOpenId(openId === m._id ? null : m._id);
    if (!m.opened) {
      patch(m._id, { opened: true });
      api.post(`/student/materials/${m._id}/open`).catch(() => {});
    }
  };

  const toggleDone = async (m) => {
    patch(m._id, { completed: !m.completed, opened: true });
    try {
      await api.post(`/student/materials/${m._id}/complete`, { done: !m.completed });
    } catch (err) {
      patch(m._id, { completed: m.completed });
      setError(errMsg(err));
    }
  };

  const done = list.filter((m) => m.completed).length;
  const pct = list.length ? Math.round((100 * done) / list.length) : 0;
  const chapters = [...new Set(list.map((m) => m.chapter || 'General'))];

  return (
    <section>
      <h1>Study material</h1>
      <p className="lede">Notes and video lectures from your teachers. Tick “Completed” when you finish each one.</p>

      <div className="card mb">
        <div className="row between"><b>My progress</b><b>{done} of {list.length} completed</b></div>
        <div className="progress big"><i style={{ width: `${pct}%` }} /></div>
      </div>

      {!list.length && <div className="card"><p>No material yet. Your teacher will add notes and videos here.</p></div>}

      {chapters.map((ch) => (
        <div key={ch} className="mb">
          <h2>{ch}</h2>
          {list.filter((m) => (m.chapter || 'General') === ch).map((m) => {
            const embed = embedUrl(m.url);
            const isOpen = openId === m._id;
            return (
              <article key={m._id} className={`card material-row ${m.completed ? 'done' : ''}`}>
                <div className="row between">
                  <div>
                    <span className={`tag type-${m.type}`}>{TYPE_LABEL[m.type]}</span>
                    <h3>{m.completed ? '✓ ' : ''}{m.title}</h3>
                    {m.description && <p className="note">{m.description}</p>}
                  </div>
                  <div className="row">
                    {embed ? (
                      <button className={isOpen ? 'ghost' : ''} onClick={() => open(m)}>{isOpen ? 'Close' : m.type === 'video' ? '▶ Watch' : 'Open'}</button>
                    ) : (
                      <a className="btn" href={m.url} target="_blank" rel="noreferrer" onClick={() => open(m)}>Open link</a>
                    )}
                    <button className="ghost" onClick={() => toggleDone(m)} aria-pressed={m.completed}>
                      {m.completed ? 'Completed ✓' : 'Mark completed'}
                    </button>
                  </div>
                </div>
                {isOpen && embed && (
                  <div className={`viewer ${m.type === 'video' ? 'video' : 'doc'}`}>
                    <iframe
                      src={embed}
                      title={m.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ))}
    </section>
  );
}
