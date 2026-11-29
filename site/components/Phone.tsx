'use client';

import { BatteryFull, Camera, ChevronLeft, Mic, Phone as PhoneIcon, Plus, Signal, Video, Wifi } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Mascot } from './ui';

/** Design size of the device (screen 390×844 plus a 12px bezel). */
const W = 414;
const H = 868;

/** Scales a fixed-size iPhone to fit its parent box, keeping real proportions. */
export function Phone({ children, status }: { children: ReactNode; status: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      setScale(Math.min(1, width / W, height / H));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={box} className="flex h-full min-h-0 w-full items-center justify-center">
      <div
        style={{ width: W * (scale ?? 0), height: H * (scale ?? 0), visibility: scale ? 'visible' : 'hidden' }}
        className="relative"
      >
        <div
          style={{ width: W, height: H, transform: `scale(${scale ?? 1})`, transformOrigin: 'top left' }}
          className="absolute top-0 left-0"
        >
          <Device status={status}>{children}</Device>
        </div>
      </div>
    </div>
  );
}

function Device({ children, status }: { children: ReactNode; status: string }) {
  return (
    <div className="relative size-full rounded-[64px] bg-gradient-to-br from-[#3a3a3c] via-[#1c1c1e] to-[#2c2c2e] p-[12px] shadow-[0_50px_100px_-30px_rgba(10,10,10,.65),0_0_0_1.5px_#0a0a0a,inset_0_0_0_1.5px_rgba(255,255,255,.14)]">
      {/* Side buttons */}
      <span className="absolute top-[150px] -left-[3px] h-8 w-[3px] rounded-l bg-[#2a2a2c]" />
      <span className="absolute top-[205px] -left-[3px] h-14 w-[3px] rounded-l bg-[#2a2a2c]" />
      <span className="absolute top-[275px] -left-[3px] h-14 w-[3px] rounded-l bg-[#2a2a2c]" />
      <span className="absolute top-[230px] -right-[3px] h-20 w-[3px] rounded-r bg-[#2a2a2c]" />

      <div className="relative flex size-full flex-col overflow-hidden rounded-[52px] bg-[#0b0b0b]">
        {/* Status bar + Dynamic Island */}
        <div className="relative flex h-[54px] shrink-0 items-center justify-between px-8 pt-1 text-[15px] font-semibold text-paper">
          <span className="w-16 text-center">9:41</span>
          <span className="absolute top-[11px] left-1/2 h-[34px] w-[120px] -translate-x-1/2 rounded-full bg-black" />
          <span className="flex w-16 items-center justify-end gap-1.5">
            <Signal className="size-4" strokeWidth={2.5} />
            <Wifi className="size-4" strokeWidth={2.5} />
            <BatteryFull className="size-6" strokeWidth={1.75} />
          </span>
        </div>

        {/* Chat header */}
        <div className="flex shrink-0 items-center gap-2.5 border-b border-white/[0.07] px-3 pt-1 pb-2.5 text-paper">
          <ChevronLeft className="size-7 text-sun" strokeWidth={2.25} />
          <Mascot className="size-9" />
          <div className="leading-tight">
            <div className="text-[15px] font-semibold">content buddy</div>
            <div className="text-[12px] text-sun/80">{status}</div>
          </div>
          <span className="ml-auto flex items-center gap-5 pr-2 text-sun">
            <Video className="size-[22px]" strokeWidth={2} />
            <PhoneIcon className="size-5" strokeWidth={2} />
          </span>
        </div>

        {/* Messages */}
        <div className="relative flex min-h-0 flex-1 flex-col justify-end gap-2.5 overflow-hidden px-3.5 pt-6 pb-3 [mask-image:linear-gradient(to_bottom,transparent,black_14%)]">
          {children}
        </div>

        {/* Input bar */}
        <div className="flex shrink-0 items-center gap-3 px-3 pt-2 pb-1 text-sun">
          <Plus className="size-6" strokeWidth={2} />
          <span className="flex-1 rounded-full bg-[#1c1c1e] px-4 py-2 text-[15px] text-paper/35">message</span>
          <Camera className="size-[22px]" strokeWidth={2} />
          <span className="grid size-9 place-items-center rounded-full bg-sun text-ink">
            <Mic className="size-[18px]" strokeWidth={2.25} />
          </span>
        </div>

        {/* Home indicator */}
        <div className="flex h-7 shrink-0 items-center justify-center">
          <span className="h-[5px] w-[134px] rounded-full bg-paper/80" />
        </div>
      </div>
    </div>
  );
}
