'use client';

import { motion, useMotionValueEvent, useScroll } from 'motion/react';
import { useState } from 'react';
import { Mascot } from './ui';

const links = [
  { href: '#what', label: 'What it does' },
  { href: '#how', label: 'How it works' },
  { href: '#faq', label: 'FAQ' },
];

export function Nav() {
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  useMotionValueEvent(scrollY, 'change', (y) => setScrolled(y > 24));

  return (
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-6">
      <nav
        className={`mx-auto flex max-w-6xl items-center justify-between rounded-full border-2 px-3 py-2 transition-all duration-300 sm:px-4 ${
          scrolled ? 'border-ink bg-paper/85 shadow-hard backdrop-blur-md' : 'border-transparent bg-transparent'
        }`}
        aria-label="Main"
      >
        <a href="#top" className="group flex items-center gap-2 font-display text-xl font-extrabold">
          <span className="transition-transform duration-300 group-hover:-rotate-12">
            <Mascot className="size-9" />
          </span>
          Content Buddy
        </a>
        <div className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="rounded-full px-4 py-2 text-sm font-semibold text-ink-soft transition-colors hover:bg-sun hover:text-ink"
            >
              {l.label}
            </a>
          ))}
        </div>
        <motion.a
          href="#join"
          whileHover={{ rotate: -2, scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          className="rounded-full border-2 border-ink bg-sun px-4 py-2 text-sm font-bold shadow-hard-sm"
        >
          Join the waitlist
        </motion.a>
      </nav>
    </header>
  );
}
