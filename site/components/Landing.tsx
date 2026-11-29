'use client';

import { ArrowRight, ArrowUp, Check, Play } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { examples, outputs, type Example } from '@/lib/demo-content';
import { Mascot } from './ui';
import { Waveform } from './Waveform';

const ease = [0.22, 1, 0.36, 1] as const;

function useCycle(length: number, ms: number) {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setI((n) => (n + 1) % length), ms);
    return () => clearInterval(t);
  }, [length, ms, reduce]);
  return i;
}

/* ---------------------------------------------------------------- tagline */

function RotatingWord() {
  const i = useCycle(outputs.length, 2200);
  return (
    <motion.span layout className="relative inline-flex align-bottom">
      <span className="absolute inset-x-[-0.08em] bottom-[0.08em] h-[0.42em] rounded-sm bg-sun" aria-hidden="true" />
      <span className="relative inline-flex overflow-hidden pr-[0.06em]">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={outputs[i]}
            initial={{ y: '90%', opacity: 0 }}
            animate={{ y: '0%', opacity: 1 }}
            exit={{ y: '-90%', opacity: 0 }}
            transition={{ duration: 0.5, ease }}
            className="inline-block"
          >
            {outputs[i]}
          </motion.span>
        </AnimatePresence>
      </span>
    </motion.span>
  );
}

/* ------------------------------------------------------------ in → out demo */

function Input({ input }: { input: Example['input'] }) {
  const base = 'rounded-[18px] rounded-br-md bg-sun px-3 py-2.5 text-left text-ink';
  if (input.kind === 'voice')
    return (
      <div className={`${base} flex w-52 items-center gap-2.5`}>
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ink text-sun">
          <Play className="ml-0.5 size-3 fill-current" strokeWidth={0} />
        </span>
        <Waveform bars={18} className="h-6 flex-1" barClass="bg-ink/70" />
        <span className="font-mono text-[10px] text-ink/60">0:{input.seconds}</span>
      </div>
    );
  if (input.kind === 'clip')
    return (
      <div className={`${base} flex w-52 items-center gap-2.5`}>
        <span className="grid h-10 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-b from-[#7b766a] to-[#3a3731]">
          <Play className="size-3 fill-sun text-sun" strokeWidth={0} />
        </span>
        <span className="flex flex-col leading-tight">
          <span className="text-[13px] font-semibold">{input.name}</span>
          <span className="font-mono text-[10px] text-ink/60">{input.length} · raw</span>
        </span>
      </div>
    );
  return <div className={`${base} w-52 text-[13px] leading-snug`}>{input.text}</div>;
}

