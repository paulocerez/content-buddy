'use client';

import { CircleHelp } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { faqs } from '@/lib/demo-content';
import { SectionHeading } from './ui';

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="scroll-mt-24 px-5 py-24 sm:px-8 md:py-32">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-12 lg:grid-cols-[1fr_1.4fr]">
        <SectionHeading
          align="left"
          eyebrow={<><CircleHelp className="size-4" strokeWidth={2.5} /> FAQ</>}
          eyebrowClass="bg-bubblegum"
          title="Good questions."
          sub="Something else on your mind? Join the waitlist and reply to the welcome email. A human reads them."
        />
        <ul className="flex flex-col gap-3">
          {faqs.map((f, i) => {
            const isOpen = open === i;
            return (
              <li key={f.q} className={`rounded-3xl border-2 border-ink transition-all ${isOpen ? 'bg-paper shadow-hard' : 'bg-transparent'}`}>
                <button
                  className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left font-display text-lg font-bold sm:text-xl"
                  aria-expanded={isOpen}
                  aria-controls={`faq-${i}`}
                  onClick={() => setOpen(isOpen ? null : i)}
                >
                  {f.q}
                  <motion.span
                    animate={{ rotate: isOpen ? 45 : 0 }}
                    className={`grid size-8 shrink-0 place-items-center rounded-full border-2 border-ink text-xl leading-none ${isOpen ? 'bg-sun' : 'bg-paper'}`}
                    aria-hidden="true"
                  >
                    +
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen ? (
                    <motion.div
                      id={`faq-${i}`}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 32 }}
                      className="overflow-hidden"
                    >
                      <p className="px-5 pb-5 text-ink-soft">{f.a}</p>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
