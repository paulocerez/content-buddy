import { Brain, PenLine, Scissors } from 'lucide-react';
import { HeroChat } from './HeroChat';
import { WaitlistForm } from './WaitlistForm';

const points = [
  { icon: PenLine, label: 'Drafts in your voice' },
  { icon: Scissors, label: 'Captioned video edits' },
  { icon: Brain, label: 'Remembers your brand' },
];

export function Hero() {
  return (
    <section id="top" className="relative overflow-hidden px-5 pt-14 pb-24 sm:px-8 md:pt-20">
      <div className="pointer-events-none absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,black,transparent)]" />
      <div className="pointer-events-none absolute -top-48 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-sun/25 blur-3xl" />

      <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-16 lg:grid-cols-[1.1fr_1fr]">
        <div className="flex flex-col items-start gap-8">
          <a
            href="#join"
            className="inline-flex items-center gap-2 rounded-full border border-line bg-paper py-1 pr-3 pl-1 text-[13px] font-medium text-ink-soft shadow-soft transition-colors hover:text-ink"
          >
            <span className="rounded-full bg-tint-green px-2 py-0.5 text-leaf-deep">Beta</span>
            Now inviting creators on WhatsApp
          </a>

          <h1 className="font-display text-5xl leading-[0.98] font-semibold text-balance sm:text-6xl lg:text-[4.5rem]">
            Your content team, in one WhatsApp chat.
          </h1>

          <p className="max-w-lg text-lg leading-relaxed text-pretty text-ink-soft">
            Content Buddy turns voice notes, rough ideas and raw clips into posts, scripts and edited videos that sound
            like you, without leaving the app you already use every day.
          </p>

          <WaitlistForm id="waitlist" source="hero" />

          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-soft">
            {points.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2">
                <Icon className="size-4 text-ink" strokeWidth={2} />
                {label}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-[340px]">
          <HeroChat />
        </div>
      </div>
    </section>
  );
}
