'use client';

import { Check, Flame, Lightbulb, Mic, Moon, Palette, PhoneOff, Scissors, Sparkles, Zap } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import {
  brandProfile,
  callLines,
  callRecap,
  captionWords,
  draftFormats,
  videoSteps,
  type ChatMessage,
} from '@/lib/demo-content';
import { Bubble, Waveform } from './Chat';
import { Mascot } from './ui';

function Appear({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, type: 'spring', stiffness: 320, damping: 26 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function MiniChat({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`chat-wallpaper flex flex-col gap-2 rounded-3xl border-2 border-ink p-3 ${className}`}>
      <div className="mb-1 flex items-center gap-2 border-b border-ink/10 pb-2">
        <Mascot className="size-7" />
        <span className="text-xs font-bold">Content Buddy</span>
        <span className="ml-auto text-[10px] font-semibold text-leaf-deep">online</span>
      </div>
      {children}
    </div>
  );
}

function useTicker(length: number, ms: number, active = true) {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce || !active) return;
    const t = setInterval(() => setI((n) => (n + 1) % length), ms);
    return () => clearInterval(t);
  }, [length, ms, reduce, active]);
  return reduce ? length - 1 : i;
}

/* ---------------------------------------------------------------- Nudges */

const nudgeModes = {
  daily: {
    template: 'Hey Maya, your content check-in is here: what’s one thing a client asked you this week? Reply when you’re ready.',
    buttons: ['Let’s go', 'Not today'],
    reply: 'Let’s go',
    follow: 'Love. Give me the messy version, a voice note is perfect.',
  },
  weekly: {
    template: 'Hey Maya, time to plan this week’s content. You’ve got 2 ideas waiting and one half-drafted. Pick an option below.',
    buttons: ['Plan by chat', 'Call me'],
    reply: 'Call me',
    follow: 'Ringing you now. Tap the link to join, takes 10 minutes tops.',
  },
} as const;

export function NudgeScene() {
  const [mode, setMode] = useState<keyof typeof nudgeModes>('daily');
  const m = nudgeModes[mode];
  const msgs: ChatMessage[] = [
    { id: `${mode}-1`, from: 'buddy', kind: 'buttons', text: m.template, buttons: [...m.buttons], time: '9:00' },
    { id: `${mode}-2`, from: 'me', kind: 'text', text: m.reply, time: '9:03' },
    { id: `${mode}-3`, from: 'buddy', kind: 'text', text: m.follow, time: '9:03' },
  ];

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-[1.25fr_1fr]">
      <MiniChat className="min-h-[360px]">
        <AnimatePresence mode="popLayout">
          {msgs.map((msg, i) => (
            <Appear key={msg.id} delay={0.15 + i * 0.7} className="flex flex-col">
              <Bubble msg={msg} />
            </Appear>
          ))}
        </AnimatePresence>
      </MiniChat>

      <div className="flex flex-col gap-4">
        <Appear delay={0.1} className="sticker rotate-1 bg-sun p-4">
          <div className="mb-3 text-xs font-bold tracking-wider uppercase">Your rhythm</div>
          <div className="flex rounded-full border-2 border-ink bg-paper p-1" role="radiogroup" aria-label="Check-in frequency">
            {(['daily', 'weekly'] as const).map((k) => (
              <button
                key={k}
                role="radio"
                aria-checked={mode === k}
                onClick={() => setMode(k)}
                className="relative flex-1 cursor-pointer rounded-full px-3 py-1.5 text-sm font-bold capitalize"
              >
                {mode === k ? (
                  <motion.span layoutId="nudge-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />
                ) : null}
                <span className={`relative ${mode === k ? 'text-sun' : ''}`}>{k}</span>
              </button>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between text-sm font-semibold">
            <span>At</span>
            <span className="rounded-full border-2 border-ink bg-paper px-3 py-0.5">{mode === 'daily' ? '9:00 am' : 'Sun · 6:00 pm'}</span>
          </div>
        </Appear>

        <Appear delay={0.25} className="sticker -rotate-1 bg-paper p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-bold tracking-wider uppercase">This week</span>
            <span className="flex items-center gap-1 text-sm font-bold"><Flame className="size-4 text-tangerine" strokeWidth={2.5} /> 6-week streak</span>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => {
              const posted = [0, 1, 2, 4].includes(i);
              return (
                <div key={i} className="flex flex-col items-center gap-1">
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.4 + i * 0.06, type: 'spring', stiffness: 500, damping: 18 }}
                    className={`grid size-8 place-items-center rounded-full border-2 border-ink text-xs ${posted ? 'bg-leaf' : i === 5 ? 'bg-lilac' : 'bg-cream'}`}
                  >
                    {posted ? <Check className="size-4" strokeWidth={3} /> : i === 5 ? <Moon className="size-3.5" strokeWidth={2.5} /> : null}
                  </motion.span>
                  <span className="text-[10px] font-semibold text-ink-soft">{d}</span>
                </div>
              );
            })}
          </div>
        </Appear>

        <Appear delay={0.4} className="rounded-2xl border-2 border-dashed border-ink/40 px-4 py-3 text-sm text-ink-soft">
          Skip with one tap. Rest days stay quiet. Buddy never guilt-trips.
        </Appear>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Drafts */

