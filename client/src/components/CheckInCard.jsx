import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api';
import { fmtTime, STAFF_STATUS_LABEL } from '../utils/format.js';

// Staff dashboard card: check in / check out for today
export default function CheckInCard({ today, sunday, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const act = async (path) => {
    setBusy(true);
    setError('');
    try {
      await api.post(`/staff-attendance/${path}`);
      onChange();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  let body;
  if (sunday) body = <p>Sunday holiday. Enjoy your day off!</p>;
  else if (today?.status === 'L') body = <p>You are on approved leave today.</p>;
  else if (!today?.inTime)
    body = (
      <>
        <p>You haven't checked in today.</p>
        <button onClick={() => act('check-in')} disabled={busy}>Check in now</button>
      </>
    );
  else
    body = (
      <>
        <p>
          Checked in at <b>{fmtTime(today.inTime)}</b>
          {today.outTime ? <> · checked out at <b>{fmtTime(today.outTime)}</b></> : ''}
          {today.status !== 'P' ? ` · ${STAFF_STATUS_LABEL[today.status]}` : ''}
        </p>
        {!today.outTime && <button className="ghost" onClick={() => act('check-out')} disabled={busy}>Check out</button>}
      </>
    );

  return (
    <div className={`card checkin mb ${!sunday && !today?.inTime && today?.status !== 'L' ? 'alert' : ''}`}>
      <div className="row between">
        <b>My attendance today</b>
        <Link to="/staff/me">My attendance & leave →</Link>
      </div>
      <div className="row">{body}</div>
      {error && <p className="err">{error}</p>}
    </div>
  );
}
