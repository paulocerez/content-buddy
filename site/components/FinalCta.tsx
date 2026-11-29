import { Mascot } from './ui';
import { WaitlistForm } from './WaitlistForm';

export function FinalCta() {
  return (
    <section id="join" className="scroll-mt-20 px-5 pb-16 sm:px-8">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-ink px-6 py-20 text-center text-paper sm:px-12 md:py-28">
        <div className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[640px] -translate-x-1/2 rounded-full bg-sun/20 blur-3xl" />
        <div className="relative flex flex-col items-center gap-6">
          <Mascot className="size-12" />
          <h2 className="max-w-2xl font-display text-4xl leading-[1.02] font-semibold text-balance sm:text-5xl">
            Your next post is one voice note away.
          </h2>
          <p className="max-w-md text-lg text-paper/60">
            We’re inviting people in small batches. Join the waitlist and we’ll message you on WhatsApp when it’s your turn.
          </p>
          <WaitlistForm source="footer" dark className="mt-2" />
        </div>
      </div>
    </section>
  );
}
