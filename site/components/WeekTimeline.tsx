import { CalendarDays } from 'lucide-react';
import { week } from '@/lib/demo-content';
import { Reveal } from './Reveal';
import { SectionHeading } from './ui';

export function WeekTimeline() {
  return (
    <section className="overflow-hidden px-5 py-24 sm:px-8 md:py-32">
      <div className="mx-auto max-w-6xl">
        <SectionHeading
          align="left"
          eyebrow={<><CalendarDays className="size-4" strokeWidth={2.5} /> A week with Buddy</>}
          eyebrowClass="bg-sky"
          title={
            <>
              From “I should post more” to <span className="text-leaf-deep">actually posting</span>.
            </>
          }
          sub="Here’s what a normal week can look like. Swipe through it."
        />
      </div>
      <div className="mx-auto mt-12 max-w-6xl">
        <ul className="-mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pt-2 pb-8 [scrollbar-width:none] sm:-mx-8 sm:px-8">
          {week.map((d, i) => (
            <li key={d.day} className="w-[230px] shrink-0 snap-start">
              <Reveal delay={i * 0.06} rotate={i % 2 ? 1.5 : -1.5} className={`sticker flex h-full flex-col gap-3 p-5 ${d.color}`}>
                <div className="flex items-center justify-between">
                  <span className="font-display text-3xl font-extrabold">{d.day}</span>
                  <span className="rounded-full border-2 border-ink bg-paper px-2 py-0.5 text-xs font-bold">{d.tag}</span>
                </div>
                <span className="grid size-12 place-items-center rounded-2xl border-2 border-ink bg-paper" aria-hidden="true">
                  <d.icon className="size-6" strokeWidth={2.25} />
                </span>
                <h3 className="font-display text-xl font-bold">{d.title}</h3>
                <p className="text-sm text-ink/80">{d.body}</p>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
