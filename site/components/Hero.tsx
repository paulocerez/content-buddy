'use client';

import { Check, Play } from 'lucide-react';
import { useRef } from 'react';
import { captionWords } from '@/lib/demo-content';
import { Waveform } from './Chat';
import { DeskItem, Folder, NameTag, Window } from './desk';
import { HeroChat } from './HeroChat';

function VoiceNote() {
  return (
    <div className="flex items-center gap-2.5 bg-white p-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-leaf text-white">
        <Play className="ml-0.5 size-3.5 fill-current" strokeWidth={0} />
      </span>
      <Waveform bars={22} className="h-7 flex-1" playing />
      <span className="font-mono text-[10px] text-muted">0:42</span>
    </div>
  );
}

function RawClip() {
  return (
    <div className="relative aspect-[4/5] bg-gradient-to-b from-[#9a968e] to-[#55524c]">
      <div className="absolute inset-x-2 bottom-2 text-center text-[11px] leading-tight text-white/90">
        <s className="opacity-60">um, so, like</s> i almost binned this sketch…
      </div>
    </div>
  );
}

function Reel() {
  return (
    <div className="relative aspect-[9/12] bg-gradient-to-b from-[#3b3a37] to-[#121211]">
      <div className="absolute inset-x-2 top-2.5 rounded bg-sun px-1.5 py-0.5 text-center text-[11px] leading-tight font-semibold">
        i almost binned this sketch
      </div>
      <div className="absolute inset-x-2 bottom-3 text-center text-[13px] leading-tight font-semibold text-white">
        {captionWords.slice(0, 5).join(' ')}
      </div>
    </div>
  );
}

function Draft() {
  return (
    <div className="flex flex-col gap-1.5 bg-white p-3 text-[11px] leading-snug">
      <p className="font-semibold">a client cried at her logo reveal last week.</p>
      <p className="text-ink-soft">not because of the final logo. because of sketch #4, the one i almost deleted.</p>
      <p className="text-ink-soft">lesson: show people the messy middle.</p>
    </div>
  );
}

function Ideas() {
  const items: [string, boolean][] = [
    ['the sketch i almost binned', true],
    ['why a logo costs that much', true],
    ['studio tour, 30s', false],
    ['invoice breakdown carousel', false],
  ];
  return (
    <ul className="flex flex-col gap-1.5 bg-white p-3 text-[11px]">
      {items.map(([t, done]) => (
        <li key={t} className="flex items-center gap-2">
          <span
            className={`grid size-3.5 shrink-0 place-items-center rounded-[4px] border ${done ? 'border-leaf bg-leaf text-white' : 'border-black/25'}`}
          >
            {done ? <Check className="size-2.5" strokeWidth={3.5} /> : null}
          </span>
          <span className={done ? 'text-muted line-through' : ''}>{t}</span>
        </li>
      ))}
    </ul>
  );
}

export function Hero() {
  const desk = useRef<HTMLDivElement>(null);

  return (
    <section id="top" ref={desk} className="relative overflow-hidden bg-desk px-5 pt-10 pb-24 sm:px-8">
      {/* Scattered desktop. Everything here can be dragged around. */}
      <div className="pointer-events-none absolute inset-0 hidden lg:block [&>*]:pointer-events-auto">
        <Window title="voice-note.m4a" caption="voice-note-0042.m4a" dragRoot={desk} delay={0.1} className="absolute top-[150px] left-[3%] w-56">
          <VoiceNote />
        </Window>
        <Window caption="raw-take-3.mov" dragRoot={desk} delay={0.2} className="absolute top-[300px] left-[9%] w-40">
          <RawClip />
        </Window>
        <Window caption="reel-final.mov" dragRoot={desk} delay={0.3} className="absolute top-[40px] right-[8%] w-44">
          <Reel />
        </Window>
        <Window title="linkedin-draft.txt" caption="linkedin-draft.txt" dragRoot={desk} delay={0.25} className="absolute top-[36px] left-[30%] w-60">
          <Draft />
        </Window>
        <Window title="ideas.md" caption="ideas.md" dragRoot={desk} delay={0.35} className="absolute top-[380px] right-[4%] w-56">
          <Ideas />
        </Window>

        <DeskItem dragRoot={desk} delay={0.4} rotate={-6} className="absolute top-[36px] left-[14%]">
          <NameTag name="buddy" />
        </DeskItem>
        <DeskItem dragRoot={desk} delay={0.45} rotate={7} className="absolute top-[640px] right-[2%]">
          <NameTag name="you?" color="#e5484d" />
        </DeskItem>
        <DeskItem dragRoot={desk} delay={0.5} rotate={-3} className="absolute top-[440px] left-[21%]">
          <div className="w-36 bg-[#fff59d] p-3 font-hand text-xl leading-tight shadow-[0_6px_14px_-6px_rgba(0,0,0,.35)]">
            post 3x this week. buddy will remind me
          </div>
        </DeskItem>
        <DeskItem dragRoot={desk} delay={0.5} className="absolute top-[230px] left-[24%]">
          <Folder label="drafts" />
        </DeskItem>
        <DeskItem dragRoot={desk} delay={0.55} className="absolute top-[560px] right-[13%]">
          <Folder label="reels" />
        </DeskItem>
        {[
          ['( ˘▽˘)っ', 'top-[120px] left-[47%]'],
          ['ᕕ( ᐛ )ᕗ', 'top-[200px] right-[21%]'],
          ['(•‿•)', 'top-[470px] left-[6%]'],
          ['¯\\_(ツ)_/¯', 'top-[330px] right-[20%]'],
        ].map(([k, pos], i) => (
          <DeskItem key={k} dragRoot={desk} delay={0.6 + i * 0.05} className={`absolute text-lg whitespace-nowrap ${pos}`}>
            {k}
          </DeskItem>
        ))}
      </div>

      {/* Centre */}
      <div className="pointer-events-none relative z-10 mx-auto flex max-w-3xl flex-col items-center pt-24 text-center lg:pt-[190px] [&_a]:pointer-events-auto">
        <h1 className="font-display text-[3.6rem] leading-none font-medium sm:text-[5.5rem]">content buddy</h1>
        <p className="mt-4 text-lg sm:text-xl">an ai content partner that lives in your whatsapp</p>

        <div className="mt-9 flex flex-col items-center gap-5 sm:flex-row sm:items-start">
          <div className="flex flex-col items-center gap-2">
            <a href="#join" className="aqua aqua-green px-7 py-3 text-lg font-medium">
              join the waitlist
            </a>
            <span className="text-[13px] text-muted">free during the beta. invite only.</span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <a href="#features" className="aqua px-7 py-3 text-lg font-medium">
              see what it does
            </a>
            <span className="text-[13px] text-muted">no app to install. just whatsapp.</span>
          </div>
        </div>
      </div>

      {/* Big demo window */}
      <div className="relative z-10 mx-auto mt-20 max-w-4xl">
        <Window title="a-normal-tuesday.mov" caption="a normal tuesday with content buddy" delay={0.2}>
          <div className="relative flex justify-center overflow-hidden bg-[radial-gradient(ellipse_at_top,#e7f7ec,transparent_60%),radial-gradient(ellipse_at_bottom_right,#fff3c4,transparent_55%)] px-4 pt-10 pb-0 sm:pt-14">
            <div className="w-full max-w-[340px] translate-y-6">
              <HeroChat />
            </div>
          </div>
        </Window>
      </div>
    </section>
  );
}
