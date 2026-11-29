import type { ReactNode } from 'react';

/** Brand mark: a speech bubble with a simple face. */
export function Mascot({ className = 'size-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path
        d="M32 4c15.5 0 28 11 28 25.5S47.5 55 32 55c-3.2 0-6.3-.4-9.1-1.3L10 59l3.4-10.6C7.6 43.8 4 37 4 29.5 4 15 16.5 4 32 4Z"
        fill="#FFE14D"
        stroke="#0F0F0E"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <circle cx="23" cy="27" r="3" fill="#0F0F0E" />
      <circle cx="41" cy="27" r="3" fill="#0F0F0E" />
      <path d="M24 36c4.5 4.5 11.5 4.5 16 0" fill="none" stroke="#0F0F0E" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Eyebrow({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  const tone = dark ? 'border-paper/15 bg-paper/5 text-paper/70' : 'border-line bg-paper text-ink-soft';
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[13px] font-medium ${tone}`}
    >
      {children}
    </span>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  sub,
  align = 'center',
  dark = false,
}: {
  eyebrow: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  align?: 'center' | 'left';
  dark?: boolean;
}) {
  const alignCls = align === 'center' ? 'mx-auto text-center items-center' : 'items-start';
  return (
    <div className={`flex max-w-3xl flex-col gap-5 ${alignCls}`}>
      <Eyebrow dark={dark}>{eyebrow}</Eyebrow>
      <h2
        className={`font-display text-4xl leading-[1.02] font-semibold text-balance sm:text-5xl ${dark ? 'text-paper' : ''}`}
      >
        {title}
      </h2>
      {sub ? <p className={`max-w-xl text-lg text-pretty ${dark ? 'text-paper/60' : 'text-ink-soft'}`}>{sub}</p> : null}
    </div>
  );
}

export function IconChip({ children, className = 'bg-tint-yellow' }: { children: ReactNode; className?: string }) {
  return (
    <span className={`grid size-10 shrink-0 place-items-center rounded-xl text-ink ${className}`} aria-hidden="true">
      {children}
    </span>
  );
}
