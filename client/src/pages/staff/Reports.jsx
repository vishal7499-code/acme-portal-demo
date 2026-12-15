import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { rupees } from '../../utils/format.js';
import { MODES, MODE_LABEL, todayIST } from '../../utils/money.js';
import { monthLabel } from '../../utils/dates.js';
import { SITE } from '../../config/site.js';

export default function Reports() {
  const [month, setMonth] = useState(todayIST().slice(0, 7));
  const [d, setD] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setD(null);
    api.get('/reports/monthly', { params: { month } }).then((r) => setD(r.data)).catch((err) => setError(errMsg(err)));
  }, [month]);

  const ModeRow = ({ label, obj, strong }) => (
    <tr className={strong ? 'strong' : ''}>
      <th>{label}</th>
      {[...MODES, 'total'].map((m) => <td key={m} className={`num ${obj[m] < 0 ? 'neg' : ''}`}>{rupees(obj[m])}</td>)}
    </tr>
  );

  return (
    <section className="report">
      <div className="row between no-print">
        <h1>Monthly report</h1>
        <div className="row">
          <label className="fld inline-fld">Month<input type="month" max={todayIST().slice(0, 7)} value={month} onChange={(e) => setMonth(e.target.value)} /></label>
          <button onClick={() => window.print()}>Print / Save as PDF</button>
        </div>
      </div>
      {error && <p className="err">{error}</p>}
      {!d && !error && <p className="note">Loading…</p>}
      {d && (
        <>
          <h2 className="print-title">{SITE.name} · Monthly report · {monthLabel(d.month)}</h2>

          <div className="pstats">
            <div className="tile"><b>{d.admissions.total}</b><span>new admissions</span></div>
            <div className="tile"><b>{rupees(d.money.fees.total)}</b><span>fees collected</span></div>
            <div className="tile"><b>{rupees(d.money.expenses.total)}</b><span>expenses</span></div>
            <div className={`tile ${d.money.net.total < 0 ? 'alert' : ''}`}><b>{rupees(d.money.net.total)}</b><span>net (income − expense)</span></div>
            <div className="tile"><b>{rupees(d.totalDue)}</b><span>fees still due (today)</span></div>
          </div>

          <div className="card table-card mb">
            <table>
              <thead><tr><th>Money</th>{MODES.map((m) => <th key={m} className="num">{MODE_LABEL[m]}</th>)}<th className="num">Total</th></tr></thead>
              <tbody>
                <ModeRow label="Fees" obj={d.money.fees} />
                <ModeRow label="Other income" obj={d.money.otherIncome} />
                <ModeRow label="Expenses" obj={d.money.expenses} />
                <ModeRow label="Net" obj={d.money.net} strong />
              </tbody>
            </table>
          </div>

          <div className="grid mb">
            <div className="card">
              <h2>Expenses by category</h2>
              {Object.entries(d.money.expenseByCategory).sort((a, b) => b[1] - a[1]).map(([c, amt]) => (
                <div className="row between line" key={c}><span>{c}</span><b>{rupees(amt)}</b></div>
              ))}
              {!Object.keys(d.money.expenseByCategory).length && <p className="note">No expenses.</p>}
            </div>
            <div className="card">
              <h2>Admissions by course</h2>
              {Object.entries(d.admissions.byCourse).sort((a, b) => b[1] - a[1]).map(([c, n]) => (
                <div className="row between line" key={c}><span>{c}</span><b>{n}</b></div>
              ))}
              {!d.admissions.total && <p className="note">No admissions.</p>}
            </div>
            <div className="card">
              <h2>Students & enquiries</h2>
              <div className="row between line"><span>Enquiries received</span><b>{d.enquiries.total}</b></div>
              <div className="row between line"><span>Enquiries joined</span><b>{d.enquiries.joined}</b></div>
              <div className="row between line"><span>Student attendance</span><b>{d.studentAttendance.percent === null ? '—' : `${d.studentAttendance.percent}%`}</b></div>
              <div className="row between line"><span>Weekly tests held</span><b>{d.tests}</b></div>
            </div>
          </div>

          <div className="card table-card">
            <table className="stack">
              <thead><tr><th>Staff ({d.staff.workingDays} working days)</th><th>Present</th><th>Half day</th><th>Leave</th><th>Absent</th></tr></thead>
              <tbody>
                {d.staff.list.map((s) => (
                  <tr key={s.name}>
                    <td data-l="Staff"><b>{s.name}</b></td>
                    <td data-l="Present">{s.P}</td>
                    <td data-l="Half day">{s.H}</td>
                    <td data-l="Leave">{s.L}</td>
                    <td data-l="Absent">{s.A}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
