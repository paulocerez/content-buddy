'use client';

import { motion } from 'motion/react';
import type { ReactNode } from 'react';

export function FloatingSticker({
  children,
  className = '',
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1, y: [0, -8, 0] }}
      transition={{
        opacity: { delay: 0.4 + delay * 0.25 },
        scale: { delay: 0.4 + delay * 0.25, type: 'spring', stiffness: 300, damping: 15 },
        y: { duration: 5, repeat: Infinity, ease: 'easeInOut', delay },
      }}
      className={`absolute z-10 items-center gap-1.5 rounded-2xl border-2 border-ink px-3 py-2 text-sm font-bold whitespace-nowrap shadow-hard ${className}`}
    >
      {children}
    </motion.div>
  );
}
