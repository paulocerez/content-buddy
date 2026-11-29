'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { showcaseTabs, type ShowcaseId } from '@/lib/demo-content';
import { IconChip, SectionHeading } from './ui';
import { CallScene, DraftScene, MemoryScene, NudgeScene, VideoScene } from './scenes';

const scenes: Record<ShowcaseId, () => React.JSX.Element> = {
  nudges: NudgeScene,
  drafts: DraftScene,
  video: VideoScene,
  call: CallScene,
  memory: MemoryScene,
};

export function Showcase() {
  const [active, setActive] = useState<ShowcaseId>('nudges');
  const Scene = scenes[active];
  const tab = showcaseTabs.find((t) => t.id === active)!;

  return (
    <section id="what" className="scroll-mt-20 px-5 py-24 sm:px-8 md:py-32">
      <div className="mx-auto max-w-6xl">
        <SectionHeading
          eyebrow="Product"
          title="One chat for your whole content routine."
          sub="Everything below happens inside WhatsApp. No new app, no dashboard, no blank page."
        />

        <div className="mt-16 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
          <div
            role="tablist"
            aria-label="Content Buddy features"
            className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0"
          >
            {showcaseTabs.map((t) => {
              const selected = t.id === active;
              return (
                <button
                  key={t.id}
                  role="tab"
                  id={`tab-${t.id}`}
                  aria-selected={selected}
                  aria-controls="showcase-panel"
                  onClick={() => setActive(t.id)}
                  className={`relative flex min-w-[240px] cursor-pointer items-start gap-4 rounded-2xl border p-4 text-left transition-all duration-200 lg:min-w-0 ${
                    selected ? 'border-line bg-paper shadow-soft' : 'border-transparent hover:bg-paper/60'
                  }`}
                >
                  <IconChip className={selected ? t.color : 'bg-ink/5'}>
                    <t.icon className="size-5" strokeWidth={1.75} />
                  </IconChip>
                  <span className="flex flex-col gap-1">
                    <span className="text-[15px] font-semibold">{t.title}</span>
                    <span className="hidden text-sm leading-snug text-ink-soft sm:block">{t.blurb}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <div
            id="showcase-panel"
            role="tabpanel"
            aria-labelledby={`tab-${active}`}
            className="card relative min-h-[540px] overflow-hidden p-5 sm:p-8"
          >
            <div className={`pointer-events-none absolute -top-32 -right-32 size-80 rounded-full ${tab.color} blur-3xl`} />
            <p className="relative mb-5 text-sm text-ink-soft sm:hidden">{tab.blurb}</p>
            <AnimatePresence mode="wait">
              <motion.div
                key={active}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="relative h-full"
              >
                <Scene />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
