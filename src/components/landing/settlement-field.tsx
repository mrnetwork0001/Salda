"use client";

import { useEffect, useRef } from "react";

/**
 * Hero background: "the settlement field". A faint dot grid; payments arc from the left (Europe) to the right
 * (home), green for instant payments and gold for money set aside. Where one lands a ring opens and a short ledger
 * word fades in and out. Dots near the pointer warm up.
 *
 * One canvas, at most ~40 fps, drawn only while on screen and the tab is visible; under reduced motion it draws the
 * grid once. Decorative: aria-hidden, no pointer events.
 */
export function SettlementField({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mono =
      getComputedStyle(document.documentElement).getPropertyValue("--font-mono").trim() || "ui-monospace, monospace";

    const MOSS = "31,138,99";
    const GOLD = "233,162,59";
    const INK = "15,31,25";
    const WORDS = {
      moss: ["settled", "€4.00", "₦5,840", "receipt", "€5.00 · day 19", "paid", "arrived"],
      gold: ["set aside", "€150 held", "released", "waiting for proof", "€25 locked in"],
    };

    type Pulse = { x0: number; y0: number; cx: number; cy: number; x1: number; y1: number; t: number; dur: number; gold: boolean };
    type Ring = { x: number; y: number; age: number; gold: boolean };
    type Mark = { x: number; y: number; age: number; text: string; gold: boolean };
    let pulses: Pulse[] = [];
    let rings: Ring[] = [];
    let marks: Mark[] = [];
    let W = 0;
    let H = 0;
    let STEP = 28;
    const pointer = { x: -9999, y: -9999 };
    let raf = 0;
    let last = 0;
    let nextSpawn = 0;
    let onScreen = false;
    let tabVisible = document.visibilityState === "visible";

    const resize = () => {
      const rect = canvas.parentElement!.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = rect.width;
      H = rect.height;
      STEP = W < 700 ? 24 : 28;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(performance.now(), 0);
    };

    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    const spawn = () => {
      const gold = Math.random() < 0.3;
      const x0 = rand(0.04, 0.42) * W;
      const y0 = rand(0.12, 0.92) * H;
      const x1 = rand(0.58, 0.97) * W;
      const y1 = rand(0.12, 0.92) * H;
      const cx = (x0 + x1) / 2 + rand(-0.08, 0.08) * W;
      const cy = Math.min(y0, y1) - rand(0.15, 0.35) * H;
      pulses.push({ x0, y0, cx, cy, x1, y1, t: 0, dur: rand(1.7, 2.8), gold });
    };
    const at = (p: Pulse, t: number) => {
      const u = 1 - t;
      return [u * u * p.x0 + 2 * u * t * p.cx + t * t * p.x1, u * u * p.y0 + 2 * u * t * p.cy + t * t * p.y1];
    };

    function draw(now: number, dt: number) {
      ctx!.clearRect(0, 0, W, H);

      // dot grid, warmer near the pointer
      for (let x = STEP / 2; x < W; x += STEP) {
        for (let y = STEP / 2; y < H; y += STEP) {
          const dx = x - pointer.x;
          const dy = y - pointer.y;
          const near = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / 170);
          if (near > 0.02) {
            ctx!.fillStyle = `rgba(${MOSS},${0.12 + near * 0.55})`;
            const s = 1.3 + near * 1.6;
            ctx!.fillRect(x - s / 2, y - s / 2, s, s);
          } else {
            ctx!.fillStyle = `rgba(${INK},0.075)`;
            ctx!.fillRect(x - 0.65, y - 0.65, 1.3, 1.3);
          }
        }
      }
      if (dt === 0) return;

      // payments in flight: a fading trail and a bright head
      for (const p of pulses) {
        p.t += dt / p.dur;
        const head = Math.min(1, p.t);
        const tail = Math.max(0, head - 0.22);
        const color = p.gold ? GOLD : MOSS;
        const N = 18;
        for (let i = 0; i < N; i++) {
          const a = tail + ((head - tail) * i) / N;
          const b = tail + ((head - tail) * (i + 1)) / N;
          const [ax, ay] = at(p, a);
          const [bx, by] = at(p, b);
          ctx!.strokeStyle = `rgba(${color},${(0.55 * (i + 1)) / N})`;
          ctx!.lineWidth = 1 + (1.2 * (i + 1)) / N;
          ctx!.beginPath();
          ctx!.moveTo(ax, ay);
          ctx!.lineTo(bx, by);
          ctx!.stroke();
        }
        const [hx, hy] = at(p, head);
        const g = ctx!.createRadialGradient(hx, hy, 0, hx, hy, 12);
        g.addColorStop(0, `rgba(${color},0.55)`);
        g.addColorStop(1, `rgba(${color},0)`);
        ctx!.fillStyle = g;
        ctx!.fillRect(hx - 12, hy - 12, 24, 24);
        ctx!.fillStyle = `rgba(${color},0.95)`;
        ctx!.beginPath();
        ctx!.arc(hx, hy, 2.6, 0, Math.PI * 2);
        ctx!.fill();
        if (p.t >= 1) {
          rings.push({ x: p.x1, y: p.y1, age: 0, gold: p.gold });
          const list = p.gold ? WORDS.gold : WORDS.moss;
          marks.push({ x: p.x1, y: p.y1, age: 0, text: list[Math.floor(Math.random() * list.length)]!, gold: p.gold });
        }
      }
      pulses = pulses.filter((p) => p.t < 1);

      // landing rings
      for (const r of rings) {
        r.age += dt / 1.2;
        const color = r.gold ? GOLD : MOSS;
        ctx!.strokeStyle = `rgba(${color},${0.55 * (1 - r.age)})`;
        ctx!.lineWidth = 1.5;
        ctx!.beginPath();
        ctx!.arc(r.x, r.y, 4 + r.age * 24, 0, Math.PI * 2);
        ctx!.stroke();
      }
      rings = rings.filter((r) => r.age < 1);

      // ledger words (skipped on narrow screens, where they would sit on the copy)
      if (W < 900) marks = [];
      ctx!.font = `500 11px ${mono}`;
      for (const m of marks) {
        m.age += dt / 2.4;
        const fade = m.age < 0.15 ? m.age / 0.15 : m.age > 0.7 ? (1 - m.age) / 0.3 : 1;
        ctx!.fillStyle = m.gold ? `rgba(138,90,18,${0.7 * fade})` : `rgba(11,85,64,${0.7 * fade})`;
        ctx!.fillText(m.text, m.x + 10, m.y - 8 - m.age * 10);
      }
      marks = marks.filter((m) => m.age < 1);

      if (now > nextSpawn && pulses.length < (W < 900 ? 3 : 6)) {
        spawn();
        nextSpawn = now + rand(550, 1200);
      }
    }

    const loop = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      if (now - last >= 24) {
        draw(now, dt);
        last = now;
      }
      raf = requestAnimationFrame(loop);
    };
    const sync = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (!reduce && onScreen && tabVisible) {
        last = 0;
        raf = requestAnimationFrame(loop);
      }
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas.parentElement!);
    resize();

    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      sync();
    });
    io.observe(canvas);
    const onVis = () => {
      tabVisible = document.visibilityState === "visible";
      sync();
    };
    document.addEventListener("visibilitychange", onVis);
    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
      if (reduce) draw(performance.now(), 0);
    };
    const onLeave = () => {
      pointer.x = -9999;
      pointer.y = -9999;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className={className} />;
}
