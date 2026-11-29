import { formats } from '@/lib/demo-content';
import { Sparkle } from './ui';

export function FormatMarquee() {
  const row = [...formats, ...formats];
  return (
    <section aria-label="Formats Content Buddy writes" className="relative -rotate-1 border-y-2 border-ink bg-ink py-4 text-sun">
      <div className="flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]">
        <ul className="flex shrink-0 animate-marquee items-center gap-8 pr-8 font-display text-2xl font-bold whitespace-nowrap sm:text-3xl">
          {row.map((f, i) => (
            <li key={`${f}-${i}`} className="flex items-center gap-8" aria-hidden={i >= formats.length}>
              {f}
              <Sparkle className="size-5" color={['#FFE14D', '#FF7AB6', '#25D366', '#B9A7FF'][i % 4]} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
