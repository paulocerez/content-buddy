'use client';

import { motion } from 'motion/react';
import type { ReactNode, RefObject } from 'react';

/** A macOS-style window. Optionally draggable within `dragRoot`. */
export function Window({
  title,
  caption,
  children,
  className = '',
  bodyClass = '',
  dragRoot,
  delay = 0,
}: {
  title?: string;
  caption?: string;
  children: ReactNode;
  className?: string;
  bodyClass?: string;
  dragRoot?: RefObject<HTMLElement | null>;
  delay?: number;
}) {
  return (
    <motion.figure
      drag={!!dragRoot}
      dragConstraints={dragRoot}
      dragMomentum={false}
      whileDrag={{ scale: 1.03, zIndex: 40, cursor: 'grabbing' }}
      initial={{ opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className={`flex flex-col items-center gap-2 ${dragRoot ? 'cursor-grab touch-none' : ''} ${className}`}
    >
      <div className="w-full overflow-hidden rounded-[10px] bg-[#f6f6f6] shadow-window">
        <div className="relative flex h-7 items-center gap-1.5 border-b border-black/10 bg-gradient-to-b from-[#f2f2f2] to-[#e2e2e2] px-2.5">
          <span className="size-3 rounded-full border border-black/15 bg-[#ff5f57]" />
          <span className="size-3 rounded-full border border-black/15 bg-[#febc2e]" />
          <span className="size-3 rounded-full border border-black/15 bg-[#28c840]" />
          {title ? (
            <span className="absolute inset-x-0 mx-auto w-max max-w-[calc(100%-7rem)] truncate text-center text-[11px] text-black/50">{title}</span>
          ) : null}
          <span className="ml-auto text-[11px] text-black/30">x</span>
        </div>
        <div className={`relative ${bodyClass}`}>{children}</div>
      </div>
      {caption ? <figcaption className="text-[13px] text-muted">{caption}</figcaption> : null}
    </motion.figure>
  );
}

/** Loose desktop object (sticker, folder, kaomoji) that can be dragged around. */
export function DeskItem({
  children,
  className = '',
  dragRoot,
  delay = 0,
  rotate = 0,
}: {
  children: ReactNode;
  className?: string;
  dragRoot?: RefObject<HTMLElement | null>;
  delay?: number;
  rotate?: number;
}) {
  return (
    <motion.div
      drag={!!dragRoot}
      dragConstraints={dragRoot}
      dragMomentum={false}
      whileDrag={{ scale: 1.08, zIndex: 40, cursor: 'grabbing' }}
      initial={{ opacity: 0, scale: 0.8, rotate }}
      animate={{ opacity: 1, scale: 1, rotate }}
      transition={{ delay, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={`select-none ${dragRoot ? 'cursor-grab touch-none' : ''} ${className}`}
    >
      {children}
    </motion.div>
  );
}

export function Folder({ label, className = 'w-14' }: { label?: string; className?: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <svg viewBox="0 0 64 50" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="fold-back" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#7cc3f5" />
            <stop offset="1" stopColor="#4aa3e6" />
          </linearGradient>
          <linearGradient id="fold-front" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#a6d8fb" />
            <stop offset="1" stopColor="#62b4ee" />
          </linearGradient>
        </defs>
        <path d="M2 8a4 4 0 0 1 4-4h16l5 5h31a4 4 0 0 1 4 4v31a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4Z" fill="url(#fold-back)" />
        <rect x="2" y="15" width="60" height="33" rx="4" fill="url(#fold-front)" />
        <rect x="2" y="15" width="60" height="1.5" fill="#fff" opacity=".6" />
      </svg>
      {label ? <span className="rounded bg-white/70 px-1 text-[11px] text-ink">{label}</span> : null}
    </div>
  );
}

/** A "HELLO my name is" name-tag sticker. */
export function NameTag({ name, color = '#1f6feb', className = '' }: { name: string; color?: string; className?: string }) {
  return (
    <div className={`w-32 overflow-hidden rounded-md bg-white shadow-[0_2px_8px_rgba(0,0,0,.18)] ${className}`}>
      <div className="px-2 pt-1.5 pb-1 text-center text-white" style={{ background: color }}>
        <div className="text-[11px] leading-none font-black tracking-wider">HELLO</div>
        <div className="text-[7px] leading-tight">my name is</div>
      </div>
      <div className="grid h-12 place-items-center font-hand text-2xl leading-none text-ink">{name}</div>
      <div className="h-2" style={{ background: color }} />
    </div>
  );
}

/** The speech-pill that labels each feature row, with a trail of dots. */
export function BuddyPill({ align = 'left' }: { align?: 'left' | 'right' }) {
  const dots = (
    <div className="flex items-center gap-1.5" aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          className="rounded-full bg-ink"
          style={{ width: i % 3 === 0 ? 6 : 4, height: i % 3 === 0 ? 6 : 4, opacity: 0.25 + (i / 9) * 0.75 }}
        />
      ))}
    </div>
  );
  return (
    <div className={`flex items-center gap-3 ${align === 'right' ? 'flex-row-reverse' : ''}`}>
      <span className="relative rounded-full border border-leaf/40 bg-tint-green px-4 py-1.5 text-sm font-medium text-leaf-deep shadow-[0_2px_8px_-2px_rgba(18,140,74,.35)]">
        content buddy
        <span className="absolute -bottom-1 left-5 size-2.5 rotate-45 border-r border-b border-leaf/40 bg-tint-green" />
      </span>
      {dots}
    </div>
  );
}
