import { Heart } from 'lucide-react';
import { personas } from '@/lib/demo-content';
import { Reveal } from './Reveal';
import { SectionHeading } from './ui';

export function Personas() {
  return (
    <section className="bg-ink px-5 py-24 text-paper sm:px-8 md:py-32">
      <div className="mx-auto max-w-6xl">
        <div className="[&_h2]:text-paper [&_p]:text-paper/70">
          <SectionHeading
            eyebrow={<span className="flex items-center gap-2 text-ink"><Heart className="size-4" strokeWidth={2.5} /> Who it’s for</span>}
            eyebrowClass="bg-sun"
            title="Anyone with something to say and no time to say it."
            sub="If your work is worth talking about (it is), Buddy helps you talk about it, consistently."
          />
        </div>
        <ul className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {personas.map((p, i) => (
            <li key={p.who} className={i === 3 ? 'lg:col-start-1 lg:translate-x-1/2' : i === 4 ? 'lg:translate-x-1/2' : ''}>
              <Reveal delay={(i % 3) * 0.1} rotate={[-2, 1, -1, 2, -1.5][i]} className={`sticker flex h-full flex-col gap-4 border-paper p-6 text-ink shadow-[6px_6px_0_0_#fffdf8] ${p.color}`}>
                <div className="flex items-center gap-3">
                  <span className="grid size-12 place-items-center rounded-2xl border-2 border-ink bg-paper" aria-hidden="true">
                    <p.icon className="size-6" strokeWidth={2.25} />
                  </span>
                  <div>
                    <div className="font-display text-2xl leading-none font-extrabold">{p.who}</div>
                    <div className="text-sm font-semibold text-ink/70">{p.name}</div>
                  </div>
                </div>
                <p className="text-lg leading-snug font-semibold">“{p.quote}”</p>
                <div className="mt-auto rounded-2xl border-2 border-ink bg-paper p-3 text-sm">
                  <span className="mb-1 block text-[11px] font-bold tracking-wider text-ink-soft uppercase">Buddy drafted</span>
                  {p.sample}
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
        <p className="mt-10 text-center text-sm text-paper/50">Example personas for illustration.</p>
      </div>
    </section>
  );
}
