'use client';

import { PartyPopper } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useId, useState, type FormEvent } from 'react';

type State = { kind: 'idle' } | { kind: 'loading' } | { kind: 'done' } | { kind: 'error'; message: string };

const CONFETTI = ['#FFE14D', '#FF7AB6', '#B9A7FF', '#25D366', '#8FD3FF', '#FF8A3D'];

export function WaitlistForm({
  id,
  source,
  tone = 'light',
  className = '',
}: {
  id?: string;
  source: string;
  tone?: 'light' | 'sun';
  className?: string;
}) {
  const inputId = useId();
  const [state, setState] = useState<State>({ kind: 'idle' });

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState({ kind: 'loading' });
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.get('email'), company: form.get('company'), source }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Try again?');
      setState({ kind: 'done' });
    } catch (err) {
      setState({ kind: 'error', message: err instanceof Error ? err.message : 'Something went wrong. Try again?' });
    }
  }

  return (
    <div id={id} className={`relative w-full max-w-md scroll-mt-28 ${className}`}>
      <AnimatePresence mode="wait" initial={false}>
        {state.kind === 'done' ? (
          <motion.div
            key="done"
            initial={{ opacity: 0, scale: 0.9, rotate: -2 }}
            animate={{ opacity: 1, scale: 1, rotate: -1 }}
            className="sticker relative flex items-center gap-3 bg-leaf px-5 py-4 font-semibold text-ink"
            role="status"
          >
            <PartyPopper className="size-6 shrink-0" strokeWidth={2.25} aria-hidden="true" />
            <span>You’re on the list! We’ll ping you when your spot opens.</span>
            <Confetti />
          </motion.div>
        ) : (
          <motion.form
            key="form"
            onSubmit={onSubmit}
            exit={{ opacity: 0, scale: 0.95 }}
            className="flex flex-col gap-2"
            noValidate={false}
          >
            <label htmlFor={inputId} className="sr-only">
              Email address
            </label>
            <div
              className={`flex items-center gap-1.5 rounded-full border-2 border-ink p-1.5 shadow-hard transition-shadow focus-within:shadow-hard-lg bg-paper`}
            >
              <input
                id={inputId}
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="Your email"
                className="min-w-0 flex-1 bg-transparent px-4 py-2.5 text-base outline-none placeholder:text-ink/40"
              />
              {/* Honeypot: real people never see or fill this. */}
              <input name="company" type="text" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
              <motion.button
                type="submit"
                disabled={state.kind === 'loading'}
                whileHover={{ scale: 1.04, rotate: -1 }}
                whileTap={{ scale: 0.96 }}
                className="shrink-0 cursor-pointer rounded-full border-2 border-ink bg-ink px-5 py-2.5 font-semibold whitespace-nowrap text-sun disabled:opacity-70"
              >
                {state.kind === 'loading' ? 'Saving…' : 'Get early access'}
              </motion.button>
            </div>
            <p className={`px-4 text-sm ${state.kind === 'error' ? 'font-semibold text-[#c0262d]' : tone === 'sun' ? 'text-ink/70' : 'text-ink-soft'}`} role={state.kind === 'error' ? 'alert' : undefined}>
              {state.kind === 'error' ? state.message : 'Free during the beta. No spam, just your invite.'}
            </p>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}

function Confetti() {
  const pieces = Array.from({ length: 22 }, (_, i) => {
    const angle = (i / 22) * Math.PI * 2;
    const dist = 90 + (i % 4) * 28;
    return {
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist - 30,
      r: (i * 47) % 360,
      color: CONFETTI[i % CONFETTI.length],
      round: i % 3 === 0,
    };
  });
  return (
    <div className="pointer-events-none absolute top-1/2 left-1/2" aria-hidden="true">
      {pieces.map((p, i) => (
        <motion.span
          key={i}
          className={`absolute block size-2.5 border border-ink ${p.round ? 'rounded-full' : 'rounded-[2px]'}`}
          style={{ background: p.color }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
          animate={{ x: p.x, y: [0, p.y, p.y + 60], opacity: [1, 1, 0], rotate: p.r }}
          transition={{ duration: 1.3, ease: 'easeOut' }}
        />
      ))}
    </div>
  );
}
