import { personas } from '@/lib/demo-content';
import { Reveal } from './Reveal';
import { SectionHeading } from './ui';

export function Personas() {
  return (
    <section className="bg-ink px-5 py-24 text-paper sm:px-8 md:py-32">
      <div className="mx-auto max-w-6xl">
        <SectionHeading
          dark
          eyebrow="Who it’s for"
          title="For anyone whose work is worth talking about."
          sub="Creators, coaches, freelancers, founders and small shops use it to show up consistently."
        />
        <ul className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {personas.map((p, i) => (
            <li key={p.who} className={i < 3 ? 'lg:col-span-2' : 'lg:col-span-3'}>
              <Reveal
                delay={(i % 3) * 0.08}
                className="flex h-full flex-col gap-5 rounded-2xl border border-paper/10 bg-paper/[0.04] p-6"
              >
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-paper/10" aria-hidden="true">
                    <p.icon className="size-5" strokeWidth={1.75} />
                  </span>
                  <div>
                    <div className="font-semibold">{p.who}</div>
                    <div className="text-sm text-paper/50">{p.name}</div>
                  </div>
                </div>
                <p className="text-lg leading-snug text-paper/90">“{p.quote}”</p>
                <div className="mt-auto border-t border-paper/10 pt-4 text-sm">
                  <span className="mb-1 block text-[11px] font-medium tracking-[0.12em] text-paper/40 uppercase">
                    Recent draft
                  </span>
                  <span className="text-paper/75">{p.sample}</span>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
        <p className="mt-10 text-center text-xs text-paper/35">Illustrative examples.</p>
      </div>
    </section>
  );
}
