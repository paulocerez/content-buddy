import type { ReactNode } from 'react';

/** Buddy, the mascot: a sunny speech-bubble with a face. */
export function Mascot({ className = 'size-10', mood = 'happy' }: { className?: string; mood?: 'happy' | 'wink' }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path
        d="M32 4c15.5 0 28 11 28 25.5S47.5 55 32 55c-3.2 0-6.3-.4-9.1-1.3L10 59l3.4-10.6C7.6 43.8 4 37 4 29.5 4 15 16.5 4 32 4Z"
        fill="#FFE14D"
        stroke="#14110F"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      {mood === 'wink' ? (
        <path d="M18.5 26.5c1.8-2 5-2 6.8 0" fill="none" stroke="#14110F" strokeWidth="3.5" strokeLinecap="round" />
      ) : (
        <ellipse cx="22" cy="26" rx="3.2" ry="4.2" fill="#14110F" />
      )}
      <ellipse cx="41" cy="26" rx="3.2" ry="4.2" fill="#14110F" />
      <path d="M22.5 35.5c5 6 14 6 19 0" fill="none" stroke="#14110F" strokeWidth="3.5" strokeLinecap="round" />
      <ellipse cx="15.5" cy="34" rx="3.5" ry="2.2" fill="#FF7AB6" opacity=".8" />
      <ellipse cx="48" cy="34" rx="3.5" ry="2.2" fill="#FF7AB6" opacity=".8" />
    </svg>
  );
}

export function Squiggle({ className = '', color = '#14110F' }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 220 20" className={className} preserveAspectRatio="none" aria-hidden="true">
      <path
        d="M3 13C20 3 32 3 46 11s27 8 42 0 28-8 43 0 27 8 42 0 28-8 44 2"
        fill="none"
        stroke={color}
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Sparkle({ className = 'size-6', color = '#14110F' }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M12 1c.7 5.6 4.4 9.3 11 11-6.6 1.7-10.3 5.4-11 11-.7-5.6-4.4-9.3-11-11 6.6-1.7 10.3-5.4 11-11Z" fill={color} />
    </svg>
  );
}

export function Arrow({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 80" className={className} fill="none" aria-hidden="true">
      <path d="M6 10c30 2 70 12 92 52" stroke="#14110F" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M84 58l15 6 2-16" stroke="#14110F" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Eyebrow({ children, className = 'bg-paper' }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border-2 border-ink px-3.5 py-1 text-sm font-semibold shadow-hard-sm ${className}`}
    >
      {children}
    </span>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  sub,
  eyebrowClass,
  align = 'center',
}: {
  eyebrow: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  eyebrowClass?: string;
  align?: 'center' | 'left';
}) {
  const alignCls = align === 'center' ? 'mx-auto text-center items-center' : 'items-start';
  return (
    <div className={`flex max-w-3xl flex-col gap-5 ${alignCls}`}>
      <Eyebrow className={eyebrowClass}>{eyebrow}</Eyebrow>
      <h2 className="font-display text-4xl leading-[0.95] font-extrabold text-balance sm:text-5xl md:text-6xl">{title}</h2>
      {sub ? <p className="max-w-xl text-lg text-pretty text-ink-soft">{sub}</p> : null}
    </div>
  );
}

/** Marker-style highlight behind a word. */
export function Highlight({ children, className = 'bg-sun' }: { children: ReactNode; className?: string }) {
  return (
    <span className="relative isolate inline-block whitespace-nowrap">
      <span className={`absolute inset-x-[-0.12em] top-[0.18em] bottom-[0.04em] -z-10 -rotate-1 rounded-[0.3em] ${className}`} />
      {children}
    </span>
  );
}
