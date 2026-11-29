'use client';

import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import type { ChatMessage } from '@/lib/demo-content';
import { Mascot } from './ui';

export function PhoneFrame({
  children,
  status = 'online',
  className = '',
}: {
  children: ReactNode;
  status?: string;
  className?: string;
}) {
  return (
    <div
      className={`relative w-full max-w-[340px] rounded-[2.8rem] border-[3px] border-ink bg-ink p-2.5 shadow-hard-lg ${className}`}
    >
      <div className="relative flex h-full flex-col overflow-hidden rounded-[2.2rem] bg-paper">
        <div className="absolute top-2 left-1/2 z-20 h-5 w-24 -translate-x-1/2 rounded-full bg-ink" />
        <div className="relative z-10 flex items-center gap-3 border-b-2 border-ink/10 bg-paper px-4 pt-10 pb-3">
          <span className="text-xl leading-none text-ink/60" aria-hidden="true">
            ‹
          </span>
          <Mascot className="size-9" />
          <div className="leading-tight">
            <div className="text-sm font-bold">Content Buddy</div>
            <div className="text-xs text-leaf-deep">{status}</div>
          </div>
        </div>
        <div className="chat-wallpaper relative flex min-h-0 flex-1 flex-col">{children}</div>
        <div className="flex items-center gap-2 border-t-2 border-ink/10 bg-paper px-3 py-2.5">
          <div className="flex-1 rounded-full bg-cream px-4 py-2 text-xs text-ink/40">Message</div>
          <div className="grid size-8 place-items-center rounded-full bg-leaf text-paper" aria-hidden="true">
            <MicIcon className="size-4" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function MicIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12h-2Z" />
    </svg>
  );
}

function Ticks() {
  return (
    <svg viewBox="0 0 18 11" className="inline h-2.5 w-4" aria-label="read">
      <path d="M1 6l3 3 6-7M7 9l1 1 7-8" fill="none" stroke="#34B7F1" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Meta({ time, mine }: { time?: string; mine: boolean }) {
  if (!time) return null;
  return (
    <span className="float-right mt-1.5 ml-2 flex translate-y-1 items-center gap-1 text-[10px] text-ink/45">
      {time}
      {mine ? <Ticks /> : null}
    </span>
  );
}

const bubbleBase = 'relative max-w-[86%] rounded-2xl px-3 py-2 text-[13px] leading-snug shadow-[0_1px_0_rgba(20,17,15,.12)]';

export function Bubble({ msg, onTap }: { msg: ChatMessage; onTap?: (label: string) => void }) {
  const mine = msg.from === 'me';
  const side = mine ? 'self-end rounded-tr-md bg-bubble' : 'self-start rounded-tl-md bg-paper';

  if (msg.kind === 'voice') {
    return (
      <div className={`${bubbleBase} ${side} flex w-56 items-center gap-2.5`}>
        <div className="grid size-8 shrink-0 place-items-center rounded-full bg-leaf text-paper">
          <svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
        </div>
        <Waveform bars={26} className="h-6 flex-1" playing />
        <span className="text-[10px] text-ink/50">0:{String(msg.seconds).padStart(2, '0')}</span>
      </div>
    );
  }

  if (msg.kind === 'video') {
    return (
      <div className="flex max-w-[86%] flex-col gap-1 self-start">
        <div className={`${bubbleBase} self-start rounded-tl-md bg-paper p-1.5`}>
          <div className="relative aspect-[9/12] w-48 overflow-hidden rounded-xl bg-gradient-to-br from-bubblegum via-tangerine to-sun">
            <div className="absolute inset-0 bg-dots opacity-40" />
            <div className="absolute inset-x-2 top-3 rounded-md bg-ink px-2 py-1 text-center font-display text-[13px] leading-tight font-extrabold text-sun">
              {msg.hook}
            </div>
            <div className="absolute top-1/2 left-1/2 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-ink bg-paper/90">
              <svg viewBox="0 0 24 24" className="ml-0.5 size-4" fill="#14110F" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
            </div>
            <div className="absolute bottom-2 left-2 rounded bg-ink/70 px-1.5 py-0.5 text-[10px] font-semibold text-paper">
              ▶ {msg.duration}
            </div>
          </div>
          <p className="px-1.5 pt-1.5 pb-0.5">
            {msg.text}
            <Meta time={msg.time} mine={false} />
          </p>
        </div>
        <QuickReplies buttons={msg.buttons} onTap={onTap} />
      </div>
    );
  }

  if (msg.kind === 'buttons') {
    return (
      <div className="flex max-w-[86%] flex-col gap-1 self-start">
        <div className={`${bubbleBase} max-w-full self-start rounded-tl-md bg-paper`}>
          {msg.text}
          <Meta time={msg.time} mine={false} />
        </div>
        <QuickReplies buttons={msg.buttons} onTap={onTap} />
      </div>
    );
  }

  return (
    <div className={`${bubbleBase} ${side}`}>
      {msg.text}
      {msg.kind === 'list' ? (
        <ol className="mt-1.5 space-y-1">
          {msg.items.map((item, i) => (
            <li key={item} className="flex gap-1.5">
              <span className="font-bold">{i + 1}.</span>
              <span>{item}</span>
            </li>
          ))}
        </ol>
      ) : null}
      <Meta time={msg.time} mine={mine} />
    </div>
  );
}

function QuickReplies({ buttons, onTap }: { buttons: string[]; onTap?: (label: string) => void }) {
  return (
    <div className="flex gap-1">
      {buttons.map((b) => (
        <button
          key={b}
          type="button"
          tabIndex={onTap ? 0 : -1}
          onClick={() => onTap?.(b)}
          className="flex-1 rounded-xl bg-paper px-2 py-1.5 text-center text-[12px] font-semibold whitespace-nowrap text-[#0a8f7a] shadow-[0_1px_0_rgba(20,17,15,.12)]"
        >
          {b}
        </button>
      ))}
    </div>
  );
}

export function TypingBubble() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className="flex items-center gap-1 self-start rounded-2xl rounded-tl-md bg-paper px-3.5 py-3"
      aria-label="Content Buddy is typing"
    >
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="size-1.5 rounded-full bg-ink/40"
          animate={{ y: [0, -4, 0] }}
          transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </motion.div>
  );
}

/** Deterministic pseudo-random bar heights so server and client render the same. */
const heights = (n: number, seed = 7) =>
  Array.from({ length: n }, (_, i) => 0.25 + Math.abs(Math.sin(i * 1.7 + seed) * Math.cos(i * 0.6)) * 0.75);

export function Waveform({
  bars = 24,
  className = '',
  playing = false,
  barClass = 'bg-ink/55',
  seed,
}: {
  bars?: number;
  className?: string;
  playing?: boolean;
  barClass?: string;
  seed?: number;
}) {
  const hs = heights(bars, seed);
  return (
    <div className={`flex items-center gap-[2px] ${className}`} aria-hidden="true">
      {hs.map((h, i) => (
        <motion.span
          key={i}
          className={`w-[3px] flex-1 rounded-full ${barClass}`}
          style={{ height: `${h * 100}%` }}
          animate={playing ? { scaleY: [1, 0.45, 1] } : undefined}
          transition={playing ? { duration: 0.9 + (i % 5) * 0.12, repeat: Infinity, delay: (i % 7) * 0.08 } : undefined}
        />
      ))}
    </div>
  );
}
