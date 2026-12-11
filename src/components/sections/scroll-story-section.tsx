"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

/*
 * Scroll-driven biryani story.
 * Frames live in /public/scroll-story/{desktop,mobile}/0001.webp … NNNN.webp
 * Sequence: spices → rice → combi oven → pot with chicken piece (finale).
 */

const FRAME_COUNT = 202;

// Frame index (0-based) where each segment starts.
const SEG = {
  spices: 0,
  rice: 32,
  oven: 112,
  finale: 165,
};

// Background fill behind the frame on tall/narrow screens, per segment.
const FILL = {
  cream: [248, 244, 236], // #F8F4EC, matches --background
  steel: [120, 116, 110],
};


const pad = (n: number) => String(n).padStart(4, "0");
const frameSrc = (set: "desktop" | "mobile", i: number) => `/scroll-story/${set}/${pad(i + 1)}.webp`;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

function mix(a: number[], b: number[], t: number) {
  return a.map((v, i) => Math.round(v + (b[i] - v) * t));
}

// Length (in frames) of the dissolves between scenes.
const XFADE = 12;

// The heading sits over the opening spices shot and fades out by this frame.
const HEADING_FADE_END = 20;

function fillFor(frame: number) {
  if (frame < SEG.oven - XFADE) return FILL.cream;
  if (frame < SEG.oven) return mix(FILL.cream, FILL.steel, (frame - (SEG.oven - XFADE)) / XFADE);
  if (frame < SEG.finale - XFADE) return FILL.steel;
  if (frame < SEG.finale) return mix(FILL.steel, FILL.cream, (frame - (SEG.finale - XFADE)) / XFADE);
  return FILL.cream;
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const subscribeReducedMotion = (cb: () => void) => {
  const mq = window.matchMedia(REDUCED_MOTION);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

export function ScrollStorySection() {
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );

  if (reducedMotion) return <StaticStory />;
  return <AnimatedStory />;
}

function AnimatedStory() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!section || !stage || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const set: "desktop" | "mobile" = window.innerWidth < 768 ? "mobile" : "desktop";
    const images: (HTMLImageElement | null)[] = new Array(FRAME_COUNT).fill(null);
    const loaded: boolean[] = new Array(FRAME_COUNT).fill(false);
    let cancelled = false;
    let currentFrame = -1; // last drawn position (float), -1 = force redraw
    let shown = -1; // eased frame position that follows the scroll
    let raf = 0;

    const nearestLoaded = (i: number) => {
      for (let d = 0; d < FRAME_COUNT; d++) {
        if (i - d >= 0 && loaded[i - d]) return i - d;
        if (i + d < FRAME_COUNT && loaded[i + d]) return i + d;
      }
      return -1;
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const { width, height } = stage.getBoundingClientRect();
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      currentFrame = -1;
      onScroll();
    };

    // Draw a fractional frame position: frame N blended into frame N+1,
    // so the motion stays smooth even between the 10fps source frames.
    const draw = (pos: number) => {
      const frame = Math.floor(pos);
      const frac = pos - frame;
      const idx = nearestLoaded(frame);
      const cw = canvas.width;
      const ch = canvas.height;
      const [r, g, b] = fillFor(frame);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(0, 0, cw, ch);
      if (idx < 0) return;
      const img = images[idx]!;
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const cover = Math.max(cw / iw, ch / ih);
      // Landscape screens: full cover. Portrait screens: zoom in just enough
      // to keep the tray / oven / pot in view and fill the rest with colour.
      const portrait = ch > cw;
      const scale = portrait ? Math.min(cover, (cw / iw) * 1.8) : cover;
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = (cw - dw) / 2;
      const dy = portrait ? Math.max(0, (ch - dh) * 0.32) : (ch - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
      const nextIdx = frame + 1;
      if (frac > 0.02 && idx === frame && nextIdx < FRAME_COUNT && loaded[nextIdx]) {
        ctx.globalAlpha = frac;
        ctx.drawImage(images[nextIdx]!, dx, dy, dw, dh);
        ctx.globalAlpha = 1;
      }
      if (portrait && dh < ch) {
        // Soft edges so the frame melts into the fill colour.
        const fade = Math.min(80 * (canvas.width / stage.clientWidth), dh * 0.2);
        const top = ctx.createLinearGradient(0, dy, 0, dy + fade);
        top.addColorStop(0, `rgba(${r},${g},${b},1)`);
        top.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = top;
        ctx.fillRect(0, dy - 1, cw, fade + 1);
        const bot = ctx.createLinearGradient(0, dy + dh - fade, 0, dy + dh);
        bot.addColorStop(0, `rgba(${r},${g},${b},0)`);
        bot.addColorStop(1, `rgba(${r},${g},${b},1)`);
        ctx.fillStyle = bot;
        ctx.fillRect(0, dy + dh - fade, cw, fade + 1);
      }
    };

    const progress = () => {
      const rect = section.getBoundingClientRect();
      const scrollable = section.offsetHeight - stage.offsetHeight;
      return clamp(-rect.top / Math.max(1, scrollable));
    };

    function tick() {
      raf = 0;
      const p = progress();
      const target = p * (FRAME_COUNT - 1);
      // Ease towards the scroll position so wheel / trackpad jumps play out
      // smoothly instead of snapping.
      if (shown < 0) shown = target;
      shown += (target - shown) * 0.16;
      if (Math.abs(target - shown) < 0.05) shown = target;
      if (currentFrame < 0 || Math.abs(shown - currentFrame) > 0.01) {
        currentFrame = shown;
        draw(shown);
      }
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${p})`;
      if (headingRef.current) headingRef.current.style.opacity = String(clamp(1 - shown / HEADING_FADE_END));
      if (shown !== target) raf = requestAnimationFrame(tick);
    }

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    // Load frames: first frame, then every 8th (quick coverage), then the rest.
    const order: number[] = [];
    for (const step of [8, 4, 2, 1]) for (let i = 0; i < FRAME_COUNT; i += step) if (!order.includes(i)) order.push(i);
    let next = 0;
    const loadNext = () => {
      if (cancelled || next >= order.length) return;
      const i = order[next++];
      const img = new Image();
      img.decoding = "async";
      img.src = frameSrc(set, i);
      img.onload = () => {
        if (cancelled) return;
        images[i] = img;
        loaded[i] = true;
        // Redraw if this frame is closer to what should be on screen.
        const want = Math.round(progress() * (FRAME_COUNT - 1));
        if (Math.abs(want - i) <= Math.abs(want - nearestLoaded(want)) || nearestLoaded(want) === i) {
          currentFrame = -1;
          onScroll();
        }
        loadNext();
      };
      img.onerror = () => loadNext();
    };
    // A few parallel loaders.
    for (let k = 0; k < 6; k++) loadNext();

    resize();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", resize);
    return () => {
      cancelled = true;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-label="How we make our biryani"
      className="relative h-[420vh] bg-background md:h-[520vh]"
    >
      <div
        ref={stageRef}
        className="sticky top-14 h-[calc(100svh-7.5rem)] overflow-hidden md:top-20 md:h-[calc(100svh-5rem)]"
      >
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />

        {/* Headline over the opening spices shot — fades out as the story moves on. */}
        <div
          ref={headingRef}
          className="pointer-events-none absolute inset-x-0 top-8 flex justify-center px-6 text-center md:top-14"
        >
          <div>
            <h1 className="font-heading text-3xl font-bold leading-[1.2] text-primary drop-shadow-sm md:text-5xl">
              Rooted in Real
              <br />
              Indian Flavour.
            </h1>
            <div className="mx-auto mt-3 h-1 w-16 bg-primary md:w-20" />
          </div>
        </div>

        {/* Progress bar */}
        <div className="absolute inset-x-0 top-0 h-0.5 bg-border/40">
          <div ref={progressRef} className="h-full origin-left bg-accent" style={{ transform: "scaleX(0)" }} />
        </div>
      </div>
    </section>
  );
}

function StaticStory() {
  return (
    <section className="relative isolate h-[76vh] overflow-hidden" aria-label="IBC biryani">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/scroll-story/poster.webp"
        alt="Chicken dum biryani in a copper pot with a chicken leg piece on top"
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-x-0 top-8 flex justify-center px-6 text-center md:top-14">
        <div>
          <h1 className="font-heading text-3xl font-bold leading-[1.2] text-primary drop-shadow-sm md:text-5xl">
            Rooted in Real
            <br />
            Indian Flavour.
          </h1>
          <div className="mx-auto mt-3 h-1 w-16 bg-primary md:w-20" />
        </div>
      </div>
    </section>
  );
}
