import { week } from '@/lib/demo-content';
import { Reveal } from './Reveal';
import { IconChip, SectionHeading } from './ui';

export function WeekTimeline() {
  return (
    <section className="px-5 py-24 sm:px-8 md:py-32">
      <div className="mx-auto max-w-6xl">
        <SectionHeading
          align="left"
          eyebrow="A typical week"
          title="From “I should post more” to posting consistently."
          sub="A realistic week with Content Buddy, a few minutes a day."
        />
        <ul className="mt-14 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
          {week.map((d, i) => (
            <li key={d.day}>
              <Reveal delay={i * 0.05} className="card flex h-full flex-col gap-4 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{d.day}</span>
                  <span className="text-[11px] text-ink-soft">{d.tag}</span>
                </div>
                <IconChip className={d.color}>
                  <d.icon className="size-5" strokeWidth={1.75} />
                </IconChip>
                <div className="flex flex-col gap-1">
                  <h3 className="text-sm font-semibold">{d.title}</h3>
                  <p className="text-[13px] leading-snug text-ink-soft">{d.body}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
