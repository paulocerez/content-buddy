import { Check } from 'lucide-react';
import { Tag } from './ui';
import { WaitlistForm } from './WaitlistForm';

const includes = [
  'daily or weekly check-ins on your schedule',
  'posts, threads and scripts in your voice',
  'raw clips cut into captioned vertical videos',
  'voice brainstorm calls with a recap after',
  'a brand profile and idea board that keep up',
];

function Clouds() {
  const clouds = [
    'top-[8%] left-[-6%] h-40 w-[460px]',
    'top-[22%] right-[-8%] h-48 w-[520px]',
    'top-[58%] left-[4%] h-36 w-[380px]',
    'bottom-[6%] right-[10%] h-40 w-[440px]',
    'bottom-[-6%] left-[30%] h-44 w-[600px]',
  ];
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {clouds.map((c) => (
        <span key={c} className={`absolute rounded-full bg-white/70 blur-2xl ${c}`} />
      ))}
    </div>
  );
}

export function EarlyAccess() {
  return (
    <section
      id="join"
      className="relative scroll-mt-14 overflow-hidden bg-gradient-to-b from-[#3f86d8] via-[#6aa9e8] to-[#a9d0f5] px-5 py-24 sm:px-8 md:py-32"
    >
      <Clouds />
      <div className="relative mx-auto flex max-w-3xl flex-col items-center text-center">
        <Tag className="border-white/40 bg-white/25 text-white">early access</Tag>
        <h2 className="mt-4 font-display text-4xl font-medium text-white sm:text-5xl">get in early</h2>
        <p className="mt-3 text-lg text-white/85">we’re letting people in a few at a time.</p>

        <div className="mt-12 w-full max-w-md rounded-2xl border border-black/10 bg-white p-6 text-left shadow-lift sm:p-8">
          <div className="flex items-center justify-between">
            <span className="text-xl font-medium">beta</span>
            <span className="rounded-full bg-tint-green px-2.5 py-0.5 text-xs font-medium text-leaf-deep">open now</span>
          </div>
          <p className="mt-1 text-[15px] text-ink-soft">everything content buddy can do, while we build it with you.</p>
          <div className="mt-6 flex items-end gap-1.5">
            <span className="text-5xl font-medium tracking-tight">free</span>
            <span className="mb-1.5 text-sm text-muted">during the beta</span>
          </div>
          <div className="mt-6">
            <WaitlistForm source="early-access" />
          </div>
          <div className="mt-7 text-xs font-medium tracking-wider text-muted uppercase">includes</div>
          <ul className="mt-3 flex flex-col gap-2.5 text-[15px]">
            {includes.map((t) => (
              <li key={t} className="flex items-start gap-2.5">
                <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-ink text-white">
                  <Check className="size-2.5" strokeWidth={3.5} />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-8 w-full max-w-2xl rounded-xl bg-[#111] p-5 text-left font-mono text-[13px] leading-relaxed text-[#e6e6e6] shadow-lift">
          <span className="text-leaf">&gt;</span> ps: invites go out in small batches.
          <br />
          <span className="text-leaf">&gt;</span> when it’s your turn, buddy says hi on whatsapp.
          <span className="ml-0.5 inline-block h-4 w-2 translate-y-0.5 animate-pulse bg-[#e6e6e6]" />
        </div>
      </div>
    </section>
  );
}