export function DraftScene() {
  const [fmt, setFmt] = useState<(typeof draftFormats)[number]['id']>('post');
  const draft = draftFormats.find((d) => d.id === fmt)!;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Appear className="flex flex-col">
          <Bubble msg={{ id: 'v', from: 'me', kind: 'voice', seconds: 38 }} />
        </Appear>
        <Appear delay={0.3} className="flex-1 rounded-2xl border-2 border-dashed border-ink/30 px-4 py-2.5 text-sm text-ink-soft italic">
          “so ok… the client almost didn’t see sketch four because I nearly cut it, but it had her gran’s handwriting in
          the M and she just… cried?”
        </Appear>
      </div>

      <Appear delay={0.55} className="flex items-center gap-2 self-center text-sm font-bold">
        <motion.span animate={{ rotate: [0, 15, -10, 0] }} transition={{ repeat: Infinity, duration: 2.2 }}>
          <Sparkles className="size-4" strokeWidth={2.5} />
        </motion.span>
        Buddy turns it into…
      </Appear>

      <Appear delay={0.7} className="sticker overflow-hidden bg-paper">
        <div className="flex gap-1 border-b-2 border-ink bg-cream p-2" role="radiogroup" aria-label="Draft format">
          {draftFormats.map((d) => (
            <button
              key={d.id}
              role="radio"
              aria-checked={fmt === d.id}
              onClick={() => setFmt(d.id)}
              className="relative flex-1 cursor-pointer rounded-full px-2 py-1.5 text-xs font-bold whitespace-nowrap sm:text-sm"
            >
              {fmt === d.id ? (
                <motion.span layoutId="fmt-pill" className="absolute inset-0 rounded-full border-2 border-ink bg-bubblegum" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />
              ) : null}
              <span className="relative">{d.label}</span>
            </button>
          ))}
        </div>
        <div className="min-h-[220px] p-5">
          <AnimatePresence mode="wait">
            <motion.div key={fmt} className="flex flex-col gap-2.5 text-[15px] leading-relaxed">
              {draft.body.map((p, i) => (
                <motion.p
                  key={p}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ delay: i * 0.12 }}
                  className={i === 0 ? 'font-bold' : ''}
                >
                  {p}
                </motion.p>
              ))}
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t-2 border-ink/10 px-5 py-3 text-xs font-semibold text-ink-soft">
          <span className="flex items-center gap-1 rounded-full bg-leaf/30 px-2.5 py-1 text-ink"><Check className="size-3.5" strokeWidth={3} /> Sounds like you</span>
          <span className="flex items-center gap-1 rounded-full bg-sun/60 px-2.5 py-1 text-ink"><Check className="size-3.5" strokeWidth={3} /> No hustle-speak</span>
          <span className="ml-auto">Saved to drafts</span>
        </div>
      </Appear>
    </div>
  );
}

