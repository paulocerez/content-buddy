'use client';

import { Sparkles } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { showcaseTabs, type ShowcaseId } from '@/lib/demo-content';
import { SectionHeading } from './ui';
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
    <section id="what" className="scroll-mt-24 px-5 py-24 sm:px-8 md:py-32">
      <div className="mx-auto max-w-6xl">
        <SectionHeading
          eyebrow={<><Sparkles className="size-4" strokeWidth={2.5} /> What can it do?</>}
          eyebrowClass="bg-lilac"
          title="One chat. Your whole content routine."
          sub="Tap around. Every one of these happens right inside WhatsApp, no new app, no dashboard, no blank page."
        />

        <div className="mt-14 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
          <div role="tablist" aria-label="Content Buddy features" className="flex gap-3 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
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
                  className={`group relative flex min-w-[220px] cursor-pointer items-start gap-4 rounded-3xl border-2 p-4 text-left transition-all duration-200 lg:min-w-0 ${
                    selected
                      ? `border-ink ${t.color} -translate-x-0.5 -translate-y-0.5 shadow-hard`
                      : 'border-ink/15 bg-paper hover:border-ink hover:shadow-hard-sm'
                  }`}
                >
                  <span
                    className={`grid size-12 shrink-0 place-items-center rounded-2xl border-2 border-ink bg-paper transition-transform duration-300 ${
                      selected ? '-rotate-6' : 'group-hover:-rotate-6'
                    }`}
                    aria-hidden="true"
                  >
                    <t.icon className="size-6" strokeWidth={2.25} />
                  </span>
                  <span className="flex flex-col gap-1">
                    <span className="font-display text-xl leading-tight font-bold">{t.title}</span>
                    <span className={`text-sm leading-snug ${selected ? 'text-ink' : 'text-ink-soft'} hidden sm:block`}>
                      {t.blurb}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div
            id="showcase-panel"
            role="tabpanel"
            aria-labelledby={`tab-${active}`}
            className="sticker relative min-h-[540px] overflow-hidden bg-paper p-5 sm:p-8"
          >
            <div className="pointer-events-none absolute inset-0 bg-dots opacity-60" />
            <div className={`pointer-events-none absolute -right-24 -bottom-24 size-72 rounded-full ${tab.color} opacity-50 blur-3xl`} />
            <p className="relative mb-5 text-sm text-ink-soft sm:hidden">{tab.blurb}</p>
            <AnimatePresence mode="wait">
              <motion.div
                key={active}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.25 }}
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
