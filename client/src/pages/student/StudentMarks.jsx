import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { dayLabel } from '../../utils/dates.js';

export default function StudentMarks() {
  const [tests, setTests] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/student/marks').then((r) => setTests(r.data.tests)).catch((err) => setError(errMsg(err)));
  }, []);

  if (error) return <p className="err">{error}</p>;
  if (!tests) return <p className="note">Loading…</p>;

  const scored = tests.filter((t) => !t.absent && typeof t.marks === 'number');
  const avgPct = scored.length ? Math.round(scored.reduce((s, t) => s + (100 * t.marks) / t.maxMarks, 0) / scored.length) : null;

  return (
    <section>
      <h1>My test marks</h1>
      <p className="lede">Saturday test results. Compare with the class average to see where to improve.</p>
      <div className="pstats">
        <div className="tile"><b>{tests.length}</b><span>tests</span></div>
        <div className="tile"><b>{avgPct === null ? '—' : `${avgPct}%`}</b><span>my average</span></div>
      </div>
      <div className="card table-card">
        <table className="stack">
          <thead><tr><th>Date</th><th>Test</th><th>My marks</th><th>Class average</th><th>Highest</th><th>Rank</th></tr></thead>
          <tbody>
            {tests.map((t) => (
              <tr key={t._id}>
                <td data-l="Date">{dayLabel(t.date)}</td>
                <td data-l="Test"><b>{t.title}</b></td>
                <td data-l="My marks">{t.absent ? <span className="badge rejected">Absent</span> : <b>{t.marks} / {t.maxMarks}</b>}</td>
                <td data-l="Class average">{t.average ?? '—'}</td>
                <td data-l="Highest">{t.highest ?? '—'}</td>
                <td data-l="Rank">{t.rank ? `${t.rank} of ${t.outOf}` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!tests.length && <p className="note pad">No test marks yet.</p>}
      </div>
    </section>
  );
}
