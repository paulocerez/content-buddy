'use client';

import { Check, Lightbulb, Mic, Palette, PhoneOff, Scissors, Sparkles, Zap } from 'lucide-react';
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

const ease = [0.22, 1, 0.36, 1] as const;

function Appear({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4, ease }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function Label({ children }: { children: ReactNode }) {
  return <span className="text-[11px] font-medium tracking-[0.12em] text-ink-soft uppercase">{children}</span>;
}

function MiniChat({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`chat-wallpaper flex flex-col gap-2 rounded-2xl border border-line p-3 ${className}`}>
      <div className="mb-1 flex items-center gap-2 border-b border-ink/5 pb-2">
        <Mascot className="size-6" />
        <span className="text-xs font-semibold">Content Buddy</span>
        <span className="ml-auto text-[10px] font-medium text-leaf-deep">online</span>
      </div>
      {children}
    </div>
  );
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  layoutId,
}: {
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  layoutId: string;
}) {
  return (
    <div className="flex rounded-full bg-ink/5 p-1" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className="relative flex-1 cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap sm:text-sm"
        >
          {value === o.id ? (
            <motion.span
              layoutId={layoutId}
              className="absolute inset-0 rounded-full bg-paper shadow-soft"
              transition={{ type: 'spring', stiffness: 400, damping: 36 }}
            />
          ) : null}
          <span className={`relative ${value === o.id ? 'text-ink' : 'text-ink-soft'}`}>{o.label}</span>
        </button>
      ))}
    </div>
  );
}

function useTicker(length: number, ms: number) {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setI((n) => (n + 1) % length), ms);
    return () => clearInterval(t);
  }, [length, ms, reduce]);
  return reduce ? length - 1 : i;
}

/* ---------------------------------------------------------------- Check-ins */

