'use client';

import { ArrowUp, Check, CheckCheck, Play } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { loop, type Msg } from '@/lib/demo-content';
import { Mascot } from './ui';
import { Waveform } from './Waveform';

const READ_MS = 1700;
const TYPING_MS = 1200;
const RESTART_MS = 3800;

/* ------------------------------------------------------------------ bubbles */

function Bubble({ msg }: { msg: Msg }) {
  const mine = msg.from === 'me';
  const shell = mine
    ? 'self-end rounded-[22px] rounded-br-md bg-ink text-paper'
    : 'self-start rounded-[22px] rounded-bl-md bg-paper text-ink';

  switch (msg.kind) {
    case 'voice':
      return (
        <div className={`${shell} flex w-64 items-center gap-3 px-3 py-2.5 shadow-bubble`}>
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sun text-ink">
            <Play className="ml-0.5 size-4 fill-current" strokeWidth={0} />
          </span>
          <Waveform bars={24} className="h-7 flex-1" barClass="bg-paper/70" />
          <span className="font-mono text-[11px] text-paper/60">0:{msg.seconds}</span>
        </div>
      );
    case 'clip':
      return (
        <div className={`${shell} flex w-64 items-center gap-3 p-2 pr-4 shadow-bubble`}>
          <span className="relative grid h-14 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-b from-[#a19c90] to-[#56524a]">
            <Play className="size-4 fill-paper text-paper" strokeWidth={0} />
          </span>
          <span className="flex flex-col">
            <span className="text-sm font-medium">{msg.name}</span>
            <span className="font-mono text-[11px] text-paper/60">{msg.length} · 312 MB</span>
          </span>
        </div>
      );
    case 'text':
      return (
        <div className={`${shell} max-w-[85%] px-4 py-2.5 text-[15px] shadow-bubble`}>
          {msg.text}
          {mine ? <CheckCheck className="ml-1.5 inline size-3.5 text-sun" strokeWidth={2.5} /> : null}
        </div>
      );
    case 'post':
      return (
        <div className={`${shell} flex max-w-[92%] flex-col gap-2.5 p-3 shadow-bubble`}>
          <span className="px-1 text-[15px]">{msg.intro}</span>
          <div className="rounded-2xl bg-[#f6f3e7] p-3.5">
            <p className="text-[15px] leading-snug font-semibold">{msg.hook}</p>
            <p className="mt-1.5 text-sm leading-snug text-ink/65">{msg.body}</p>
            <p className="mt-3 text-[11px] font-medium tracking-wide text-ink/40 uppercase">linkedin · saved to drafts</p>
          </div>
        </div>
      );
    case 'reel':
      return (
        <div className={`${shell} flex flex-col gap-2.5 p-3 shadow-bubble`}>
          <span className="px-1 text-[15px]">{msg.intro}</span>
          <div className="flex flex-col gap-2">
            <div className="relative aspect-[9/14] w-36 overflow-hidden rounded-2xl bg-gradient-to-b from-[#3b3a37] to-[#0f0f0e]">
              <span className="absolute inset-x-2 top-2.5 rounded-md bg-sun px-1.5 py-1 text-center text-[11px] leading-tight font-semibold">
                {msg.hook}
              </span>
              <span className="absolute inset-x-2 bottom-3 text-center text-sm leading-tight font-semibold text-paper">
                {msg.caption}
              </span>
            </div>
            <div className="flex gap-1.5">
              {msg.buttons.map((b) => (
                <span key={b} className="flex-1 rounded-full border border-ink/15 px-3 py-1.5 text-center text-[13px] font-medium">
                  {b}
                </span>
              ))}
            </div>
          </div>
        </div>
      );
  }
}

function Typing() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="flex items-center gap-1 self-start rounded-[22px] rounded-bl-md bg-paper px-4 py-3.5 shadow-bubble"
      aria-hidden="true"
    >
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="size-2 rounded-full bg-ink/35"
          animate={{ y: [0, -4, 0] }}
          transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </motion.div>
  );
}

/* --------------------------------------------------------------------- chat */

function useLoop(paused: boolean) {
  const reduce = useReducedMotion();
  const [count, setCount] = useState(1);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    if (reduce || paused) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (count >= loop.length) {
      timers.push(setTimeout(() => setCount(1), RESTART_MS));
    } else if (loop[count]!.from === 'buddy') {
      timers.push(setTimeout(() => setTyping(true), READ_MS * 0.5));
      timers.push(
        setTimeout(() => {
          setTyping(false);
          setCount((c) => c + 1);
        }, READ_MS * 0.5 + TYPING_MS),
      );
    } else {
      timers.push(setTimeout(() => setCount((c) => c + 1), READ_MS));
    }
    return () => timers.forEach(clearTimeout);
  }, [count, paused, reduce]);

  return { shown: reduce ? loop : loop.slice(0, count), typing: typing && !paused };
}

/* ------------------------------------------------------------------ compose */

