import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Keyboard, { keyOf } from './Keyboard.jsx';
import { MODES, TEXTS } from '../data/texts.js';
import api from '../api';

const GUEST_LIMIT = 2;
const guestCount = () => Number(localStorage.getItem('acme_guest_count') || 0);

// guest = public free test (2 tries, not saved). Otherwise it is the student portal and results are saved.
export default function Typing({ guest = false }) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const timeoutRef = useRef(null);

  const [mode, setMode] = useState('home');
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState('');
  const [startTime, setStartTime] = useState(null);
  const [endTime, setEndTime] = useState(null);
  const [, setTick] = useState(0);
  const [keystrokes, setKeystrokes] = useState(0);
  const [errors, setErrors] = useState(0);
  const [misses, setMisses] = useState({});
  const [message, setMessage] = useState('Click the box below and start typing. The timer starts on your first key.');

  const target = TEXTS[mode][index % TEXTS[mode].length];
  const done = endTime !== null;
  const locked = guest && guestCount() >= GUEST_LIMIT;

  useEffect(() => {
    if (!startTime || done) return;
    const t = setInterval(() => setTick((n) => n + 1), 500);
    return () => clearInterval(t);
  }, [startTime, done]);

  useEffect(() => () => clearTimeout(timeoutRef.current), []);

  const seconds = startTime ? ((endTime || Date.now()) - startTime) / 1000 : 0;
  let correct = 0;
  for (let i = 0; i < typed.length; i++) if (typed[i] === target[i]) correct++;
  const wpm = seconds > 2 ? Math.round(correct / 5 / (seconds / 60)) : 0;
  const accuracy = keystrokes ? Math.max(0, Math.round((100 * (keystrokes - errors)) / keystrokes)) : 100;

  const reset = (nextIndex) => {
    setIndex(nextIndex);
    setTyped('');
    setStartTime(null);
    setEndTime(null);
    setKeystrokes(0);
    setErrors(0);
  };

  const finish = async (finalWpm, finalAcc) => {
    setEndTime(Date.now());
    setMessage(`Well done! ${finalWpm} WPM at ${finalAcc}% accuracy. Next text is coming…`);

    if (guest) {
      localStorage.setItem('acme_guest_count', String(guestCount() + 1));
    } else {
      try {
        await api.post('/student/results', {
          kind: 'typing',
          mode: MODES.find((m) => m.id === mode).label,
          wpm: finalWpm,
          accuracy: finalAcc,
        });
      } catch {
        setMessage('Result could not be saved. Check your internet connection.');
      }
    }

    timeoutRef.current = setTimeout(() => {
      if (guest && guestCount() >= GUEST_LIMIT) {
        navigate('/login', { state: { reason: 'guest-limit' } });
        return;
      }
      reset(index + 1);
      setMessage(`Last result: ${finalWpm} WPM, ${finalAcc}% accuracy. Keep going!`);
      inputRef.current?.focus();
    }, 2000);
  };

  const onChange = (e) => {
    if (done || locked) return;
    const value = e.target.value;
    const start = startTime || Date.now();
    if (!startTime) setStartTime(start);

    let errs = errors;
    let strokes = keystrokes;
    if (value.length > typed.length) {
      const i = value.length - 1;
      strokes += 1;
      if (value[i] !== target[i]) {
        errs += 1;
        const k = keyOf(target[i]);
        if (k && k !== 'enter') setMisses((m) => ({ ...m, [k]: (m[k] || 0) + 1 }));
      }
    }
    setKeystrokes(strokes);
    setErrors(errs);
    setTyped(value);

    if (value.length >= target.length) {
      const secs = (Date.now() - start) / 1000;
      let ok = 0;
      for (let i = 0; i < target.length; i++) if (value[i] === target[i]) ok++;
      const finalWpm = secs > 2 ? Math.round(ok / 5 / (secs / 60)) : 0;
      const finalAcc = Math.max(0, Math.round((100 * (strokes - errs)) / strokes));
      finish(finalWpm, finalAcc);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      onChange({ target: { value: typed + '  ' } });
    }
  };

  return (
    <section className={guest ? 'wrap pad-y' : ''}>
      <h1>{guest ? 'Free typing test' : 'Typing practice'}</h1>
      <p className="lede">
        {guest
          ? 'Try 2 free tests. ACME students log in to save every result and track their speed.'
          : 'The yellow key shows which key to press next. Keys you miss turn red. Every result is saved.'}
      </p>

      <div className="tiles">
        <div className="tile"><b>{wpm}</b><span>words per minute</span></div>
        <div className="tile"><b>{accuracy}%</b><span>accuracy</span></div>
        <div className="tile"><b>{Math.round(seconds)}s</b><span>time</span></div>
      </div>

      <div className="card screen">
        <div className="bar">
          <div className="dots"><i /><i /><i /></div>
          <select
            value={mode}
            aria-label="Practice type"
            onChange={(e) => {
              clearTimeout(timeoutRef.current);
              setMode(e.target.value);
              setMisses({});
              reset(0);
            }}
          >
            {MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        </div>

        <div className="passage">
          {[...target].map((c, i) => {
            const cls = i < typed.length ? (typed[i] === c ? 'ok' : 'bad') : i === typed.length && !done ? 'cur' : '';
            return <span key={i} className={cls}>{c === '\n' ? '↵\n' : c}</span>;
          })}
        </div>

        <div className="typebox">
          <p className="note">{locked ? 'Your 2 free tests are done. ACME students can log in to keep practising.' : message}</p>
          {locked ? (
            <div className="row">
              <Link className="btn" to="/login" state={{ reason: 'guest-limit' }}>Student login</Link>
              <Link className="btn ghost" to="/contact">Join ACME</Link>
            </div>
          ) : (
            <textarea
              ref={inputRef}
              rows={3}
              value={typed}
              onChange={onChange}
              onKeyDown={onKeyDown}
              onPaste={(e) => e.preventDefault()}
              disabled={done}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              placeholder="Start typing here…"
              aria-label="Type here"
            />
          )}
        </div>
      </div>

      <Keyboard nextChar={done ? '' : target[typed.length]} misses={misses} />
    </section>
  );
}
