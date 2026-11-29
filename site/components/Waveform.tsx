'use client';

import { motion } from 'motion/react';

/** Deterministic bar heights so server and client render the same. */
const heights = (n: number) => Array.from({ length: n }, (_, i) => 0.25 + Math.abs(Math.sin(i * 1.7 + 7) * Math.cos(i * 0.6)) * 0.75);

export function Waveform({ bars = 24, className = '', barClass = 'bg-current' }: { bars?: number; className?: string; barClass?: string }) {
  return (
    <div className={`flex items-center gap-[2px] ${className}`} aria-hidden="true">
      {heights(bars).map((h, i) => (
        <motion.span
          key={i}
          className={`w-[3px] flex-1 rounded-full ${barClass}`}
          style={{ height: `${h * 100}%` }}
          animate={{ scaleY: [1, 0.45, 1] }}
          transition={{ duration: 0.9 + (i % 5) * 0.12, repeat: Infinity, delay: (i % 7) * 0.08 }}
        />
      ))}
    </div>
  );
}
