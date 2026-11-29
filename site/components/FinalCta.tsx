import { Mascot, Sparkle } from './ui';
import { WaitlistForm } from './WaitlistForm';

export function FinalCta() {
  return (
    <section id="join" className="scroll-mt-24 px-5 pb-16 sm:px-8">
      <div className="sticker relative mx-auto max-w-6xl overflow-hidden bg-sun px-6 py-16 text-center shadow-hard-lg sm:px-12 md:py-24">
        <div className="pointer-events-none absolute inset-0 bg-dots opacity-50" />
        <Sparkle className="absolute top-10 left-[12%] size-8 animate-wiggle" />
        <Sparkle className="absolute right-[14%] bottom-12 size-6 animate-wiggle" color="#FF7AB6" />
        <Sparkle className="absolute top-16 right-[22%] size-4 animate-wiggle" color="#25D366" />
        <div className="relative flex flex-col items-center gap-6">
          <div className="animate-float">
            <Mascot className="size-24 sm:size-28" mood="wink" />
          </div>
          <h2 className="max-w-3xl font-display text-5xl leading-[0.92] font-extrabold text-balance sm:text-6xl md:text-7xl">
            Your next post is one voice note away.
          </h2>
          <p className="max-w-lg text-lg text-ink/75">
            We’re letting people in a few at a time. Grab your spot and Buddy will say hi on WhatsApp when it’s your turn.
          </p>
          <WaitlistForm source="footer" tone="sun" />
        </div>
      </div>
    </section>
  );
}
