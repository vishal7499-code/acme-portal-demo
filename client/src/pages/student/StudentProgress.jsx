import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { fmtShort } from '../../utils/format.js';

export default function StudentProgress() {
  const [summary, setSummary] = useState(null);
  const [results, setResults] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/student/summary'), api.get('/student/results')])
      .then(([s, r]) => {
        setSummary(s.data);
        setResults(r.data.results);
      })
      .catch((err) => setError(errMsg(err)));
  }, []);

  if (error) return <p className="err">{error}</p>;
  if (!summary) return <p className="note">Loading your progress…</p>;

  const typing = results.filter((r) => r.kind === 'typing').slice(0, 10).reverse();
  const max = Math.max(1, ...typing.map((r) => r.wpm));

  return (
    <section>
      <h1>My progress</h1>
      <p className="lede">Saved to your account, so you can see it on any computer.</p>
      <div className="pstats">
        <div className="tile"><b>{summary.tests}</b><span>typing tests</span></div>
        <div className="tile"><b>{summary.bestWpm}</b><span>best WPM</span></div>
        <div className="tile"><b>{summary.avgAccuracy}%</b><span>average accuracy</span></div>
      </div>
      <div className="card">
        <h2>Typing speed, last 10 tests</h2>
        {typing.length ? (
          typing.map((r) => (
            <div className="pbar" key={r._id}>
              <span>{fmtShort(r.createdAt)}</span>
              <i style={{ width: `${Math.max(2, (70 * r.wpm) / max)}%` }} />
              <b>{r.wpm} WPM</b>
            </div>
          ))
        ) : (
          <p className="note">No tests yet. Finish one in Typing practice.</p>
        )}
      </div>
    </section>
  );
}