function Output({ output }: { output: Example['output'] }) {
  return (
    <div className="w-64 rounded-2xl border border-line bg-paper p-3.5 text-left shadow-card">
      <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-muted uppercase">
        <span className="size-1.5 rounded-full bg-sun-deep" />
        {output.label}
      </div>
      {output.kind === 'post' ? (
        <>
          <p className="text-[13px] leading-snug font-semibold">{output.hook}</p>
          <p className="mt-1 text-[12px] leading-snug text-ink/60">{output.body}</p>
        </>
      ) : output.kind === 'reel' ? (
        <div className="flex items-center gap-3">
          <div className="relative aspect-[9/14] w-14 shrink-0 overflow-hidden rounded-lg bg-gradient-to-b from-[#4a473f] to-[#0f0f0e]">
            <span className="absolute inset-x-1 top-1 rounded-sm bg-sun px-0.5 text-center text-[6px] leading-tight font-bold">
              {output.hook}
            </span>
            <span className="absolute inset-x-1 bottom-1.5 text-center text-[7px] leading-tight font-bold text-paper">
              {output.caption}
            </span>
          </div>
          <p className="text-[12px] leading-snug text-ink/70">
            hook up front, ums trimmed, captions burned in. <span className="font-semibold text-ink">approve?</span>
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {output.lines.map((l) => (
            <p key={l} className="text-[12px] leading-snug first:font-semibold first:text-ink text-ink/70">
              {l}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

function Demo() {
  const i = useCycle(examples.length, 3600);
  const ex = examples[i]!;
  return (
    <div className="flex h-[210px] items-center justify-center sm:h-[150px]" aria-label="Examples of what Content Buddy makes">
      <AnimatePresence mode="wait">
        <motion.div
          key={ex.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.4, ease }}
          className="flex flex-col items-center gap-2.5 sm:flex-row sm:gap-5"
        >
          <Input input={ex.input} />
          <motion.span
            initial={{ x: -6, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.25, duration: 0.4 }}
            className="hidden text-muted sm:block"
          >
            <ArrowRight className="size-5" strokeWidth={1.75} />
          </motion.span>
          <motion.div initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.45, duration: 0.45, ease }}>
            <Output output={ex.output} />
          </motion.div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/* --------------------------------------------------------------------- CTA */

function WhatsAppGlyph({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21c5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm0 18.15a8.23 8.23 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24 4.54 0 8.24 3.7 8.24 8.24 0 4.54-3.7 8.24-8.24 8.24Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.16.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.29Z" />
    </svg>
  );
}

function StartButton({ link }: { link: string }) {
  return (
    <div className="flex flex-col items-center gap-2.5">
      <motion.a
        href={link}
        target="_blank"
        rel="noopener noreferrer"
        whileHover={{ y: -1 }}
        whileTap={{ scale: 0.97 }}
        className="btn-sun inline-flex items-center gap-2.5 rounded-full px-7 py-3.5 text-lg font-medium"
      >
        <WhatsAppGlyph className="size-5" />
        start on whatsapp
      </motion.a>
      <span className="text-[13px] text-muted">free during the beta · no app to install</span>
    </div>
  );
}

type Status = 'idle' | 'sending' | 'done' | 'error';

/** Fallback when no WhatsApp number is configured: email waitlist. */
function Waitlist() {
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');
  const inputId = useId();

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setStatus('sending');
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.get('email'), company: form.get('company'), source: 'home' }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Try again?');
      setStatus('done');
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again?');
    }
  }

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-2.5">
      <form onSubmit={submit} className="flex w-full items-center gap-1.5 rounded-full border border-line bg-paper p-1.5 pl-5 shadow-card">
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
          placeholder={status === 'done' ? 'you’re on the list' : 'your email'}
          className="min-w-0 flex-1 bg-transparent py-2 text-[16px] outline-none placeholder:text-muted"
        />
        <input name="company" type="text" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
        <button
          type="submit"
          aria-label="Join the waitlist"
          disabled={status === 'sending' || status === 'done'}
          className="btn-sun grid size-10 shrink-0 cursor-pointer place-items-center rounded-full"
        >
          {status === 'done' ? <Check className="size-5" strokeWidth={2.75} /> : <ArrowUp className="size-5" strokeWidth={2.75} />}
        </button>
      </form>
      <span className={`text-[13px] ${status === 'error' ? 'font-medium text-[#b42318]' : 'text-muted'}`} role={status === 'error' ? 'alert' : undefined}>
        {status === 'error' ? error : status === 'done' ? 'we’ll message you when your spot opens' : 'free during the beta · join the waitlist'}
      </span>
    </div>
  );
}

/* -------------------------------------------------------------------- page */

export function Landing({ whatsappLink }: { whatsappLink: string | null }) {
  return (
    <div className="relative flex h-dvh flex-col overflow-hidden">
      <div
        className="pointer-events-none absolute top-[-30%] left-1/2 h-[70%] w-[90%] -translate-x-1/2 rounded-full bg-sun/25 blur-[120px]"
        aria-hidden="true"
      />

      <header className="relative flex items-center justify-between px-5 py-5 sm:px-8">
        <span className="flex items-center gap-2 text-[15px] font-medium">
          <Mascot className="size-7" />
          content buddy
        </span>
        <span className="flex items-center gap-2 text-[13px] text-muted">
          <span className="size-1.5 rounded-full bg-leaf" />
          now in beta
        </span>
      </header>

      <main className="relative flex min-h-0 flex-1 flex-col items-center justify-center px-5 text-center">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease }}
          className="flex flex-col items-center"
        >
          <h1 className="text-[clamp(3.2rem,min(11vw,13dvh),7.5rem)] leading-none font-medium tracking-[-0.045em]">content buddy</h1>
          <p className="mt-4 text-[clamp(1.6rem,min(4.4vw,5.5dvh),2.6rem)] leading-tight tracking-[-0.02em]">
            ramble in.{' '}
            <span className="font-serif italic">
              <RotatingWord /> out.
            </span>
          </p>
          <p className="mt-4 max-w-md text-[17px] leading-relaxed text-ink/60">
            an ai buddy that lives in your whatsapp and turns voice notes and raw clips into posts and reels.
          </p>
          <div className="mt-9">{whatsappLink ? <StartButton link={whatsappLink} /> : <Waitlist />}</div>
        </motion.div>

        <div className="mt-8 [@media(max-height:700px)]:hidden">
          <Demo />
        </div>
      </main>

      <footer className="relative flex items-center justify-between px-5 py-4 text-xs text-muted sm:px-8">
        <span>© {new Date().getFullYear()} content buddy</span>
        <span className="hidden sm:inline">only sees what you send it. never your other chats.</span>
      </footer>
    </div>
  );
}
