import { personas } from '@/lib/demo-content';
import { Reveal } from './Reveal';
import { Tag } from './ui';

export function Personas() {
  const phrase = 'made for people who make things';
  return (
    <section className="overflow-hidden py-24 md:py-28">
      <div className="mb-8 flex justify-center">
        <Tag>who it’s for</Tag>
      </div>
      <div className="flex overflow-hidden" aria-label={phrase}>
        <div className="flex shrink-0 animate-marquee items-center gap-10 pr-10 text-4xl font-medium tracking-tight whitespace-nowrap sm:text-5xl" aria-hidden="true">
          {Array.from({ length: 8 }, (_, i) => (
            <span key={i} className={i % 4 === 1 ? 'text-ink' : 'text-ink/20'}>
              {phrase}
            </span>
          ))}
        </div>
      </div>

      <ul className="mx-auto mt-14 grid max-w-6xl grid-cols-1 gap-4 px-5 sm:grid-cols-2 sm:px-8 lg:grid-cols-3">
        {personas.map((p, i) => (
          <li key={p.who} className={i === 4 ? 'sm:col-span-2 lg:col-span-1' : ''}>
            <Reveal delay={(i % 3) * 0.06} className="card flex h-full flex-col gap-4 p-5">
              <div className="flex items-center gap-3">
                <span className={`grid size-10 place-items-center rounded-full ${p.color}`} aria-hidden="true">
                  <p.icon className="size-5" strokeWidth={1.75} />
                </span>
                <div className="leading-tight">
                  <div className="text-[15px] font-medium lowercase">{p.name}</div>
                  <div className="text-[13px] text-muted lowercase">{p.who}</div>
                </div>
              </div>
              <p className="text-[15px] leading-relaxed lowercase">{p.quote}</p>
              <div className="mt-auto rounded-xl bg-chat p-3">
                <div className="mb-1 text-[11px] text-muted">buddy drafted</div>
                <div className="inline-block rounded-lg rounded-tl-sm bg-white px-2.5 py-1.5 text-[13px] shadow-[0_1px_0_rgba(0,0,0,.08)]">
                  {p.sample}
                </div>
              </div>
            </Reveal>
          </li>
        ))}
      </ul>

      <p className="mx-auto mt-8 max-w-6xl px-5 text-center text-[15px] text-ink-soft sm:px-8">
        illustrative examples. invite-only beta, new spots every week.{' '}
        <a href="#join" className="text-link hover:underline">
          get on the list
        </a>
      </p>
    </section>
  );
}
