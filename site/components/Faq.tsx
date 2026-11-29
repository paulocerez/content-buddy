'use client';

import { Plus } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { faqs } from '@/lib/demo-content';
import { SectionTitle } from './ui';

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="scroll-mt-14 px-5 py-24 sm:px-8 md:py-32">
      <SectionTitle tag="faq" title="frequently asked questions" sub="what to know about content buddy and getting started." />
      <ul className="mx-auto mt-12 flex max-w-2xl flex-col gap-2">
        {faqs.map((f, i) => {
          const isOpen = open === i;
          return (
            <li key={f.q} className="card overflow-hidden">
              <button
                className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-medium lowercase"
                aria-expanded={isOpen}
                aria-controls={`faq-${i}`}
                onClick={() => setOpen(isOpen ? null : i)}
              >
                {f.q}
                <motion.span animate={{ rotate: isOpen ? 45 : 0 }} className="shrink-0 text-muted" aria-hidden="true">
                  <Plus className="size-4" strokeWidth={2} />
                </motion.span>
              </button>
              <AnimatePresence initial={false}>
                {isOpen ? (
                  <motion.div
                    id={`faq-${i}`}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <p className="px-5 pb-5 text-[15px] leading-relaxed text-ink-soft lowercase">{f.a}</p>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
