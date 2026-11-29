'use client';

import { BatteryMedium, Signal, Wifi } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Mascot } from './ui';

const links = [
  { href: '#features', label: 'features' },
  { href: '#notes', label: 'why' },
  { href: '#join', label: 'early access' },
  { href: '#faq', label: 'faq' },
];

function useClock() {
  const [now, setNow] = useState('');
  useEffect(() => {
    const fmt = () =>
      new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s?([AP]M)/, ' $1');
    const first = setTimeout(() => setNow(fmt()), 0);
    const t = setInterval(() => setNow(fmt()), 15_000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  return now;
}

export function Nav() {
  const time = useClock();
  return (
    <header className="sticky top-0 z-50 border-b border-black/[0.06] bg-cream/80 backdrop-blur-xl">
      <nav className="relative flex h-[52px] items-center justify-between px-4 sm:px-6" aria-label="Main">
        <div className="flex items-center gap-5 text-[15px]">
          <a href="#top" className="font-medium">
            content buddy
          </a>
          <div className="hidden items-center gap-4 text-ink-soft md:flex">
            {links.map((l) => (
              <a key={l.href} href={l.href} className="transition-colors hover:text-ink">
                {l.label}
              </a>
            ))}
          </div>
        </div>

        <a href="#top" className="absolute left-1/2 -translate-x-1/2" aria-label="Content Buddy home">
          <Mascot className="size-7" />
        </a>

        <div className="flex items-center gap-4 text-[15px]">
          <div className="hidden items-center gap-3.5 text-muted sm:flex" aria-hidden="true">
            <Signal className="size-4" strokeWidth={2} />
            <Wifi className="size-4" strokeWidth={2} />
            <BatteryMedium className="size-5" strokeWidth={1.75} />
            <span className="min-w-[64px] tabular-nums">{time}</span>
          </div>
          <a href="#join" className="font-medium text-link hover:underline">
            get early access
          </a>
        </div>
      </nav>
    </header>
  );
}
