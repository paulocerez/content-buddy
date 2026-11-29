'use client';

import rough from 'roughjs';
import type { Options } from 'roughjs/bin/core';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

/** Black-marker look shared by every hand-drawn shape. */
const INK = '#141414';
export const PENCIL = '#a3a3a3';
const marker: Options = {
  stroke: INK,
  strokeWidth: 1.8,
  roughness: 0.8,
  bowing: 1,
  preserveVertices: false,
};

const gen = rough.generator();

type Pt = [number, number];

/** Small deterministic PRNG so every shape looks the same on every render. */
function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function Paths({ drawables }: { drawables: ReturnType<typeof gen.path>[] }) {
  return (
    <>
      {drawables.flatMap((d, i) =>
        gen.toPaths(d).map((p, j) => (
          <path
            key={`${i}-${j}`}
            d={p.d}
            stroke={p.stroke}
            strokeWidth={p.strokeWidth}
            fill={p.fill ?? 'none'}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )),
      )}
    </>
  );
}

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      // Border box, so padding is inside the drawn outline.
      const box = e!.borderBoxSize?.[0];
      const width = box ? box.inlineSize : el.offsetWidth;
      const height = box ? box.blockSize : el.offsetHeight;
      setSize((s) => (s && Math.abs(s.w - width) < 1 && Math.abs(s.h - height) < 1 ? s : { w: width, h: height }));
    });
    ro.observe(el, { box: 'border-box' });
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/** Wobbly closed outline: corners and edge midpoints nudged, then a smooth curve through them. */
function wobblyOutline(w: number, h: number, seed: number, amount: number): Pt[] {
  const r = prng(seed);
  const j = () => (r() - 0.5) * 2 * amount;
  const pts: Pt[] = [];
  const corner = (x: number, y: number) => pts.push([x + j(), y + j()]);
  const edge = (x1: number, y1: number, x2: number, y2: number) => {
    for (const t of [0.33, 0.66]) pts.push([x1 + (x2 - x1) * t + j() * 0.6, y1 + (y2 - y1) * t + j() * 0.6]);
  };
  corner(0, 0);
  edge(0, 0, w, 0);
  corner(w, 0);
  edge(w, 0, w, h);
  corner(w, h);
  edge(w, h, 0, h);
  corner(0, h);
  edge(0, h, 0, 0);
  return pts;
}

function roundedRect(w: number, h: number, rad: number) {
  const r = Math.min(rad, h / 2, w / 2);
  return `M${r},0 H${w - r} Q${w},0 ${w},${r} V${h - r} Q${w},${h} ${w - r},${h} H${r} Q0,${h} 0,${h - r} V${r} Q0,0 ${r},0 Z`;
}

export type SketchKind = 'frame' | 'box' | 'pill' | 'circle';

/**
 * Wraps children and draws a hand-drawn marker outline around them.
 * `frame` is an organic, not-quite-rectangular outline; `box`/`pill` are rounded and slightly rough.
 */
export function Sketch({
  kind = 'box',
  seed = 1,
  children,
  className = '',
  strokeWidth,
  radius = 14,
  fill,
  as: Tag = 'div',
  innerClassName = 'relative block',
  stroke,
  single = true,
}: {
  kind?: SketchKind;
  seed?: number;
  children?: ReactNode;
  className?: string;
  strokeWidth?: number;
  radius?: number;
  fill?: string;
  as?: 'div' | 'span' | 'li';
  innerClassName?: string;
  /** Line colour (defaults to marker black). */
  stroke?: string;
  /** Draw each line once instead of the double sketch stroke. */
  single?: boolean;
}) {
  const [ref, size] = useSize<HTMLDivElement>();

  const drawables = useMemo(() => {
    if (!size || size.w < 4 || size.h < 4) return [];
    const { w, h } = size;
    const opts: Options = {
      ...marker,
      seed,
      stroke: stroke ?? INK,
      disableMultiStroke: single,
      strokeWidth: strokeWidth ?? marker.strokeWidth,
      ...(fill ? { fill, fillStyle: 'solid' } : {}),
    };
    if (kind === 'frame') {
      const pts = wobblyOutline(w, h, seed, Math.min(14, Math.max(6, Math.min(w, h) * 0.025)));
      return [gen.curve([...pts, pts[0]!, pts[1]!], { ...opts, roughness: 0.7 })];
    }
    if (kind === 'circle') return [gen.ellipse(w / 2, h / 2, w + 10, h + 6, { ...opts, roughness: 1.1 })];
    return [gen.path(roundedRect(w, h, kind === 'pill' ? h / 2 : radius), opts)];
  }, [size, kind, seed, strokeWidth, radius, fill, stroke, single]);

  return (
    <Tag ref={ref as never} className={`relative ${className}`}>
      <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden="true">
        <Paths drawables={drawables} />
      </svg>
      <span className={innerClassName}>{children}</span>
    </Tag>
  );
}

