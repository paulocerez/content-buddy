'use client';

import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { heroChat } from '@/lib/demo-content';
import { Bubble, PhoneFrame, TypingBubble } from './Chat';

const TYPING_MS = 1100;
const READ_MS = 1900;
const RESTART_MS = 4200;

/** A phone that plays a scripted Content Buddy conversation on loop while visible. */
export function HeroChat() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: '-80px' });
  const reduce = useReducedMotion();
  const [count, setCount] = useState(1);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    if (reduce || !inView) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (count >= heroChat.length) {
      timers.push(setTimeout(() => setCount(1), RESTART_MS));
    } else {
      const next = heroChat[count]!;
      if (next.from === 'buddy') {
        timers.push(setTimeout(() => setTyping(true), READ_MS * 0.5));
        timers.push(
          setTimeout(() => {
            setTyping(false);
            setCount((c) => c + 1);
          }, READ_MS * 0.5 + TYPING_MS),
        );
      } else {
        timers.push(setTimeout(() => setCount((c) => c + 1), READ_MS));
      }
    }
    return () => timers.forEach(clearTimeout);
  }, [count, inView, reduce]);

  const visible = reduce ? heroChat.slice(-4) : heroChat.slice(0, count);
  const status = typing ? 'typing…' : 'online';

  return (
    <div ref={ref} className="relative">
      <PhoneFrame status={status} className="h-[600px] sm:h-[640px]">
        <div className="flex flex-1 flex-col justify-end gap-2 overflow-hidden px-3 pt-3 pb-3" aria-live="off">
          <div className="mx-auto mb-auto rounded-lg bg-paper/80 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-ink/50 uppercase">
            Today
          </div>
          <AnimatePresence initial={false} mode="popLayout">
            {visible.map((msg) => (
              <motion.div
                key={msg.id}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                style={{ originX: msg.from === 'me' ? 1 : 0 }}
                className="flex flex-col"
              >
                <Bubble msg={msg} />
              </motion.div>
            ))}
            {typing ? <TypingBubble key="typing" /> : null}
          </AnimatePresence>
        </div>
      </PhoneFrame>
    </div>
  );
}
