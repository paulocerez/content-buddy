'use client';

import { motion } from 'motion/react';
import type { ReactNode } from 'react';

/** Springs children in when scrolled into view. */
export function Reveal({
  children,
  delay = 0,
  className = '',
  rotate = 0,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  rotate?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40, rotate: rotate * 2 }}
      whileInView={{ opacity: 1, y: 0, rotate }}
      whileHover={{ rotate: 0, y: -4 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ delay, type: 'spring', stiffness: 220, damping: 22 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
