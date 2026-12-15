import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { useAuth, isApprover } from '../../context/AuthContext.jsx';
import CheckInCard from '../../components/CheckInCard.jsx';
import { rupees } from '../../utils/format.js';

export default function StaffHome() {
  const { account } = useAuth();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');

  const load = () => api.get('/dashboard').then((r) => setD(r.data)).catch((err) => setError(errMsg(err)));
  useEffect(() => {
    load();
  }, []);

  if (error) return <p className="err">{error}</p>;
  if (!d) return <p className="note">Loading…</p>;

  const approver = isApprover(account);
  const waiting = (d.pending || 0) + (d.pendingFees || 0) + (d.pendingLeaves || 0) + (d.pendingAccounts || 0);
  const tiles = approver
    ? [
        [waiting, 'waiting for approval', '/staff/approvals', waiting > 0],
        [rupees(d.todayCollection?.total), "today's fee collection", '/staff/fees?tab=payments'],
        [d.billsOverdue, 'bills overdue', '/staff/bills', d.billsOverdue > 0],
        [d.billsDueSoon, 'bills due in 5 days', '/staff/bills', d.billsDueSoon > 0],
        [d.attendancePending, 'batches without attendance today', '/staff/attendance', d.attendancePending > 0],
        [d.staffNotMarked, 'staff not checked in today', '/staff/staff-attendance', d.staffNotMarked > 0],
        [d.students, 'active students', '/staff/students'],
        [d.newEnquiries, 'new enquiries', '/staff/enquiries', d.newEnquiries > 0],
        [d.demoBookings, 'demo class bookings', '/staff/enquiries'],
        [d.batches, 'active batches', '/staff/batches'],
      ]
    : [
        [d.attendancePending, 'my batches without attendance today', '/staff/attendance', d.attendancePending > 0],
        [d.myStudents, 'students in my batches', '/staff/students'],
        [d.myBatches, 'my batches', '/staff/batches'],
        [d.myPending + d.myPendingFees, 'my entries waiting for approval', '/staff/accounts', d.myPending + d.myPendingFees > 0],
        [d.newEnquiries, 'new enquiries', '/staff/enquiries'],
      ];

  return (
    <section>
      <h1>Hello, {account.name.split(' ')[0]}</h1>
      <p className="lede">Here is what needs your attention today.</p>
      <CheckInCard today={d.myToday} sunday={d.sunday} onChange={load} />
      <div className="pstats">
        {tiles.map(([n, label, to, alert]) => (
          <Link key={label} to={to} className={`tile link ${alert ? 'alert' : ''}`}>
            <b>{n}</b>
            <span>{label}</span>
          </Link>
        ))}
      </div>
      <div className="row">
        <Link className="btn" to="/staff/attendance">Mark attendance</Link>
        <Link className="btn ghost" to="/staff/students?add=1">+ New admission</Link>
        <Link className="btn ghost" to="/staff/fees">Collect fee</Link>
        <Link className="btn ghost" to="/staff/accounts">+ Expense</Link>
        <Link className="btn ghost" to="/staff/enquiries?add=1">+ Add enquiry</Link>
      </div>
      {approver && d.storageMB != null && (
        <div className="card mt">
          <b>Database storage</b>
          <div className="pbar">
            <span>{d.storageMB} MB</span>
            <i style={{ width: `${Math.max(1, Math.min(100, (d.storageMB / 512) * 100)) * 0.7}%`, background: d.storageMB > 400 ? 'var(--bad)' : undefined }} />
            <b>of 512 MB free tier</b>
          </div>
          <p className="note">Run <code>npm run backup</code> in the server folder every Sunday.</p>
        </div>
      )}
    </section>
  );
}