/* ---------------------------------------------------------------- Video */

export function VideoScene() {
  const word = useTicker(captionWords.length + 3, 420);
  const [revised, setRevised] = useState<null | 'approve' | 'punchier'>(null);

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-5">
        <Appear className="flex flex-col gap-2">
          <span className="text-xs font-bold tracking-wider text-ink-soft uppercase">You send</span>
          <motion.div
            animate={{ rotate: [-1.5, 1, -1, 1.5, -1.5] }}
            transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
            className="relative aspect-[9/14] overflow-hidden rounded-2xl border-2 border-ink bg-gradient-to-b from-[#6b6660] to-[#3a3632] shadow-hard"
          >
            <div className="absolute inset-0 bg-dots opacity-20" />
            <div className="absolute top-2 left-2 rounded bg-ink/60 px-1.5 py-0.5 font-mono text-[10px] text-paper">IMG_4821.MOV</div>
            <div className="absolute inset-x-2 bottom-2 flex flex-col gap-1 text-[11px] leading-tight text-paper/90">
              <span>
                <s className="opacity-60">um, so, like</s> I almost binned this sketch…
              </span>
              <div className="flex justify-between font-mono text-[10px] text-paper/60">
                <span>2:14</span>
                <span>312 MB</span>
              </div>
            </div>
          </motion.div>
        </Appear>

        <Appear delay={0.3} className="flex flex-col items-center gap-1">
          <motion.span
            className="grid size-11 place-items-center rounded-full border-2 border-ink bg-sun shadow-hard-sm"
            animate={{ rotate: [0, -12, 0] }}
            transition={{ repeat: Infinity, duration: 1.6 }}
            aria-hidden="true"
          >
            <Scissors className="size-5" strokeWidth={2.5} />
          </motion.span>
        </Appear>

        <Appear delay={0.5} className="flex flex-col gap-2">
          <span className="text-xs font-bold tracking-wider text-ink-soft uppercase">You get</span>
          <div className="relative aspect-[9/14] overflow-hidden rounded-2xl border-2 border-ink bg-gradient-to-br from-bubblegum via-tangerine to-sun shadow-hard">
            <div className="absolute inset-0 bg-dots opacity-30" />
            <div className="absolute inset-x-2 top-3 -rotate-2 rounded-lg border-2 border-ink bg-sun px-2 py-1 text-center font-display text-sm leading-tight font-extrabold sm:text-base">
              I almost binned this sketch
            </div>
            <div className="absolute inset-x-2 bottom-8 flex flex-wrap justify-center gap-x-1.5 gap-y-0.5 text-center font-display text-base leading-tight font-extrabold text-paper [text-shadow:0_2px_0_#14110F] sm:text-xl">
              {captionWords.map((w, i) => (
                <span key={i} className={`transition-colors duration-150 ${i === word ? 'text-sun' : i < word ? 'text-paper' : 'text-paper/45'}`}>
                  {w}
                </span>
              ))}
            </div>
            <div className="absolute right-2 bottom-2 left-2 h-1 overflow-hidden rounded-full bg-ink/30">
              <motion.div
                className="h-full bg-paper"
                animate={{ width: `${(Math.min(word, captionWords.length) / captionWords.length) * 100}%` }}
              />
            </div>
            <div className="absolute top-12 right-2 rounded bg-ink/70 px-1.5 py-0.5 text-[10px] font-semibold text-paper">0:27 · 9:16</div>
          </div>
        </Appear>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {videoSteps.map((s, i) => (
          <motion.span
            key={s}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.7 + i * 0.25 }}
            className="flex items-center gap-1 rounded-full border-2 border-ink bg-paper px-2.5 py-1 text-xs font-bold"
          >
            <Check className="size-3.5 text-leaf-deep" strokeWidth={3} /> {s}
          </motion.span>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          {(
            [
              ['approve', 'Approve', Check],
              ['punchier', 'Make it punchier', Zap],
            ] as const
          ).map(([k, label, Icon]) => (
            <motion.button
              key={k}
              whileTap={{ scale: 0.95 }}
              onClick={() => setRevised(k)}
              className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-2xl border-2 border-ink px-3 py-2.5 text-sm font-bold shadow-hard-sm transition-colors ${
                revised === k ? 'bg-ink text-sun' : 'bg-paper hover:bg-sun'
              }`}
            >
              <Icon className="size-4" strokeWidth={2.75} />
              {label}
            </motion.button>
          ))}
        </div>
        <AnimatePresence mode="wait">
          {revised ? (
            <motion.div
              key={revised}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-start gap-2 rounded-2xl bg-cream p-3 text-sm"
            >
              <Mascot className="size-6 shrink-0" mood="wink" />
              {revised === 'approve'
                ? 'Yay! Here’s your HD download + a caption ready to paste. Posting today?'
                : 'On it: cutting the intro to 1 second and speeding up the sketch flips. New preview in a minute.'}
            </motion.div>
          ) : (
            <p className="px-1 text-xs text-ink-soft">Try it: give feedback like you’d text a friend.</p>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Call */

export function CallScene() {
  const reduce = useReducedMotion();
  const [secs, setSecs] = useState(724);
  const line = useTicker(callLines.length + 2, 1600);
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [reduce]);
  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-[1fr_1fr]">
      <Appear className="flex flex-col items-center gap-5 rounded-3xl border-2 border-ink bg-ink p-6 text-paper shadow-hard">
        <div className="text-xs font-bold tracking-wider text-paper/60 uppercase">Ideation call · {mm}:{ss}</div>
        <div className="relative grid size-32 place-items-center">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="absolute inset-0 rounded-full border-2 border-sun"
              initial={{ scale: 0.7, opacity: 0.7 }}
              animate={{ scale: 1.5, opacity: 0 }}
              transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.8, ease: 'easeOut' }}
            />
          ))}
          <Mascot className="relative size-24" />
        </div>
        <Waveform bars={32} className="h-10 w-full" playing barClass="bg-sun" seed={3} />
        <div className="flex min-h-[92px] w-full flex-col gap-1.5 text-sm">
          {callLines.map((l, i) =>
            i <= line ? (
              <motion.p
                key={i}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className={l.who === 'Buddy' ? 'text-sun' : 'text-paper/80'}
              >
                <span className="font-bold">{l.who}:</span> {l.text}
              </motion.p>
            ) : null,
          )}
        </div>
        <div className="flex gap-4">
          <span className="grid size-11 place-items-center rounded-full bg-paper/15 text-paper" aria-hidden="true">
            <Mic className="size-5" strokeWidth={2.25} />
          </span>
          <span className="grid size-11 place-items-center rounded-full bg-[#e5484d] text-paper" aria-hidden="true">
            <PhoneOff className="size-5" strokeWidth={2.25} />
          </span>
        </div>
      </Appear>

      <div className="flex flex-col gap-3">
        <Appear delay={0.3} className="text-xs font-bold tracking-wider text-ink-soft uppercase">
          After you hang up
        </Appear>
        <MiniChat>
          <Appear delay={0.6} className="flex flex-col">
            <Bubble msg={{ id: 'recap', from: 'buddy', kind: 'list', text: callRecap.text, items: callRecap.items, time: '6:14' }} />
          </Appear>
          <Appear delay={1.1} className="flex flex-col">
            <Bubble msg={{ id: 'r2', from: 'me', kind: 'text', text: 'let’s script the invoice one', time: '6:15' }} />
          </Appear>
        </MiniChat>
        <Appear delay={1.3} className="rounded-2xl border-2 border-dashed border-ink/40 px-4 py-3 text-sm text-ink-soft">
          Opens in your browser from a link in the chat. No app, no account, just talk.
        </Appear>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Memory */

export function MemoryScene() {
  const p = brandProfile;
  const colColors: Record<string, string> = { Idea: 'bg-sun', Drafted: 'bg-bubblegum', Posted: 'bg-leaf' };
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-[1fr_1.1fr]">
      <Appear className="sticker -rotate-1 bg-paper p-5">
        <div className="mb-4 flex items-center gap-3">
          <span className="grid size-12 place-items-center rounded-full border-2 border-ink bg-bubblegum"><Palette className="size-6" strokeWidth={2.25} /></span>
          <div>
            <div className="font-display text-lg font-bold">{p.name}</div>
            <div className="text-xs text-ink-soft">Brand profile · updated today</div>
          </div>
        </div>
        <dl className="flex flex-col gap-3 text-sm">
          <div>
            <dt className="text-xs font-bold tracking-wider text-ink-soft uppercase">Talking to</dt>
            <dd className="font-semibold">{p.audience}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold tracking-wider text-ink-soft uppercase">Sounds like</dt>
            <dd className="font-semibold">{p.voice}</dd>
          </div>
          <div>
            <dt className="mb-1.5 text-xs font-bold tracking-wider text-ink-soft uppercase">Loves posting about</dt>
            <dd className="flex flex-wrap gap-1.5">
              {p.topics.map((t, i) => (
                <motion.span
                  key={t}
                  initial={{ scale: 0, rotate: -10 }}
                  animate={{ scale: 1, rotate: i % 2 ? 2 : -2 }}
                  transition={{ delay: 0.3 + i * 0.08, type: 'spring', stiffness: 400, damping: 14 }}
                  className="rounded-full border-2 border-ink bg-lilac px-2.5 py-0.5 text-xs font-bold"
                >
                  {t}
                </motion.span>
              ))}
            </dd>
          </div>
          <div>
            <dt className="mb-1.5 text-xs font-bold tracking-wider text-ink-soft uppercase">Never says</dt>
            <dd className="flex flex-wrap gap-1.5">
              {p.never.map((t) => (
                <span key={t} className="rounded-full border-2 border-ink/30 px-2.5 py-0.5 text-xs font-semibold text-ink-soft line-through decoration-[#e5484d] decoration-2">
                  {t}
                </span>
              ))}
            </dd>
          </div>
        </dl>
      </Appear>

      <div className="flex flex-col gap-3">
        <Appear delay={0.2} className="flex items-center gap-2 text-sm font-bold">
          <Lightbulb className="size-4" strokeWidth={2.5} /> Idea board
        </Appear>
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(p.board).map(([col, items], ci) => (
            <div key={col} className="flex flex-col gap-2 rounded-2xl bg-cream p-2">
              <span className={`self-start rounded-full border-2 border-ink px-2 py-0.5 text-[11px] font-bold ${colColors[col]}`}>{col}</span>
              {items.map((it, i) => (
                <Appear key={it} delay={0.4 + ci * 0.2 + i * 0.1} className="rounded-xl border-2 border-ink bg-paper p-2 text-xs leading-snug font-semibold shadow-hard-sm">
                  {it}
                </Appear>
              ))}
            </div>
          ))}
        </div>
        <Appear delay={1} className="flex items-start gap-2 rounded-2xl border-2 border-ink bg-sun/60 p-3 text-sm">
          <Mascot className="size-6 shrink-0" mood="wink" />
          <span>
            <span className="font-bold">Noted:</span> you’d rather show the process than the polish. I’ll lean into that.
          </span>
        </Appear>
      </div>
    </div>
  );
}
