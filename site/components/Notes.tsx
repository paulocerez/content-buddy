import { Mascot, Tag } from './ui';
import { Window } from './desk';

/** Pixel-block rainbow arch drawn behind the notes window. */
function PixelArch() {
  const cols = 38;
  const blocks: { x: number; y: number; c: string }[] = [];
  for (let i = 0; i < cols; i++) {
    const t = i / (cols - 1);
    const angle = Math.PI * (1 - t);
    const x = 50 + Math.cos(angle) * 46;
    const top = 92 - Math.sin(angle) * 78;
    const hue = 330 - t * 230;
    const height = Math.round(3 + (1 - Math.sin(angle)) * 7);
    for (let r = 0; r < height; r++) blocks.push({ x, y: top + r * 2.6, c: `hsl(${hue} 85% ${62 + (r % 2) * 6}%)` });
  }
  return (
    <div className="pointer-events-none absolute inset-x-0 top-6 hidden h-[640px] md:block" aria-hidden="true">
      {blocks.map((b, i) => (
        <span
          key={i}
          className="absolute size-[22px] rounded-[3px] shadow-[inset_0_-3px_0_rgba(0,0,0,.12),inset_0_2px_0_rgba(255,255,255,.35)]"
          style={{ left: `calc(${b.x}% - 11px)`, top: `${b.y}%`, background: b.c }}
        />
      ))}
    </div>
  );
}

export function Notes() {
  return (
    <section id="notes" className="relative scroll-mt-14 overflow-hidden px-5 pt-10 pb-28 sm:px-8">
      <div className="mb-10 flex justify-center">
        <Tag>why we built this</Tag>
      </div>
      <div className="relative mx-auto max-w-6xl">
        <PixelArch />
        <div className="relative mx-auto max-w-xl pt-8 md:pt-20">
          <Window title="notes">
            <div className="flex flex-col gap-4 bg-[#fffef6] px-7 py-8 text-[17px] leading-relaxed">
              <p>most people have something worth saying. very few have the time to turn it into posts.</p>
              <p>
                we don’t think that’s a discipline problem. it’s a format problem: content tools want you to sit at a
                dashboard and stare at a blank page.
              </p>
              <p>
                so{' '}
                <mark className="rounded bg-sun/80 px-1 text-ink">we put the whole thing where you already are.</mark>{' '}
                you talk, ramble and send clips. content buddy does the shaping, and nudges you when you go quiet.
              </p>
              <p>
                it’s early and invite-only while we learn. join the waitlist and tell us what you’d want it to do.
              </p>
              <div className="mt-2 flex items-center gap-3 border-t border-black/5 pt-5">
                <Mascot className="size-9" />
                <div className="text-sm leading-tight">
                  <div className="font-medium">the content buddy team</div>
                  <div className="text-muted">private beta</div>
                </div>
                <span className="ml-auto font-hand text-3xl text-ink/80">buddy x</span>
              </div>
            </div>
          </Window>
        </div>
      </div>
    </section>
  );
}
