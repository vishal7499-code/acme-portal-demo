export default function Logo({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden="true">
      <rect x="1" y="3" width="32" height="28" rx="7" fill="#ffc845" />
      <rect x="5" y="7" width="24" height="17" rx="4" fill="#0b4f55" />
      <path d="M10 12l4 3.5-4 3.5M17 19h7" stroke="#ffc845" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}
