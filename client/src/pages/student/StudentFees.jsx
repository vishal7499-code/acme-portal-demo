import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { fmtDate, rupees } from '../../utils/format.js';
import { MODE_LABEL } from '../../utils/money.js';

export default function StudentFees() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/student/fees').then((r) => setData(r.data)).catch((err) => setError(errMsg(err)));
  }, []);

  if (error) return <p className="err">{error}</p>;
  if (!data) return <p className="note">Loading…</p>;

  return (
    <section>
      <h1>My fees</h1>
      <p className="lede">Your course fee, payments and receipts. Pay at the institute office.</p>
      <div className="pstats">
        <div className="tile"><b>{rupees(data.totalFee)}</b><span>total course fee</span></div>
        <div className="tile"><b>{rupees(data.paid)}</b><span>paid</span></div>
        <div className={`tile ${data.due > 0 ? 'alert' : ''}`}><b>{rupees(data.due)}</b><span>balance due</span></div>
      </div>
      <div className="card table-card">
        <table className="stack">
          <thead><tr><th>Date</th><th>Amount</th><th>Mode</th><th>Receipt</th></tr></thead>
          <tbody>
            {data.payments.map((p) => (
              <tr key={p._id} className={p.status === 'cancelled' ? 'muted' : ''}>
                <td data-l="Date">{fmtDate(p.paidOn)}</td>
                <td data-l="Amount"><b>{rupees(p.amount)}</b>{p.status === 'cancelled' && <small>cancelled</small>}</td>
                <td data-l="Mode">{MODE_LABEL[p.mode]}</td>
                <td data-l="Receipt"><Link to={`/receipt/${p._id}`}>{p.receiptNo}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data.payments.length && <p className="note pad">No payments yet.</p>}
      </div>
    </section>
  );
}
