'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Doodle, Scribble, Sketch, SketchMascot } from './sketch';

const ease = [0.22, 1, 0.36, 1] as const;

const SUGGESTIONS = [
  'a client cried at my logo reveal because of a sketch i almost deleted',
  'we shipped a feature nobody asked for and it became our most used one',
  'ran my first 10k today after being sick all winter',
];

type Msg = { id: number; from: 'buddy' | 'me'; text: string; pending?: boolean };

/* ------------------------------------------------------------------ demo */

function Bubble({ msg, index, onCopy }: { msg: Msg; index: number; onCopy?: () => void }) {
  const mine = msg.from === 'me';
  return (
    <motion.li
      initial={{ opacity: 0, y: 10, rotate: mine ? 1 : -1 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ duration: 0.35, ease }}
      className={`flex max-w-[88%] items-end gap-2 ${mine ? 'self-end' : 'self-start'}`}
    >
      {!mine ? <SketchMascot className="mb-1 size-8 shrink-0" /> : null}
      <div className="flex flex-col gap-1">
        <Sketch kind="box" seed={20 + index} radius={18} strokeWidth={2} className="px-4 py-2.5">
          {msg.pending && !msg.text ? (
            <span className="inline-flex items-center gap-1 text-pencil">
              writing
              {[0, 1, 2].map((i) => (
                <motion.span key={i} animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.2 }}>
                  .
                </motion.span>
              ))}
            </span>
          ) : (
            <span className="text-[15px] leading-relaxed whitespace-pre-wrap">{msg.text}</span>
          )}
        </Sketch>
        {onCopy ? (
          <button onClick={onCopy} className="self-start px-2 text-[13px] text-pencil underline decoration-dashed underline-offset-4 hover:text-ink">
            copy post
          </button>
        ) : null}
        {mine ? <span className="self-end px-2 text-[12px] text-pencil">you</span> : null}
      </div>
    </motion.li>
  );
}

function Demo() {
  const [msgs, setMsgs] = useState<Msg[]>([
    {
      id: 0,
      from: 'buddy',
      text: 'hey, i’m buddy. tell me something that happened this week, messy is fine. i’ll turn it into a post.',
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<number | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const nextId = useRef(1);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' });
  }, [msgs]);

  async function send(text: string) {
    const clean = text.trim();
    if (!clean || busy) return;
    const meId = nextId.current++;
    const botId = nextId.current++;
    setInput('');
    setBusy(true);
    setMsgs((m) => [...m, { id: meId, from: 'me', text: clean }, { id: botId, from: 'buddy', text: '', pending: true }]);
    const update = (fn: (t: string) => string, pending = true) =>
      setMsgs((m) => m.map((x) => (x.id === botId ? { ...x, text: fn(x.text), pending } : x)));

    try {
      const res = await fetch('/api/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: clean }),
      });
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        update(() => data.error ?? 'something went wrong. try again?', false);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        update((t) => t + chunk);
      }
      update((t) => t, false);
    } catch {
      update(() => 'couldn’t reach buddy. check your connection and try again?', false);
    } finally {
      setBusy(false);
    }
  }

  const started = msgs.length > 1;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between px-5 pt-4 pb-2 text-[13px] text-pencil sm:px-7">
        <span>live demo · this is the real thing</span>
        <span className="hidden sm:inline">in whatsapp it also does reels, threads &amp; scripts</span>
      </div>

      <ul ref={list} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-3 sm:px-7" aria-live="polite">
        {msgs.map((m, i) => (
          <Bubble
            key={m.id}
            msg={m}
            index={i}
            onCopy={
              m.from === 'buddy' && i > 0 && !m.pending && m.text
                ? () => {
                    void navigator.clipboard?.writeText(m.text);
                    setCopied(m.id);
                    setTimeout(() => setCopied(null), 1500);
                  }
                : undefined
            }
          />
        ))}
        <AnimatePresence>
          {!started ? (
            <motion.li exit={{ opacity: 0 }} className="flex flex-wrap gap-2 pl-10">
              {SUGGESTIONS.map((s, i) => (
                <button key={s} onClick={() => void send(s)} className="text-left">
                  <Sketch kind="pill" seed={40 + i} strokeWidth={1.6} className="px-3.5 py-1.5 text-[13px] transition-transform hover:-rotate-1">
                    {s}
                  </Sketch>
                </button>
              ))}
            </motion.li>
          ) : null}
        </AnimatePresence>
      </ul>
      {copied !== null ? (
        <span className="sr-only" role="status">
          post copied
        </span>
      ) : null}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
        className="flex items-center gap-3 px-4 pt-2 pb-4 sm:px-6"
      >
        <Sketch kind="box" seed={60} radius={20} strokeWidth={2} className="min-w-0 flex-1" innerClassName="relative flex">
          <label htmlFor="ramble" className="sr-only">
            Tell buddy what happened
          </label>
          <input
            id="ramble"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={500}
            placeholder="ramble here… what happened this week?"
            className="w-full bg-transparent px-4 py-3 text-[16px] outline-none placeholder:text-pencil/70"
          />
        </Sketch>
        <button type="submit" disabled={busy || !input.trim()} className="shrink-0 disabled:opacity-40" aria-label="Send">
          <Sketch kind="pill" seed={61} strokeWidth={2.2} className="px-4 py-2.5 font-marker text-xl">
            send →
          </Sketch>
        </button>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------- CTA */

