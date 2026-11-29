'use client';

import { ArrowRight, Check } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useId, useState, type FormEvent } from 'react';

type State = { kind: 'idle' } | { kind: 'loading' } | { kind: 'done' } | { kind: 'error'; message: string };

export function WaitlistForm({
  id,
  source,
  dark = false,
  className = '',
}: {
  id?: string;
  source: string;
  dark?: boolean;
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
      if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Please try again.');
      setState({ kind: 'done' });
    } catch (err) {
      setState({ kind: 'error', message: err instanceof Error ? err.message : 'Something went wrong. Please try again.' });
    }
  }

  const shell = dark
    ? 'border-paper/15 bg-paper/5 focus-within:border-paper/40'
    : 'border-line bg-paper shadow-soft focus-within:border-ink/30';
  const hint = dark ? 'text-paper/50' : 'text-ink-soft';

  return (
    <div id={id} className={`relative w-full max-w-md scroll-mt-28 ${className}`}>
      <AnimatePresence mode="wait" initial={false}>
        {state.kind === 'done' ? (
          <motion.div
            key="done"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-sm ${shell}`}
            role="status"
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-leaf text-paper">
              <Check className="size-4" strokeWidth={3} />
            </span>
            <span className={dark ? 'text-paper' : ''}>
              <span className="font-medium">You’re on the list.</span>{' '}
              <span className={hint}>We’ll message you when your spot opens.</span>
            </span>
          </motion.div>
        ) : (
          <motion.form key="form" onSubmit={onSubmit} exit={{ opacity: 0 }} className="flex flex-col gap-2.5">
            <label htmlFor={inputId} className="sr-only">
              Email address
            </label>
            <div className={`flex items-center gap-1.5 rounded-full border p-1.5 transition-colors ${shell}`}>
              <input
                id={inputId}
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="Your email"
                className={`min-w-0 flex-1 bg-transparent px-4 py-2 text-[15px] outline-none ${
                  dark ? 'text-paper placeholder:text-paper/40' : 'placeholder:text-ink/40'
                }`}
              />
              {/* Honeypot: real people never see or fill this. */}
              <input name="company" type="text" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
              <button
                type="submit"
                disabled={state.kind === 'loading'}
                className={`group flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-medium whitespace-nowrap transition-opacity hover:opacity-90 disabled:opacity-60 ${
                  dark ? 'bg-sun text-ink' : 'bg-ink text-paper'
                }`}
              >
                {state.kind === 'loading' ? 'Joining…' : 'Get early access'}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
              </button>
            </div>
            <p
              className={`px-4 text-[13px] ${state.kind === 'error' ? 'font-medium text-[#d93036]' : hint}`}
              role={state.kind === 'error' ? 'alert' : undefined}
            >
              {state.kind === 'error' ? state.message : 'Free during the beta. We’ll only email you about your invite.'}
            </p>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
