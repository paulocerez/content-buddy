import { steps } from '@/lib/demo-content';
import { Reveal } from './Reveal';
import { SectionHeading } from './ui';

export function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-20 border-y border-line bg-paper px-5 py-24 sm:px-8 md:py-32">
      <div className="mx-auto max-w-6xl">
        <SectionHeading
          eyebrow="How it works"
          title="Up and running in five minutes."
          sub="If you can send a voice note, you already know how to use it."
        />
        <ol className="mt-16 grid gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.n} className="bg-paper">
              <Reveal delay={i * 0.08} className="flex h-full flex-col gap-4 p-8">
                <span className="font-mono text-sm text-ink-soft">{s.n}</span>
                <h3 className="text-xl font-semibold tracking-tight">{s.title}</h3>
                <p className="leading-relaxed text-ink-soft">{s.body}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