type Status = 'idle' | 'sending' | 'done' | 'error';

function Compose({ onJoined }: { onJoined: (email: string) => void }) {
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');
  const inputId = useId();

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get('email') ?? '').trim();
    setStatus('sending');
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, company: form.get('company'), source: 'home' }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Try again?');
      setStatus('done');
      onJoined(email);
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again?');
    }
  }

  return (
    <div className="w-full max-w-md">
      <form
        onSubmit={submit}
        className="flex items-center gap-2 rounded-full bg-paper p-1.5 pl-5 shadow-[0_1px_0_rgba(10,10,10,.1),0_18px_40px_-18px_rgba(10,10,10,.45)]"
      >
        <label htmlFor={inputId} className="sr-only">
          Email address
        </label>
        <input
          id={inputId}
          name="email"
          type="email"
          required
          autoComplete="email"
          disabled={status === 'done'}
          placeholder={status === 'done' ? 'you’re on the list' : 'your email, we’ll send an invite'}
          className="min-w-0 flex-1 bg-transparent py-2.5 text-[16px] outline-none placeholder:text-ink/40 disabled:placeholder:text-ink/60"
        />
        {/* Honeypot: real people never see or fill this. */}
        <input name="company" type="text" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
        <motion.button
          type="submit"
          aria-label="Join the waitlist"
          disabled={status === 'sending' || status === 'done'}
          whileTap={{ scale: 0.92 }}
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-ink text-sun transition-transform hover:scale-105 disabled:cursor-default disabled:hover:scale-100"
        >
          {status === 'done' ? <Check className="size-5" strokeWidth={2.5} /> : <ArrowUp className="size-5" strokeWidth={2.5} />}
        </motion.button>
      </form>
      <p className={`mt-3 pl-5 text-[13px] ${status === 'error' ? 'font-medium text-[#b42318]' : 'text-ink/55'}`} role={status === 'error' ? 'alert' : undefined}>
        {status === 'error' ? error : 'free during the beta · works inside whatsapp · no app to install'}
      </p>
    </div>
  );
}

/* --------------------------------------------------------------------- page */

export function Landing() {
  const [joined, setJoined] = useState<string | null>(null);
  const { shown, typing } = useLoop(!!joined);

  const extra: Msg[] = joined
    ? [
        { id: 'j1', from: 'me', kind: 'text', text: joined },
        { id: 'j2', from: 'buddy', kind: 'text', text: 'you’re on the list! i’ll message you on whatsapp when your spot opens.' },
      ]
    : [];
  const messages = [...shown, ...extra];

  return (
    <div className="grain relative flex h-dvh flex-col overflow-hidden">
      <header className="flex items-center justify-between px-5 py-5 sm:px-10">
        <span className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
          <Mascot className="size-7" />
          content buddy
        </span>
        <span className="flex items-center gap-2 text-[13px] font-medium text-ink/70">
          <span className="size-2 rounded-full bg-leaf ring-2 ring-paper/60" />
          invite-only beta
        </span>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] gap-6 px-5 pb-4 sm:px-10 lg:grid-cols-[1.15fr_1fr] lg:grid-rows-1 lg:gap-12">
        <section className="flex flex-col justify-center gap-6 lg:gap-9">
          <h1 className="text-[clamp(3.2rem,min(9.5vw,15dvh),9.5rem)] leading-[0.86] font-semibold tracking-[-0.055em]">
            ramble in.
            <br />
            <span className="font-serif font-normal tracking-[-0.03em] italic">post out.</span>
          </h1>
          <p className="max-w-md text-[17px] leading-relaxed text-ink/70 sm:text-lg">
            content buddy turns your voice notes and raw clips into posts and reels, right inside whatsapp.
          </p>
          <div className="hidden lg:block">
            <Compose onJoined={setJoined} />
          </div>
        </section>

        <section
          aria-label="Example conversation with Content Buddy"
          className="relative flex min-h-0 flex-col justify-end gap-2.5 overflow-hidden pb-2 [mask-image:linear-gradient(to_bottom,transparent,black_22%)] lg:py-10"
        >
          <AnimatePresence initial={false} mode="popLayout">
            {messages.map((m) => (
              <motion.div
                key={m.id}
                layout
                initial={{ opacity: 0, y: 18, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.2 } }}
                transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                style={{ originX: m.from === 'me' ? 1 : 0 }}
                className="flex flex-col"
              >
                <Bubble msg={m} />
              </motion.div>
            ))}
            {typing ? <Typing key="typing" /> : null}
          </AnimatePresence>
        </section>

        <div className="lg:hidden">
          <Compose onJoined={setJoined} />
        </div>
      </main>

      <footer className="flex items-center justify-between px-5 py-4 text-xs text-ink/50 sm:px-10">
        <span>© {new Date().getFullYear()} content buddy</span>
        <span className="hidden sm:inline">only sees what you send it. never your other chats.</span>
      </footer>
    </div>
  );
}
