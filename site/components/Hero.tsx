import { Brain, Dumbbell, Palette, PenLine, Rocket, Scissors, Video } from 'lucide-react';
import { HeroChat } from './HeroChat';
import { Arrow, Eyebrow, Highlight, Sparkle, Squiggle } from './ui';
import { WaitlistForm } from './WaitlistForm';
import { FloatingSticker } from './FloatingSticker';

export function Hero() {
  return (
    <section id="top" className="relative overflow-hidden px-5 pt-10 pb-20 sm:px-8 md:pt-16">
      <div className="pointer-events-none absolute inset-0 bg-dots [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
      <div className="pointer-events-none absolute -top-40 -right-40 size-[520px] rounded-full bg-sun/50 blur-3xl" />
      <div className="pointer-events-none absolute top-80 -left-40 size-[420px] rounded-full bg-bubblegum/25 blur-3xl" />

      <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-14 lg:grid-cols-[1.15fr_1fr]">
        <div className="flex flex-col items-start gap-7">
          <Eyebrow className="bg-paper">
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-leaf opacity-75" />
              <span className="relative inline-flex size-2.5 rounded-full bg-leaf" />
            </span>
            Now in private beta on WhatsApp
          </Eyebrow>

          <h1 className="font-display text-[3.4rem] leading-[0.9] font-extrabold text-balance sm:text-7xl lg:text-[5.4rem]">
            Your content <Highlight>bestie</Highlight> lives in{' '}
            <span className="relative inline-block">
              WhatsApp
              <Squiggle className="absolute -bottom-3 left-0 h-4 w-full" color="#25D366" />
            </span>
            .
          </h1>

          <p className="max-w-xl text-lg text-pretty text-ink-soft sm:text-xl">
            Ideas, posts, scripts and edited videos, made <em className="font-semibold text-ink not-italic">with</em> you
            in the chat you already open 80 times a day. Ramble a voice note, get something you’d actually post.
          </p>

          <WaitlistForm id="waitlist" source="hero" />

          <div className="flex items-center gap-3 text-sm text-ink-soft">
            <div className="flex -space-x-2">
              {([['bg-sky', Video], ['bg-bubblegum', Palette], ['bg-leaf', Dumbbell], ['bg-lilac', Rocket]] as const).map(([c, Icon]) => (
                <span
                  key={c}
                  className={`grid size-8 place-items-center rounded-full border-2 border-ink ${c}`}
                  aria-hidden="true"
                >
                  <Icon className="size-4" strokeWidth={2.5} />
                </span>
              ))}
            </div>
            Made for creators, coaches, freelancers &amp; founders
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[340px]">
          <FloatingSticker className="-top-4 -left-24 hidden rotate-[-8deg] bg-bubblegum sm:flex" delay={0}>
            <PenLine className="size-4" strokeWidth={2.5} /> Draft in your voice
          </FloatingSticker>
          <FloatingSticker className="top-1/3 -right-28 hidden rotate-[6deg] bg-sky sm:flex" delay={1.2}>
            <Scissors className="size-4" strokeWidth={2.5} /> Auto-captioned reels
          </FloatingSticker>
          <FloatingSticker className="bottom-16 -left-28 hidden rotate-[4deg] bg-leaf sm:flex" delay={2.1}>
            <Brain className="size-4" strokeWidth={2.5} /> Remembers your vibe
          </FloatingSticker>
          <Arrow className="absolute -bottom-6 -left-36 hidden h-16 w-24 -rotate-12 xl:block" />
          <Sparkle className="absolute -top-8 right-2 size-8 animate-wiggle" />
          <Sparkle className="absolute bottom-24 -right-10 size-5 animate-wiggle" color="#FF7AB6" />
          <HeroChat />
        </div>
      </div>
    </section>
  );
}