function WhatsAppGlyph({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4z" />
      <path d="M9 9.2c.2 2.6 2.4 4.9 5 5.4l1-1.3 1.9.9c-.3 1.3-1.4 2-2.6 1.8-3.4-.6-6-3.3-6.4-6.6-.1-1.2.6-2.2 1.8-2.5l.9 1.9z" />
    </svg>
  );
}

function StartButton({ link }: { link: string }) {
  return (
    <div className="flex items-center gap-4">
      <Doodle kind="arrow-right" className="hidden h-9 w-20 -rotate-6 sm:block" />
      <div className="flex flex-col items-center gap-1">
        <motion.a href={link} target="_blank" rel="noopener noreferrer" whileHover={{ rotate: -1.5, scale: 1.03 }} whileTap={{ scale: 0.97 }}>
          <Sketch
            kind="pill"
            seed={80}
            strokeWidth={3}
            innerClassName="relative flex items-center gap-2.5"
            className="px-7 py-3 font-marker text-[1.75rem] leading-none"
          >
            <WhatsAppGlyph className="size-7" />
            start on whatsapp
          </Sketch>
        </motion.a>
        <span className="text-[13px] text-pencil">free during the beta · no app to install</span>
      </div>
    </div>
  );
}

/** Fallback when no WhatsApp number is configured: email waitlist. */
function Waitlist() {
  const [status, setStatus] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');
  const id = useId();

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
    <div className="flex flex-col items-center gap-1">
      <form onSubmit={submit} className="flex items-center gap-3">
        <Sketch kind="box" seed={90} radius={20} innerClassName="relative flex">
          <label htmlFor={id} className="sr-only">
            Email address
          </label>
          <input
            id={id}
            name="email"
            type="email"
            required
            disabled={status === 'done'}
            placeholder={status === 'done' ? 'you’re on the list!' : 'your email'}
            className="w-56 bg-transparent px-4 py-2.5 text-[16px] outline-none placeholder:text-pencil/70 sm:w-72"
          />
          <input name="company" type="text" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
        </Sketch>
        <button type="submit" disabled={status === 'sending' || status === 'done'}>
          <Sketch kind="pill" seed={91} strokeWidth={3} className="px-5 py-2 font-marker text-2xl">
            {status === 'done' ? 'done ✓' : 'join'}
          </Sketch>
        </button>
      </form>
      <span className={`text-[13px] ${status === 'error' ? 'text-[#b42318]' : 'text-pencil'}`} role={status === 'error' ? 'alert' : undefined}>
        {status === 'error' ? error : 'free during the beta · we’ll invite you on whatsapp'}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ page */

export function Landing({ whatsappLink }: { whatsappLink: string | null }) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-paper">
      <header className="flex items-center justify-between px-5 pt-4 sm:px-8">
        <span className="flex items-center gap-2 font-marker text-2xl">
          <SketchMascot className="size-9" />
          content buddy
        </span>
        <Sketch kind="circle" seed={9} strokeWidth={1.8} className="px-3 py-1 text-[13px]">
          now in beta
        </Sketch>
      </header>

      <main className="flex min-h-0 flex-1 flex-col items-center gap-4 px-4 pt-2 pb-3 sm:px-8 [@media(min-height:760px)]:gap-6">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease }}
          className="flex flex-col items-center text-center"
        >
          <h1 className="font-marker text-[clamp(2.8rem,min(8vw,10dvh),5.5rem)] leading-[0.95]">
            ramble in.{' '}
            <span className="relative inline-block">
              post out.
              <Scribble className="absolute -bottom-2 left-0 h-3 w-full" />
            </span>
          </h1>
          <p className="mt-3 max-w-xl text-[16px] text-pencil sm:text-lg">
            content buddy lives in your whatsapp and turns voice notes and messy thoughts into posts. try it ↓
          </p>
        </motion.div>

        <Sketch kind="frame" seed={5} strokeWidth={3} className="min-h-0 w-full max-w-3xl flex-1" innerClassName="relative block h-full">
          <Demo />
        </Sketch>

        <div className="pt-1">{whatsappLink ? <StartButton link={whatsappLink} /> : <Waitlist />}</div>
      </main>

      <footer className="flex items-center justify-between px-5 pb-3 text-[12px] text-pencil sm:px-8">
        <span>© {new Date().getFullYear()} content buddy</span>
        <span className="hidden sm:inline">only sees what you send it. never your other chats.</span>
      </footer>
    </div>
  );
}
