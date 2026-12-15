import { useEffect, useRef, useState } from 'react';
import api, { errMsg } from '../api';
import { SITE } from '../config/site.js';

const MOBILE = /^[6-9]\d{9}$/;

const SUGGESTIONS = ['Which courses do you teach?', 'DCA ki fees kitni hai?', 'When do admissions start?', 'Timings kya hai?'];
const HELLO = { from: 'bot', text: 'Namaste! 👋 I am Ask ACME. Ask me about courses, fees, timings or admission, in Hindi or English.' };

// Floating "Ask ACME" chat on the public website (answers from the institute's own information)
export default function AskAcme() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([HELLO]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [lead, setLead] = useState(null); // null | 'form' | 'sent'
  const [form, setForm] = useState({ name: '', mobile: '' });
  const [formErr, setFormErr] = useState('');
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy, lead]);

  useEffect(() => {
    if (!open) return undefined;
    inputRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Last 3 question/answer pairs, so follow-up questions make sense
  const history = () => {
    const pairs = [];
    for (let i = 1; i < messages.length; i += 1) {
      if (messages[i].from === 'me' && messages[i + 1]?.from === 'bot') pairs.push({ q: messages[i].text, a: messages[i + 1].text });
    }
    return pairs.slice(-3);
  };

  const ask = async (text) => {
    const q = text.trim();
    if (!q || busy) return;
    setInput('');
    setMessages((m) => [...m, { from: 'me', text: q }]);
    setBusy(true);
    try {
      const { data } = await api.post('/public/ask', { question: q, history: history() });
      setMessages((m) => [...m, { from: 'bot', text: data.answer, offer: data.interested || !data.found }]);
      if ((data.interested || !data.found) && lead === null) setLead('offer');
    } catch (err) {
      setMessages((m) => [...m, { from: 'bot', text: errMsg(err), error: true }]);
    } finally {
      setBusy(false);
    }
  };

  const lastQuestion = [...messages].reverse().find((m) => m.from === 'me')?.text || '';

  const sendLead = async (e) => {
    e.preventDefault();
    setFormErr('');
    if (form.name.trim().length < 2) return setFormErr('Please enter your name.');
    if (!MOBILE.test(form.mobile)) return setFormErr('Enter a valid 10-digit mobile number.');
    try {
      await api.post('/public/enquiries', { name: form.name, mobile: form.mobile, message: `From chat: ${lastQuestion}`.slice(0, 500), source: 'chatbot' });
      setLead('sent');
      setMessages((m) => [...m, { from: 'bot', text: `Thank you, ${form.name.trim().split(' ')[0]}! Our office will call you soon. 🙏` }]);
    } catch (err) {
      setFormErr(errMsg(err));
    }
  };

  return (
    <>
      {open && (
        <div className="ask-panel" role="dialog" aria-label="Ask ACME chat">
          <div className="ask-head">
            <div>
              <b>Ask ACME</b>
              <small>AI assistant · answers from our institute information</small>
            </div>
            <button type="button" className="ask-x" onClick={() => setOpen(false)} aria-label="Close chat">✕</button>
          </div>

          <div className="ask-list" ref={listRef} aria-live="polite">
            {messages.map((m, i) => (
              <p key={i} className={`ask-msg ${m.from}${m.error ? ' error' : ''}`}>{m.text}</p>
            ))}
            {busy && <p className="ask-msg bot typing" aria-label="Typing"><span /><span /><span /></p>}

            {messages.length === 1 && !busy && (
              <div className="ask-chips">
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" className="ghost small" onClick={() => ask(s)}>{s}</button>
                ))}
              </div>
            )}

            {lead === 'offer' && (
              <div className="ask-lead">
                <p>Want our office to call you?</p>
                <div className="row">
                  <button type="button" className="small" onClick={() => setLead('form')}>Yes, call me</button>
                  {SITE.phone && <a className="btn ghost small" href={`tel:+91${SITE.phone}`}>📞 Call now</a>}
                </div>
              </div>
            )}
            {lead === 'form' && (
              <form className="ask-lead" onSubmit={sendLead} noValidate>
                <input placeholder="Your name" value={form.name} maxLength={60} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <input placeholder="10-digit mobile" inputMode="numeric" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) })} />
                {formErr && <p className="err">{formErr}</p>}
                <button className="small">Send</button>
              </form>
            )}
          </div>

          <form
            className="ask-input"
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
          >
            <input ref={inputRef} value={input} maxLength={300} onChange={(e) => setInput(e.target.value)} placeholder="Type your question…" aria-label="Your question" />
            <button disabled={busy || !input.trim()} aria-label="Send">➤</button>
          </form>
          <small className="ask-note">AI can make mistakes. Please confirm fees and dates with the office.</small>
        </div>
      )}

      <button type="button" className="ask-fab" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Close chat' : 'Ask ACME: chat with us'}>
        {open ? '✕' : <>💬<span>Ask ACME</span></>}
      </button>
    </>
  );
}
