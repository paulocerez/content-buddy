/** Brand mark: a speech bubble with a simple face. */
export function Mascot({ className = 'size-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path
        d="M32 4c15.5 0 28 11 28 25.5S47.5 55 32 55c-3.2 0-6.3-.4-9.1-1.3L10 59l3.4-10.6C7.6 43.8 4 37 4 29.5 4 15 16.5 4 32 4Z"
        fill="#FFE14D"
        stroke="#0A0A0A"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <circle cx="23" cy="27" r="3" fill="#0A0A0A" />
      <circle cx="41" cy="27" r="3" fill="#0A0A0A" />
      <path d="M24 36c4.5 4.5 11.5 4.5 16 0" fill="none" stroke="#0A0A0A" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
