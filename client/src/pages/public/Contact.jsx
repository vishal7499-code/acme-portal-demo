import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { useCourses } from '../../components/CourseList.jsx';
import { SITE } from '../../config/site.js';

export default function Contact() {
  const [params] = useSearchParams();
  const { courses } = useCourses();
  const [form, setForm] = useState({
    type: params.get('type') === 'demo' ? 'demo' : 'enquiry',
    name: '',
    mobile: '',
    course: params.get('course') || '',
    preferredDate: '',
    message: '',
    website: '', // hidden anti-spam field
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: k === 'mobile' ? e.target.value.replace(/\D/g, '') : e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (form.name.trim().length < 2) return setError('Please enter your name.');
    if (!/^[6-9]\d{9}$/.test(form.mobile)) return setError('Enter a valid 10-digit mobile number.');
    setBusy(true);
    setError('');
    try {
      await api.post('/public/enquiries', form);
      setSent(true);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <section className="wrap pad-y contact-grid">
      <div>
        <h1>Contact & enquiry</h1>
        <p className="lede">Send your details and we will call you back. You can also book a free demo class.</p>
        <div className="card info">
          <p><b>{SITE.name}</b></p>
          <p>{SITE.address || SITE.city}</p>
          <p>{SITE.hours}</p>
          {SITE.phone && <p>Phone: <a href={`tel:+91${SITE.phone}`}>{SITE.phone}</a></p>}
          {SITE.whatsapp && (
            <p><a className="btn small" href={`https://wa.me/91${SITE.whatsapp}`} target="_blank" rel="noreferrer">Chat on WhatsApp</a></p>
          )}
          {SITE.mapUrl && <p><a href={SITE.mapUrl} target="_blank" rel="noreferrer">Open in Google Maps</a></p>}
        </div>
      </div>

      {sent ? (
        <div className="card done-card">
          <h2>Thank you, {form.name.split(' ')[0]}!</h2>
          <p>We have received your {form.type === 'demo' ? 'demo class booking' : 'enquiry'}. Our team will call you on {form.mobile} soon.</p>
        </div>
      ) : (
        <form className="card form" onSubmit={submit} noValidate>
          <div className="seg">
            <button type="button" className={form.type === 'enquiry' ? 'on' : ''} onClick={() => setForm({ ...form, type: 'enquiry' })}>Enquiry</button>
            <button type="button" className={form.type === 'demo' ? 'on' : ''} onClick={() => setForm({ ...form, type: 'demo' })}>Free demo class</button>
          </div>
          <label className="fld">Your name<input value={form.name} onChange={set('name')} autoComplete="name" /></label>
          <label className="fld">Mobile number<input inputMode="numeric" maxLength={10} value={form.mobile} onChange={set('mobile')} autoComplete="tel" /></label>
          <label className="fld">
            Course
            <select value={form.course} onChange={set('course')}>
              <option value="">Not sure yet</option>
              {courses.map((c) => <option key={c._id}>{c.name}</option>)}
            </select>
          </label>
          {form.type === 'demo' && (
            <label className="fld">Preferred date<input type="date" min={today} value={form.preferredDate} onChange={set('preferredDate')} /></label>
          )}
          <label className="fld">Message (optional)<textarea rows={3} value={form.message} onChange={set('message')} /></label>
          <input className="hp" tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} aria-hidden="true" />
          <p className="err" role="alert">{error}</p>
          <button className="full" disabled={busy}>{busy ? 'Sending…' : form.type === 'demo' ? 'Book demo class' : 'Send enquiry'}</button>
        </form>
      )}
    </section>
  );
}
