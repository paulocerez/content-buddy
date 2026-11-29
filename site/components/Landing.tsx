'use client';

import { ArrowUp, Check, CheckCheck, Play } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { loop, outputs, ticker, type Msg } from '@/lib/demo-content';
import { Mascot } from './ui';
import { Waveform } from './Waveform';

const READ_MS = 1700;
const TYPING_MS = 1200;
const RESTART_MS = 3800;

/* ------------------------------------------------------------------ bubbles */

function Bubble({ msg }: { msg: Msg }) {
  const mine = msg.from === 'me';
  const shell = mine
    ? 'self-end rounded-[22px] rounded-br-md bg-sun text-ink'
    : 'self-start rounded-[22px] rounded-bl-md bg-[#1c1c1a] text-paper ring-1 ring-white/[0.06]';

  switch (msg.kind) {
    case 'voice':
      return (
        <div className={`${shell} flex w-64 items-center gap-3 px-3 py-2.5`}>
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-sun">
            <Play className="ml-0.5 size-4 fill-current" strokeWidth={0} />
          </span>
          <Waveform bars={24} className="h-7 flex-1" barClass="bg-ink/70" />
          <span className="font-mono text-[11px] text-ink/60">0:{msg.seconds}</span>
        </div>
      );
    case 'clip':
      return (
        <div className={`${shell} flex w-64 items-center gap-3 p-2 pr-4`}>
          <span className="grid h-14 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-b from-[#7b766a] to-[#3a3731]">
            <Play className="size-4 fill-sun text-sun" strokeWidth={0} />
          </span>
          <span className="flex flex-col">
            <span className="text-sm font-semibold">{msg.name}</span>
            <span className="font-mono text-[11px] text-ink/60">{msg.length} · 312 MB</span>
          </span>
        </div>
      );
    case 'text':
      return (
        <div className={`${shell} max-w-[85%] px-4 py-2.5 text-[15px]`}>
          {msg.text}
          {mine ? <CheckCheck className="ml-1.5 inline size-3.5 text-ink/70" strokeWidth={2.5} /> : null}
        </div>
      );
    case 'post':
      return (
        <div className={`${shell} flex max-w-[92%] flex-col gap-2.5 p-3`}>
          <span className="px-1 text-[15px]">{msg.intro}</span>
          <div className="rounded-2xl bg-paper p-3.5 text-ink">
            <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold tracking-wider text-ink/45 uppercase">
              <span className="size-1.5 rounded-full bg-[#0a66c2]" /> linkedin draft
            </div>
            <p className="text-[15px] leading-snug font-semibold">{msg.hook}</p>
            <p className="mt-1.5 text-sm leading-snug text-ink/65">{msg.body}</p>
          </div>
        </div>
      );
    case 'reel':
      return (
        <div className={`${shell} flex flex-col gap-2.5 p-3`}>
          <span className="px-1 text-[15px]">{msg.intro}</span>
          <div className="relative aspect-[9/14] w-40 overflow-hidden rounded-2xl bg-gradient-to-b from-[#4a473f] to-[#0f0f0e]">
            <span className="absolute inset-x-2 top-2.5 rounded-md bg-sun px-1.5 py-1 text-center text-[11px] leading-tight font-bold text-ink">
              {msg.hook}
            </span>
            <span className="absolute inset-x-2 bottom-4 text-center text-[15px] leading-tight font-bold">{msg.caption}</span>
            <span className="absolute right-2 bottom-1.5 left-2 h-0.5 overflow-hidden rounded-full bg-white/20">
              <motion.span
                className="block h-full bg-sun"
                initial={{ width: '0%' }}
                animate={{ width: '100%' }}
                transition={{ duration: 4, ease: 'linear', repeat: Infinity }}
              />
            </span>
          </div>
          <div className="flex gap-1.5">
            {msg.buttons.map((b, i) => (
              <span
                key={b}
                className={`flex-1 rounded-full px-3 py-1.5 text-center text-[13px] font-semibold ${
                  i === 0 ? 'bg-sun text-ink' : 'text-paper ring-1 ring-white/15'
                }`}
              >
                {b}
              </span>
            ))}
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
      className="flex items-center gap-1 self-start rounded-[22px] rounded-bl-md bg-[#1c1c1a] px-4 py-3.5 ring-1 ring-white/[0.06]"
      aria-hidden="true"
    >
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="size-2 rounded-full bg-paper/40"
          animate={{ y: [0, -4, 0] }}
          transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </motion.div>
  );
}

/* ---------------------------------------------------------------- headline */

function RotatingWord() {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setI((n) => (n + 1) % outputs.length), 2200);
    return () => clearInterval(t);
  }, [reduce]);

  return (
    <motion.span layout className="relative inline-flex overflow-hidden pr-[0.08em] align-bottom">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={outputs[i]}
          initial={{ y: '90%', opacity: 0, filter: 'blur(8px)' }}
          animate={{ y: '0%', opacity: 1, filter: 'blur(0px)' }}
          exit={{ y: '-90%', opacity: 0, filter: 'blur(8px)' }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="inline-block"
        >
          {outputs[i]}
        </motion.span>
      </AnimatePresence>
    </motion.span>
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
        className="group flex items-center gap-2 rounded-full bg-ink p-1.5 pl-5 shadow-[0_24px_48px_-20px_rgba(10,10,10,.6)] ring-1 ring-ink transition-shadow focus-within:ring-4 focus-within:ring-ink/20"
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
          className="min-w-0 flex-1 bg-transparent py-2.5 text-[16px] text-paper outline-none placeholder:text-paper/40 disabled:placeholder:text-sun"
        />
        {/* Honeypot: real people never see or fill this. */}
        <input name="company" type="text" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
        <motion.button
          type="submit"
          aria-label="Join the waitlist"
          disabled={status === 'sending' || status === 'done'}
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.92 }}
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-sun text-ink disabled:cursor-default"
        >
          {status === 'done' ? <Check className="size-5" strokeWidth={3} /> : <ArrowUp className="size-5" strokeWidth={3} />}
        </motion.button>
      </form>
      <p
        className={`mt-3 pl-5 text-[13px] ${status === 'error' ? 'font-semibold text-[#b42318]' : 'text-ink/60'}`}
        role={status === 'error' ? 'alert' : undefined}
      >
        {status === 'error' ? error : 'free during the beta · works inside whatsapp · no app to install'}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------- ticker */

