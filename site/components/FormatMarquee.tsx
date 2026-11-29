import { formats } from '@/lib/demo-content';

export function FormatMarquee() {
  const row = [...formats, ...formats];
  return (
    <section aria-label="Formats Content Buddy writes" className="border-y border-line bg-paper py-6">
      <p className="mb-4 text-center text-xs font-medium tracking-[0.14em] text-ink-soft uppercase">
        One conversation, every format
      </p>
      <div className="flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
        <ul className="flex shrink-0 animate-marquee items-center gap-12 pr-12 text-lg font-medium whitespace-nowrap text-ink/70">
          {row.map((f, i) => (
            <li key={`${f}-${i}`} className="flex items-center gap-12" aria-hidden={i >= formats.length}>
              {f}
              <span className="size-1 rounded-full bg-ink/25" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
