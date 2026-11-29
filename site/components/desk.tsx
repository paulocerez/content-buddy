'use client';

import { motion } from 'motion/react';
import type { ReactNode, RefObject } from 'react';

/** A small app window that floats on the canvas and can be dragged around. */
export function Window({
  title,
  children,
  className = '',
  dragRoot,
  delay = 0,
  float = 0,
}: {
  title: string;
  children: ReactNode;
  className?: string;
  dragRoot: RefObject<HTMLElement | null>;
  delay?: number;
  /** Phase offset for the idle bob, in seconds. */
  float?: number;
}) {
  return (
    <motion.div
      drag
      dragConstraints={dragRoot}
      dragMomentum={false}
      whileDrag={{ scale: 1.04, zIndex: 40, cursor: 'grabbing' }}
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className={`absolute cursor-grab touch-none ${className}`}
    >
      <motion.div
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut', delay: float }}
        className="overflow-hidden rounded-xl bg-white shadow-window"
      >
        <div className="flex h-7 items-center gap-1.5 border-b border-black/[0.07] bg-[#f7f7f7] px-2.5">
          <span className="size-2.5 rounded-full bg-black/10" />
          <span className="size-2.5 rounded-full bg-black/10" />
          <span className="size-2.5 rounded-full bg-black/10" />
          <span className="ml-1.5 truncate text-[11px] text-black/45">{title}</span>
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}
