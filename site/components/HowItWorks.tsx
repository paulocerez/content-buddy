import { WandSparkles } from 'lucide-react';
import { steps } from '@/lib/demo-content';
import { Reveal } from './Reveal';
import { SectionHeading } from './ui';

export function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-24 border-y-2 border-ink bg-paper px-5 py-24 sm:px-8 md:py-32">
      <div className="mx-auto max-w-6xl">
        <SectionHeading
          eyebrow={<><WandSparkles className="size-4" strokeWidth={2.5} /> How it works</>}
          eyebrowClass="bg-leaf"
          title="Easier than replying to your group chat."
          sub="Three steps, zero learning curve. If you can send a voice note, you’re already a pro."
        />
        <ol className="mt-16 grid gap-8 md:grid-cols-3 md:gap-6">
          {steps.map((s, i) => (
            <li key={s.n}>
              <Reveal delay={i * 0.12} rotate={[-2, 1.5, -1][i]} className={`sticker relative flex h-full flex-col gap-4 p-7 ${s.color}`}>
                <span className="font-display text-7xl leading-none font-extrabold text-ink/90">{s.n}</span>
                <h3 className="font-display text-2xl font-bold">{s.title}</h3>
                <p className="text-ink/80">{s.body}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
