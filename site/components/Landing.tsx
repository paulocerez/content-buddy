'use client';

import { Check, Play } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { checkIn, draft, ideas, reelCaption, reelHook } from '@/lib/demo-content';
import { Window } from './desk';
import { Mascot } from './ui';
import { WaitlistForm } from './WaitlistForm';
import { Waveform } from './Waveform';

function VoiceNote() {
  return (
    <div className="flex items-center gap-2.5 p-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-leaf text-white">
        <Play className="ml-0.5 size-3.5 fill-current" strokeWidth={0} />
      </span>
      <Waveform bars={22} className="h-7 flex-1" />
      <span className="font-mono text-[10px] text-muted">0:42</span>
    </div>
  );
}

function ChatSnippet() {
  return (
    <div className="flex flex-col gap-1 bg-chat p-2.5">
      <div className="rounded-lg rounded-tl-sm bg-white px-2.5 py-2 text-[12px] leading-snug shadow-[0_1px_0_rgba(0,0,0,.06)]">
        {checkIn.buddy}
      </div>
      <div className="flex gap-1">
        {checkIn.buttons.map((b) => (
          <span key={b} className="flex-1 rounded-lg bg-white py-1.5 text-center text-[11px] font-medium text-[#0a8f7a]">
            {b}
          </span>
        ))}
      </div>
    </div>
  );
}

function Draft() {
  return (
    <div className="flex flex-col gap-1.5 p-3 text-[12px] leading-snug">
      <p className="font-semibold">{draft.hook}</p>
      {draft.body.map((p) => (
        <p key={p} className="text-ink-soft">
          {p}
        </p>
      ))}
    </div>
  );
}

function Reel() {
  return (
    <div className="relative aspect-[9/13] bg-gradient-to-b from-[#3b3a37] to-[#121211]">
      <div className="absolute inset-x-2 top-2.5 rounded bg-sun px-1.5 py-0.5 text-center text-[11px] leading-tight font-semibold">
        {reelHook}
      </div>
      <div className="absolute inset-x-2 bottom-3 text-center text-[13px] leading-tight font-semibold text-white">
        {reelCaption}
      </div>
    </div>
  );
}

function Ideas() {
  return (
    <ul className="flex flex-col gap-1.5 p-3 text-[12px]">
      {ideas.map(([t, done]) => (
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

function Floating({ children }: { children: ReactNode }) {
  return <div className="pointer-events-none absolute inset-0 hidden lg:block [&>*]:pointer-events-auto">{children}</div>;
}

export function Landing() {
  const desk = useRef<HTMLDivElement>(null);

  return (
    <div ref={desk} className="relative flex h-dvh flex-col overflow-hidden bg-desk">
      <header className="relative z-20 flex items-center justify-between px-5 py-4 sm:px-8">
        <span className="flex items-center gap-2 text-[15px] font-medium">
          <Mascot className="size-6" />
          content buddy
        </span>
        <span className="rounded-full border border-black/10 bg-white/70 px-3 py-1 text-xs text-ink-soft backdrop-blur">
          invite-only beta
        </span>
      </header>

      <Floating>
        <Window title="voice-note.m4a" dragRoot={desk} delay={0.15} float={0} className="top-[15%] left-[6%] w-60">
          <VoiceNote />
        </Window>
        <Window title="whatsapp" dragRoot={desk} delay={0.3} float={1.5} className="top-[55%] left-[5%] w-64">
          <ChatSnippet />
        </Window>
        <Window title="linkedin-draft.txt" dragRoot={desk} delay={0.45} float={3} className="top-[12%] left-[30%] hidden w-64 [@media(min-height:820px)]:block">
          <Draft />
        </Window>
        <Window title="reel-final.mov" dragRoot={desk} delay={0.25} float={2.2} className="top-[11%] right-[8%] w-40">
          <Reel />
        </Window>
        <Window title="ideas.md" dragRoot={desk} delay={0.4} float={0.8} className="top-[60%] right-[6%] w-60">
          <Ideas />
        </Window>
      </Floating>

      <main className="pointer-events-none relative z-10 flex flex-1 flex-col items-center justify-center px-5 text-center [&_button]:pointer-events-auto [&_form]:pointer-events-auto [&_input]:pointer-events-auto">
        <h1 className="font-display text-[3.4rem] leading-none font-medium sm:text-7xl lg:text-[5.5rem]">
          content buddy
        </h1>
        <p className="mt-4 max-w-md text-lg text-ink-soft sm:text-xl">
          turn voice notes and raw clips into posts and reels, right inside whatsapp.
        </p>
        <WaitlistForm source="home" className="mt-9" />
        <div className="mt-8 hidden w-full max-w-xs text-left [@media(min-height:720px)]:block lg:[@media(min-height:720px)]:hidden">
          <div className="overflow-hidden rounded-xl bg-white shadow-window">
            <ChatSnippet />
          </div>
        </div>
      </main>

      <footer className="relative z-20 flex items-center justify-between px-5 py-4 text-xs text-muted sm:px-8">
        <span>© {new Date().getFullYear()} content buddy</span>
        <span className="hidden sm:inline">only sees what you send it. never your other chats.</span>
      </footer>
    </div>
  );
}