function Ticker() {
  const row = [...ticker, ...ticker];
  return (
    <div className="relative overflow-hidden bg-ink py-3 text-sun" aria-hidden="true">
      <div className="flex w-max animate-[marquee_36s_linear_infinite] items-center gap-8 pr-8 text-[13px] font-semibold tracking-wide whitespace-nowrap uppercase">
        {row.map((t, i) => (
          <span key={i} className="flex items-center gap-8">
            {t}
            <span className="size-1.5 rotate-45 bg-sun" />
          </span>
        ))}
      </div>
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
        <span className="flex items-center gap-2.5 text-[15px] font-bold tracking-tight">
          <Mascot className="size-8" inverted />
          content buddy
        </span>
        <span className="flex items-center gap-2 rounded-full bg-ink px-3 py-1.5 text-[12px] font-semibold text-sun">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-sun opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-sun" />
          </span>
          invite-only beta
        </span>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] gap-5 px-5 pb-5 sm:px-10 lg:grid-cols-[1.1fr_1fr] lg:grid-rows-1 lg:gap-14 lg:pb-8">
        <section className="flex flex-col justify-center gap-6 lg:gap-9">
          <h1 className="text-[clamp(3.2rem,min(9.5vw,15dvh),9.5rem)] leading-[0.86] font-bold tracking-[-0.06em]">
            ramble in.
            <br />
            <span className="font-serif font-normal tracking-[-0.03em] italic">
              <RotatingWord /> out.
            </span>
          </h1>
          <p className="max-w-md text-[17px] leading-relaxed text-ink/75 sm:text-lg">
            content buddy turns your voice notes and raw clips into posts and reels, right inside whatsapp.
          </p>
          <div className="hidden lg:block">
            <Compose onJoined={setJoined} />
          </div>
        </section>

        <section
          aria-label="Example conversation with Content Buddy"
          className="relative flex min-h-0 flex-col overflow-hidden rounded-[2rem] bg-ink shadow-[0_40px_80px_-40px_rgba(10,10,10,.7)] lg:my-4"
        >
          <div className="flex items-center gap-3 border-b border-white/[0.07] px-5 py-3.5">
            <Mascot className="size-8" />
            <div className="leading-tight">
              <div className="text-sm font-semibold text-paper">content buddy</div>
              <div className="text-[12px] text-sun/80">{typing ? 'typing…' : 'online'}</div>
            </div>
            <span className="ml-auto font-mono text-[11px] text-paper/30">whatsapp</span>
          </div>
          <div className="relative flex min-h-0 flex-1 flex-col justify-end gap-2.5 overflow-hidden px-4 pt-6 pb-5 [mask-image:linear-gradient(to_bottom,transparent,black_18%)] sm:px-5">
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
          </div>
        </section>

        <div className="lg:hidden">
          <Compose onJoined={setJoined} />
        </div>
      </main>

      <Ticker />
    </div>
  );
}
