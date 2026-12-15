import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { todayIST } from '../../utils/money.js';
import { dayLabel, monthLabel } from '../../utils/dates.js';

const LABEL = { P: 'Present', A: 'Absent', L: 'Leave' };
const BADGE = { P: 'approved', A: 'rejected', L: 'pending' };

export default function StudentAttendance() {
  const [month, setMonth] = useState(todayIST().slice(0, 7));
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/student/attendance', { params: { month } }).then((r) => setData(r.data)).catch((err) => setError(errMsg(err)));
  }, [month]);

  if (error) return <p className="err">{error}</p>;
  if (!data) return <p className="note">Loading…</p>;
  const pct = (p) => (p === null ? '—' : `${p}%`);

  return (
    <section>
      <h1>My attendance</h1>
      <p className="lede">Try to keep your attendance above 75%.</p>
      <div className="pstats">
        <div className={`tile ${data.overall.percent !== null && data.overall.percent < 75 ? 'alert' : ''}`}><b>{pct(data.overall.percent)}</b><span>overall attendance</span></div>
        <div className="tile"><b>{data.overall.P}</b><span>days present</span></div>
        <div className="tile"><b>{data.overall.A}</b><span>days absent</span></div>
        <div className="tile"><b>{data.overall.L}</b><span>days on leave</span></div>
      </div>
      <div className="row mb">
        <label className="fld inline-fld">Month<input type="month" max={todayIST().slice(0, 7)} value={month} onChange={(e) => setMonth(e.target.value)} /></label>
        <span className="note">{monthLabel(data.month)}: {pct(data.monthSummary.percent)}</span>
      </div>
      <div className="card table-card">
        <table>
          <tbody>
            {data.days.map((d) => (
              <tr key={d.date}>
                <td>{dayLabel(d.date)}</td>
                <td><span className={`badge ${BADGE[d.status]}`}>{LABEL[d.status]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data.days.length && <p className="note pad">No attendance marked this month yet.</p>}
      </div>
    </section>
  );
}
