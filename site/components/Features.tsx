'use client';

import { BuddyPill, Window } from './desk';
import { Reveal } from './Reveal';
import { CallScene, DraftScene, MemoryScene, NudgeScene, VideoScene } from './scenes';

const rows = [
  {
    title: 'show up without thinking about it',
    body: 'daily or weekly check-ins at the time you pick. one tap to start, one tap to skip. rest days stay quiet.',
    file: 'check-ins',
    Scene: NudgeScene,
  },
  {
    title: 'ramble in, post out',
    body: 'send a voice note or a messy thought. get back a linkedin post, an x thread or a reel script that sounds like you.',
    file: 'voice-note-to-draft',
    Scene: DraftScene,
  },
  {
    title: 'raw clip in, reel out',
    body: 'send your footage. buddy finds the hook, trims the ums and burns in captions. reply “punchier” and it re-cuts.',
    file: 'raw-take-3.mov',
    Scene: VideoScene,
  },
  {
    title: 'brainstorm out loud',
    body: 'stuck? hop on a quick voice call from a link in the chat. the recap and every idea land back in whatsapp.',
    file: 'ideation-call',
    Scene: CallScene,
  },
  {
    title: 'it remembers you',
    body: 'your audience, your tone, your topics, your “never say this”. every idea is saved and tracked from draft to posted.',
    file: 'brand-profile',
    Scene: MemoryScene,
  },
];

export function Features() {
  return (
    <section id="features" className="scroll-mt-14 px-5 py-24 sm:px-8 md:py-32">
      <div className="mx-auto flex max-w-6xl flex-col gap-28 md:gap-36">
        {rows.map(({ title, body, file, Scene }, i) => {
          const flip = i % 2 === 1;
          return (
            <div key={title} className={`grid grid-cols-1 items-center gap-10 lg:gap-16 ${flip ? 'lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]' : 'lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]'}`}>
              <Reveal className={`flex flex-col gap-5 ${flip ? 'lg:order-2 lg:items-end lg:text-right' : ''}`}>
                <BuddyPill align={flip ? 'right' : 'left'} />
                <h3 className="text-2xl font-medium tracking-tight">{title}</h3>
                <p className="max-w-sm text-[17px] leading-relaxed text-ink-soft">{body}</p>
              </Reveal>
              <Reveal delay={0.1} className={flip ? 'lg:order-1' : ''}>
                <Window title={file} bodyClass="bg-white p-4 sm:p-6">
                  <Scene />
                </Window>
              </Reveal>
            </div>
          );
        })}
      </div>
    </section>
  );
}