/** A loose hand-drawn underline that fills its parent's width. */
export function Scribble({ seed = 3, className = '' }: { seed?: number; className?: string }) {
  const [ref, size] = useSize<HTMLSpanElement>();
  const drawables = useMemo(() => {
    if (!size) return [];
    const r = prng(seed);
    const { w, h } = size;
    const pts: Pt[] = [];
    const steps = 6;
    for (let i = 0; i <= steps; i++) pts.push([(w * i) / steps, h * 0.5 + (r() - 0.5) * h * 0.7]);
    return [gen.curve(pts, { ...marker, seed, strokeWidth: 1.8, roughness: 1, disableMultiStroke: true })];
  }, [size, seed]);
  return (
    <span ref={ref} className={`pointer-events-none block ${className}`} aria-hidden="true">
      <svg className="size-full overflow-visible">
        <Paths drawables={drawables} />
      </svg>
    </span>
  );
}

/** Hand-drawn curvy arrow, pointing right then down-ish. */
export function Doodle({ kind, className = '' }: { kind: 'arrow-down' | 'arrow-right'; className?: string }) {
  const drawables = useMemo(() => {
    const o: Options = { ...marker, seed: kind === 'arrow-down' ? 11 : 12, strokeWidth: 1.6, disableMultiStroke: true };
    if (kind === 'arrow-down')
      return [
        gen.curve([[10, 6], [40, 10], [58, 30], [52, 62]], o),
        gen.linearPath([[40, 52], [52, 64], [62, 50]], o),
      ];
    return [
      gen.curve([[4, 34], [22, 12], [52, 10], [80, 22]], o),
      gen.linearPath([[66, 10], [81, 22], [64, 32]], o),
    ];
  }, [kind]);
  return (
    <svg viewBox={kind === 'arrow-down' ? '0 0 72 72' : '0 0 90 44'} className={`overflow-visible ${className}`} aria-hidden="true">
      <Paths drawables={drawables} />
    </svg>
  );
}

/** Buddy, sketched: a speech bubble with a face. */
export function SketchMascot({ className = 'size-9' }: { className?: string }) {
  const drawables = useMemo(() => {
    const o: Options = { ...marker, seed: 7, strokeWidth: 2.2, roughness: 0.7, disableMultiStroke: true };
    return [
      gen.path(
        'M32 5c15 0 27 10.5 27 24.5S47 54 32 54c-3 0-6-.4-8.8-1.2L11 58l3.3-10.2C8.7 43.3 5 36.8 5 29.5 5 15.5 17 5 32 5Z',
        o,
      ),
      gen.ellipse(23, 27, 5, 7, { ...o, fill: INK, fillStyle: 'solid', roughness: 0.4 }),
      gen.ellipse(41, 27, 5, 7, { ...o, fill: INK, fillStyle: 'solid', roughness: 0.4 }),
      gen.arc(32, 35, 18, 12, 0.15, Math.PI - 0.15, false, o),
    ];
  }, []);
  return (
    <svg viewBox="0 0 64 64" className={`overflow-visible ${className}`} aria-hidden="true">
      <Paths drawables={drawables} />
    </svg>
  );
}
