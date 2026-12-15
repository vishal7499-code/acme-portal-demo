import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api, { errMsg } from '../api';
import Logo from '../components/Logo.jsx';
import { SITE } from '../config/site.js';
import { fmtDate, rupees } from '../utils/format.js';
import { MODE_LABEL, amountInWords } from '../utils/money.js';

// Printable fee receipt. "Print / Save as PDF" uses the browser's print dialog.
export default function Receipt() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/fees/${id}`).then((r) => setData(r.data)).catch((err) => setError(errMsg(err)));
  }, [id]);

  if (error) return <p className="err pad">{error}</p>;
  if (!data) return <p className="note pad">Loading receipt…</p>;

  const { payment: p, totalFee, paidTillNow, balance } = data;
  const s = p.student;

  return (
    <div className="receipt-page">
      <div className="no-print row receipt-actions">
        <button onClick={() => window.print()}>Print / Save as PDF</button>
        <button className="ghost" onClick={() => navigate(-1)}>Back</button>
      </div>

      <article className={`receipt ${p.status}`}>
        {p.status === 'cancelled' && <div className="stamp">CANCELLED</div>}
        {p.status === 'pending' && <div className="stamp pending">NOT APPROVED</div>}

        <header className="r-head">
          <Logo size={48} />
          <div>
            <h2>{SITE.name}</h2>
            <p>{SITE.address || SITE.city}{SITE.phone ? ` · Ph. ${SITE.phone}` : ''}</p>
          </div>
          <div className="r-title">FEE RECEIPT</div>
        </header>

        <div className="r-meta">
          <div><span>Receipt No.</span><b>{p.receiptNo || '—'}</b></div>
          <div><span>Date</span><b>{fmtDate(p.paidOn)}</b></div>
        </div>

        <table className="r-table">
          <tbody>
            <tr><th>Student name</th><td>{s.name}</td></tr>
            {s.fatherName && <tr><th>Father's name</th><td>{s.fatherName}</td></tr>}
            <tr><th>Student ID</th><td>{s.studentId}</td></tr>
            <tr><th>Course</th><td>{s.course?.name}</td></tr>
            <tr><th>Batch</th><td>{s.batch?.name}</td></tr>
            <tr><th>Payment mode</th><td>{MODE_LABEL[p.mode]}</td></tr>
            {p.note && <tr><th>Note</th><td>{p.note}</td></tr>}
          </tbody>
        </table>

        <div className="r-amount">
          <span>Amount received</span>
          <b>{rupees(p.amount)}</b>
          <em>{amountInWords(p.amount)}</em>
        </div>

        {p.status === 'approved' && (
          <div className="r-summary">
            <div><span>Total course fee</span><b>{rupees(totalFee)}</b></div>
            <div><span>Paid till this receipt</span><b>{rupees(paidTillNow)}</b></div>
            <div><span>Balance due</span><b>{rupees(balance)}</b></div>
          </div>
        )}

        {p.status === 'cancelled' && (
          <p className="r-note">Cancelled on {fmtDate(p.cancelledAt)} by {p.cancelledBy?.name}. Reason: {p.cancelReason}</p>
        )}

        <footer className="r-foot">
          <p>Received by: {p.createdBy?.name}{p.approvedBy ? ` · Approved by: ${p.approvedBy.name}` : ''}</p>
          <p>Course fee includes exam form and certificate fees. Fees once paid are not refundable.</p>
          <p className="sign">Authorised signature</p>
        </footer>
      </article>
    </div>
  );
}
