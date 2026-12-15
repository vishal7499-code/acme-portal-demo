// On-screen keyboard: highlights the next key and colours keys by mistakes
const ROWS = [
  [['`'], ...'1234567890-='.split('').map((k) => [k]), ['back', 'w18 mod']],
  [['tab', 'w15 mod'], ...'qwertyuiop[]'.split('').map((k) => [k])],
  [['caps', 'w18 mod'], ...'asdfghjkl;\''.split('').map((k) => [k]), ['enter', 'w23 mod']],
  [['shift', 'w23 mod'], ...'zxcvbnm,./'.split('').map((k) => [k]), ['shift', 'w23 mod']],
  [['ctrl', 'w15 mod'], ['alt', 'w15 mod'], [' ', 'sp'], ['alt', 'w15 mod'], ['ctrl', 'w15 mod']],
];

const SHIFT_MAP = { '!': '1', '@': '2', '#': '3', $: '4', '%': '5', '^': '6', '&': '7', '*': '8', '(': '9', ')': '0',
  _: '-', '+': '=', '{': '[', '}': ']', ':': ';', '"': "'", '<': ',', '>': '.', '?': '/' };

export const keyOf = (c) => {
  if (!c) return '';
  if (c === '\n') return 'enter';
  if (c === ' ') return ' ';
  return SHIFT_MAP[c] || c.toLowerCase();
};
const needsShift = (c) => /[A-Z!@#$%^&*()_+{}:"<>?]/.test(c || '');

export default function Keyboard({ nextChar, misses }) {
  const next = keyOf(nextChar);
  const shift = needsShift(nextChar);
  const max = Math.max(1, ...Object.values(misses));

  return (
    <div className="kb" aria-label="Keyboard: next key and mistakes">
      {ROWS.map((row, r) => (
        <div className="kr" key={r}>
          {row.map(([k, cls = ''], i) => {
            const m = misses[k] || 0;
            const isNext = k === next || (shift && k === 'shift');
            const style =
              !isNext && m && !cls.includes('mod')
                ? {
                    background: `color-mix(in srgb, var(--bad) ${Math.round(25 + (70 * m) / max)}%, var(--cap))`,
                    color: m / max > 0.5 ? '#fff' : undefined,
                  }
                : undefined;
            return (
              <div
                key={i}
                className={`k ${cls}${'fj'.includes(k) && k.length === 1 ? ' home' : ''}${isNext ? ' next' : ''}`}
                style={style}
                title={m ? `${m} mistakes` : undefined}
              >
                {k === ' ' ? 'space' : k}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