const nudgeModes = {
  daily: {
    template: 'Hey Maya, your content check-in is here: what’s one thing a client asked you this week? Reply when you’re ready.',
    buttons: ['Let’s go', 'Not today'],
    reply: 'Let’s go',
    follow: 'Great. Give me the rough version, a voice note is perfect.',
  },
  weekly: {
    template: 'Hey Maya, time to plan this week’s content. You have 2 ideas waiting and one draft in progress. Pick an option below.',
    buttons: ['Plan by chat', 'Call me'],
    reply: 'Call me',
    follow: 'Calling you now. Tap the link to join, it takes about 10 minutes.',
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
            <Appear key={msg.id} delay={0.1 + i * 0.5} className="flex flex-col">
              <Bubble msg={msg} />
            </Appear>
          ))}
        </AnimatePresence>
      </MiniChat>

      <div className="flex flex-col gap-4">
        <Appear delay={0.05} className="card flex flex-col gap-3 p-4">
          <Label>Schedule</Label>
          <Segmented
            label="Check-in frequency"
            layoutId="nudge-pill"
            value={mode}
            onChange={setMode}
            options={[
              { id: 'daily', label: 'Daily' },
              { id: 'weekly', label: 'Weekly' },
            ]}
          />
          <div className="flex items-center justify-between text-sm">
            <span className="text-ink-soft">Time</span>
            <span className="font-mono text-[13px]">{mode === 'daily' ? '09:00' : 'Sun 18:00'}</span>
          </div>
        </Appear>

        <Appear delay={0.15} className="card flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between">
            <Label>This week</Label>
            <span className="text-xs text-ink-soft">6-week streak</span>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => {
              const posted = [0, 1, 2, 4].includes(i);
              return (
                <div key={i} className="flex flex-col items-center gap-1.5">
                  <span
                    className={`grid size-8 place-items-center rounded-full ${posted ? 'bg-ink text-paper' : 'bg-ink/5'}`}
                  >
                    {posted ? <Check className="size-3.5" strokeWidth={2.5} /> : null}
                  </span>
                  <span className="text-[10px] text-ink-soft">{d}</span>
                </div>
              );
            })}
          </div>
        </Appear>

        <Appear delay={0.25} className="px-1 text-sm leading-relaxed text-ink-soft">
          Skip any check-in with one tap. Rest days stay quiet.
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
        <Appear delay={0.15} className="flex-1 border-l-2 border-line pl-4 text-sm text-ink-soft italic">
          “So the client almost didn’t see sketch four because I nearly cut it, but it had her grandmother’s
          handwriting in the M…”
        </Appear>
      </div>

      <Appear delay={0.3} className="flex items-center gap-2 text-xs font-medium text-ink-soft">
        <Sparkles className="size-3.5" strokeWidth={2} />
        Drafted in your voice
      </Appear>

      <Appear delay={0.4} className="card overflow-hidden">
        <div className="border-b border-line p-2">
          <Segmented
            label="Draft format"
            layoutId="fmt-pill"
            value={fmt}
            onChange={setFmt}
            options={draftFormats.map((d) => ({ id: d.id, label: d.label }))}
          />
        </div>
        <div className="min-h-[220px] p-5">
          <AnimatePresence mode="wait">
            <motion.div key={fmt} className="flex flex-col gap-2.5 text-[15px] leading-relaxed">
              {draft.body.map((p, i) => (
                <motion.p
                  key={p}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ delay: i * 0.08, duration: 0.3 }}
                  className={i === 0 ? 'font-semibold' : 'text-ink/85'}
                >
                  {p}
                </motion.p>
              ))}
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="flex flex-wrap items-center gap-4 border-t border-line px-5 py-3 text-xs text-ink-soft">
          <span className="flex items-center gap-1.5">
            <Check className="size-3.5 text-leaf-deep" strokeWidth={2.5} /> Matches your tone
          </span>
          <span className="flex items-center gap-1.5">
            <Check className="size-3.5 text-leaf-deep" strokeWidth={2.5} /> Avoids your banned phrases
          </span>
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
          <Label>Raw footage</Label>
          <div className="relative aspect-[9/14] overflow-hidden rounded-xl border border-line bg-gradient-to-b from-[#8a8780] to-[#4a4843]">
            <div className="absolute top-2 left-2 rounded bg-ink/50 px-1.5 py-0.5 font-mono text-[10px] text-paper">
              IMG_4821.MOV
            </div>
            <div className="absolute inset-x-2 bottom-2 flex flex-col gap-1 text-[11px] leading-tight text-paper/90">
              <span>
                <s className="opacity-60">um, so, like</s> I almost binned this sketch…
              </span>
              <div className="flex justify-between font-mono text-[10px] text-paper/60">
                <span>2:14</span>
                <span>312 MB</span>
              </div>
            </div>
          </div>
        </Appear>

        <Appear delay={0.15} className="grid size-9 place-items-center rounded-full border border-line bg-paper shadow-soft">
          <Scissors className="size-4" strokeWidth={1.75} />
        </Appear>

        <Appear delay={0.3} className="flex flex-col gap-2">
          <Label>Edited</Label>
          <div className="relative aspect-[9/14] overflow-hidden rounded-xl bg-gradient-to-b from-[#3b3a37] to-[#151514] shadow-lift">
            <div className="absolute inset-x-2 top-3 rounded-md bg-sun px-2 py-1 text-center text-xs leading-tight font-semibold sm:text-sm">
              I almost binned this sketch
            </div>
            <div className="absolute top-12 right-2 rounded bg-paper/15 px-1.5 py-0.5 font-mono text-[10px] text-paper">
              0:27 · 9:16
            </div>
            <div className="absolute inset-x-2 bottom-8 flex flex-wrap justify-center gap-x-1.5 gap-y-0.5 text-center text-base leading-tight font-semibold sm:text-lg">
              {captionWords.map((w, i) => (
                <span
                  key={i}
                  className={`transition-colors duration-150 ${i === word ? 'text-sun' : i < word ? 'text-paper' : 'text-paper/35'}`}
                >
                  {w}
                </span>
              ))}
            </div>
            <div className="absolute right-2 bottom-2 left-2 h-0.5 overflow-hidden rounded-full bg-paper/20">
              <motion.div
                className="h-full bg-paper"
                animate={{ width: `${(Math.min(word, captionWords.length) / captionWords.length) * 100}%` }}
              />
            </div>
          </div>
        </Appear>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        {videoSteps.map((s, i) => (
          <motion.span
            key={s}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 + i * 0.15 }}
            className="flex items-center gap-1.5 text-xs text-ink-soft"
          >
            <Check className="size-3.5 text-leaf-deep" strokeWidth={2.5} /> {s}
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
            <button
              key={k}
              onClick={() => setRevised(k)}
              className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-3 py-2.5 text-sm font-medium transition-colors ${
                revised === k ? 'border-ink bg-ink text-paper' : 'border-line bg-paper hover:border-ink/30'
              }`}
            >
              <Icon className="size-4" strokeWidth={2} />
              {label}
            </button>
          ))}
        </div>
        <AnimatePresence mode="wait">
          {revised ? (
            <motion.div
              key={revised}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-start gap-2.5 rounded-xl bg-ink/[0.04] p-3 text-sm"
            >
              <Mascot className="size-5 shrink-0" />
              {revised === 'approve'
                ? 'Approved. Here’s your full-quality download and a caption ready to paste.'
                : 'On it: cutting the intro to one second and speeding up the sketch section. New preview shortly.'}
            </motion.div>
          ) : (
            <p className="px-1 text-xs text-ink-soft">Give feedback in plain words. Buddy revises the edit.</p>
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
      <Appear className="flex flex-col items-center gap-5 rounded-2xl bg-ink p-6 text-paper shadow-lift">
        <div className="flex items-center gap-2 text-xs text-paper/60">
          <span className="size-1.5 rounded-full bg-[#e5484d]" />
          Ideation call <span className="font-mono">{mm}:{ss}</span>
        </div>
        <div className="relative grid size-28 place-items-center">
          {[0, 1].map((i) => (
            <motion.span
              key={i}
              className="absolute inset-0 rounded-full border border-paper/20"
              initial={{ scale: 0.75, opacity: 0.6 }}
              animate={{ scale: 1.35, opacity: 0 }}
              transition={{ duration: 2.6, repeat: Infinity, delay: i * 1.3, ease: 'easeOut' }}
            />
          ))}
          <Mascot className="relative size-20" />
        </div>
        <Waveform bars={32} className="h-8 w-full" playing barClass="bg-paper/60" seed={3} />
        <div className="flex min-h-[92px] w-full flex-col gap-1.5 text-sm">
          {callLines.map((l, i) =>
            i <= line ? (
              <motion.p key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-paper/85">
                <span className={l.who === 'Buddy' ? 'font-medium text-sun' : 'font-medium text-paper'}>{l.who}:</span>{' '}
                {l.text}
              </motion.p>
            ) : null,
          )}
        </div>
        <div className="flex gap-3">
          <span className="grid size-10 place-items-center rounded-full bg-paper/10 text-paper" aria-hidden="true">
            <Mic className="size-4" strokeWidth={2} />
          </span>
          <span className="grid size-10 place-items-center rounded-full bg-[#e5484d] text-paper" aria-hidden="true">
            <PhoneOff className="size-4" strokeWidth={2} />
          </span>
        </div>
      </Appear>

      <div className="flex flex-col gap-3">
        <Appear delay={0.2}>
          <Label>After the call</Label>
        </Appear>
        <MiniChat>
          <Appear delay={0.4} className="flex flex-col">
            <Bubble
              msg={{ id: 'recap', from: 'buddy', kind: 'list', text: callRecap.text, items: callRecap.items, time: '6:14' }}
            />
          </Appear>
          <Appear delay={0.8} className="flex flex-col">
            <Bubble msg={{ id: 'r2', from: 'me', kind: 'text', text: 'Let’s script the invoice one', time: '6:15' }} />
          </Appear>
        </MiniChat>
        <Appear delay={1} className="px-1 text-sm leading-relaxed text-ink-soft">
          Calls open in the browser from a link in the chat. No app or account needed.
        </Appear>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Memory */

export function MemoryScene() {
  const p = brandProfile;
  const dot: Record<string, string> = { Idea: 'bg-ink/25', Drafted: 'bg-sun', Posted: 'bg-leaf' };
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-[1fr_1.1fr]">
      <Appear className="card p-5">
        <div className="mb-5 flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-full bg-tint-pink">
            <Palette className="size-5" strokeWidth={1.75} />
          </span>
          <div>
            <div className="text-[15px] font-semibold">{p.name}</div>
            <div className="text-xs text-ink-soft">Brand profile · updated today</div>
          </div>
        </div>
        <dl className="flex flex-col gap-4 text-sm">
          <div className="flex flex-col gap-1">
            <dt>
              <Label>Audience</Label>
            </dt>
            <dd>{p.audience}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt>
              <Label>Tone</Label>
            </dt>
            <dd>{p.voice}</dd>
          </div>
          <div className="flex flex-col gap-1.5">
            <dt>
              <Label>Topics</Label>
            </dt>
            <dd className="flex flex-wrap gap-1.5">
              {p.topics.map((t) => (
                <span key={t} className="rounded-full bg-ink/5 px-2.5 py-1 text-xs">
                  {t}
                </span>
              ))}
            </dd>
          </div>
          <div className="flex flex-col gap-1.5">
            <dt>
              <Label>Avoid</Label>
            </dt>
            <dd className="flex flex-wrap gap-1.5">
              {p.never.map((t) => (
                <span key={t} className="rounded-full border border-line px-2.5 py-1 text-xs text-ink-soft line-through">
                  {t}
                </span>
              ))}
            </dd>
          </div>
        </dl>
      </Appear>

      <div className="flex flex-col gap-3">
        <Appear delay={0.1} className="flex items-center gap-2 text-sm font-medium">
          <Lightbulb className="size-4" strokeWidth={1.75} /> Idea board
        </Appear>
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(p.board).map(([col, items], ci) => (
            <div key={col} className="flex flex-col gap-2 rounded-xl bg-ink/[0.03] p-2">
              <span className="flex items-center gap-1.5 px-1 text-[11px] font-medium text-ink-soft">
                <span className={`size-1.5 rounded-full ${dot[col]}`} />
                {col}
              </span>
              {items.map((it, i) => (
                <Appear
                  key={it}
                  delay={0.2 + ci * 0.12 + i * 0.06}
                  className="rounded-lg border border-line bg-paper p-2 text-xs leading-snug shadow-soft"
                >
                  {it}
                </Appear>
              ))}
            </div>
          ))}
        </div>
        <Appear delay={0.6} className="flex items-start gap-2.5 rounded-xl bg-ink/[0.04] p-3 text-sm">
          <Mascot className="size-5 shrink-0" />
          <span>
            <span className="font-medium">Noted:</span> you prefer showing the process over the polished result. Future
            drafts will lean into that.
          </span>
        </Appear>
      </div>
    </div>
  );
}
