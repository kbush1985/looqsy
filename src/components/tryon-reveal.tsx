'use client';
import { useEffect, useRef, useState } from 'react';

const COLORS = ['216,180,254', '240,171,252', '253,230,178', '255,255,255'];
const REVEAL_SECONDS = 1.8;
const STRANDS = 64;
const between = (a: number, b: number) => a + Math.random() * (b - a);

type Strand = { side: number; spread: number; length: number; phase: number; speed: number; wave: number; color: string };
type Spark = { x: number; y: number; vx: number; vy: number; size: number; born: number; life: number; color: string };

const makeStrands = (): Strand[] => Array.from({ length: STRANDS }, (_, i) => ({
  side: i % 2 ? 1 : -1,
  spread: Math.floor(i / 2) / (STRANDS / 2 - 1),
  length: between(0.72, 1),
  phase: Math.random(),
  speed: between(0.2, 0.34),
  wave: between(-0.5, 0.5),
  color: COLORS[i % 3],
}));

// Positions are fractions of the canvas, so they survive a resize.
// Strands leave a centre part, frame the face and fall in soft waves. Neighbours share a wave, so they move as locks.
function strandPoint(s: Strand, t: number, now: number): [number, number] {
  const width = (0.2 + 0.24 * s.spread) * (1 - (1 - t) ** 4) + 0.05 * t;
  const wave = Math.sin(t * 11 - now * 1.3 + s.spread * 2.4 + s.wave) * 0.04 * t ** 0.7;
  return [
    0.5 + s.side * (width + wave),
    0.2 - 0.12 * s.spread * (1 - t) ** 2 + 0.86 * s.length * t ** 1.6,
  ];
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 1.6);
  glow.addColorStop(0, `rgba(${color},${alpha * 0.55})`);
  glow.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2);
  ctx.fillStyle = `rgba(255,255,255,${alpha})`;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

// Strands of light that fall like hair, with sparkles. `finishing` fades them out in a burst, then calls onFinished.
function HairLight({ finishing, onFinished }: { finishing: boolean; onFinished: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const latest = useRef({ finishing, onFinished });
  useEffect(() => { latest.current = { finishing, onFinished }; }, [finishing, onFinished]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const strands = makeStrands();
    let sparks: Spark[] = [];
    let raf = 0, start: number | null = null, finishStart: number | null = null, nextSpark = 0;

    const draw = (ms: number) => {
      start ??= ms;
      const now = (ms - start) / 1000;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'butt';

      if (latest.current.finishing && finishStart === null) {
        finishStart = now;
        if (!still) for (let i = 0; i < 40; i++) {
          const angle = between(0, Math.PI * 2), v = between(0.12, 0.5);
          sparks.push({ x: 0.5, y: 0.4, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, size: between(3, 9), born: now, life: between(0.8, REVEAL_SECONDS), color: COLORS[i % 4] });
        }
      }
      const ending = finishStart === null ? 0 : (now - finishStart) / REVEAL_SECONDS;
      if (ending >= 1 || (still && finishStart !== null)) return latest.current.onFinished();

      const strength = (still ? 1 : Math.min(1, now / 0.9)) * Math.max(0, 1 - ending * 2);
      const STEPS = 36;
      for (const s of strands) {
        const pts = Array.from({ length: STEPS + 1 }, (_, i) => strandPoint(s, i / STEPS, now));
        ctx.lineWidth = 1;
        ctx.strokeStyle = `rgba(${s.color},${0.16 * strength})`;
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * w, y * h) : ctx.moveTo(x * w, y * h)));
        ctx.stroke();
        // A bright pulse travels from root to tip.
        const head = still ? 0.75 : ((now * s.speed + s.phase) % 1) * 1.45;
        for (let i = 0; i < STEPS; i++) {
          const behind = head - i / STEPS;
          if (behind < 0 || behind > 0.42) continue;
          const a = (1 - behind / 0.42) ** 1.6 * strength;
          ctx.beginPath();
          ctx.moveTo(pts[i][0] * w, pts[i][1] * h);
          ctx.lineTo(pts[i + 1][0] * w, pts[i + 1][1] * h);
          ctx.lineWidth = 4;
          ctx.strokeStyle = `rgba(${s.color},${a * 0.12})`;
          ctx.stroke();
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = `rgba(${s.color},${a * 0.75})`;
          ctx.stroke();
        }
      }

      if (still) {
        [[0.2, 0.3], [0.8, 0.24], [0.72, 0.62], [0.26, 0.72], [0.5, 0.1]].forEach(([x, y], i) => star(ctx, x * w, y * h, 6 + (i % 3) * 2, COLORS[i % 4], 0.85));
      } else {
        if (finishStart === null && now > nextSpark) {
          const [x, y] = strandPoint(strands[Math.floor(Math.random() * strands.length)], between(0.05, 0.9), now);
          sparks.push({ x, y, vx: between(-0.02, 0.02), vy: between(-0.05, -0.01), size: between(3, 9), born: now, life: between(0.9, 2), color: COLORS[sparks.length % 4] });
          nextSpark = now + 0.09;
        }
        sparks = sparks.filter((p) => now - p.born < p.life);
        for (const p of sparks) {
          const age = now - p.born;
          star(ctx, (p.x + p.vx * age) * w, (p.y + p.vy * age) * h, p.size, p.color, Math.sin((age / p.life) * Math.PI));
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full" />;
}

type Props = { pending: boolean; selfieUrl: string | null; resultUrl: string | null };

// The client's side of the try-on: a magical wait while the look develops, then the reveal.
// Opening a try-on that is already finished shows the picture straight away.
export function TryonReveal({ pending, selfieUrl, resultUrl }: Props) {
  // Signed URLs change on every refresh while we wait. Keep the first so the photo isn't downloaded again.
  const [selfie] = useState(selfieUrl);
  const [magic, setMagic] = useState(pending);
  const [loaded, setLoaded] = useState(false);

  if (!pending && !resultUrl) {
    return (
      <div className="flex aspect-[3/4] w-full items-center justify-center rounded-xl bg-neutral-100 p-4 text-center text-sm text-neutral-500">
        This try-on didn’t work.
      </div>
    );
  }
  return (
    <div className={`relative isolate aspect-[3/4] w-full overflow-hidden rounded-xl ${magic ? 'bg-violet-950' : 'bg-neutral-100'}`}>
      {magic && (
        <div aria-hidden className="absolute inset-0 overflow-hidden">
          {selfie && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={selfie} alt="" className="absolute inset-0 size-full scale-110 object-cover blur-[5px]" />
          )}
          <div className="absolute inset-0 bg-linear-to-b from-violet-950/60 via-violet-950/35 to-violet-950/70" />
          <div className="absolute inset-0 animate-tryon-glow bg-radial-[at_50%_35%] from-fuchsia-300/30 to-transparent to-70% motion-reduce:animate-none" />
        </div>
      )}
      {resultUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={resultUrl}
          alt="You with this look"
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(true)}
          className={`absolute inset-0 size-full object-cover ${!magic ? '' : loaded ? 'animate-tryon-reveal motion-reduce:animate-none' : 'opacity-0'}`}
        />
      )}
      {magic && <HairLight finishing={loaded} onFinished={() => setMagic(false)} />}
      <p role="status" className="sr-only">
        {pending ? 'Creating your look. This usually takes under a minute.' : magic ? 'Your look is ready.' : ''}
      </p>
    </div>
  );
}
