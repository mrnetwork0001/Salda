import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { evolvePath } from "@remotion/paths";
import { scene, wordAt } from "../timing";
import { C, TONE, display, mono, sans, serif, type Tone } from "../theme";
import { clamp, expo, ramp, soft } from "../ui/motion";

/** Scene-local frame of a spoken word (first match). */
export const useCue = (id: string) => {
  const from = scene(id).from;
  return (word: string, n = 0) => wordAt(id, word, n) - from;
};

/** Salda's surfaces: warm sand with a moss and gold glow (light), or the landing page's deep green with a faint grid (dark). */
export const Fill: React.FC<{ tone: Tone; children?: React.ReactNode; glow?: [number, number] }> = ({ tone, children, glow = [78, 18] }) => {
  const f = useCurrentFrame();
  const drift = Math.sin(f / 90) * 3;
  if (tone === "light") {
    return (
      <AbsoluteFill style={{ background: C.sand50 }}>
        <AbsoluteFill style={{ background: `radial-gradient(1100px 700px at ${glow[0] + drift}% ${glow[1]}%, rgba(181,223,201,0.55), transparent 65%), radial-gradient(900px 600px at ${8 - drift}% 92%, rgba(251,239,213,0.9), transparent 60%)` }} />
        <AbsoluteFill style={{ backgroundImage: "radial-gradient(rgba(15,31,25,0.07) 1px, transparent 1px)", backgroundSize: "26px 26px", opacity: 0.6 }} />
        {children}
      </AbsoluteFill>
    );
  }
  const bg = tone === "brand" ? `linear-gradient(135deg, ${C.moss600}, ${C.moss800} 60%, ${C.moss900})` : C.deep;
  return (
    <AbsoluteFill style={{ background: bg }}>
      <AbsoluteFill style={{ background: `radial-gradient(1000px 700px at ${glow[0] + drift}% ${glow[1]}%, rgba(31,138,99,${tone === "brand" ? 0.35 : 0.28}), transparent 65%), radial-gradient(800px 600px at ${10 - drift}% 95%, rgba(233,162,59,0.10), transparent 60%)` }} />
      <AbsoluteFill style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)", backgroundSize: "64px 64px", maskImage: "radial-gradient(ellipse at 50% 40%, black 30%, transparent 80%)" }} />
      {children}
    </AbsoluteFill>
  );
};

/** Small uppercase label, like the app's section kickers. */
export const Kicker: React.FC<{ children: React.ReactNode; tone?: Tone; style?: React.CSSProperties }> = ({ children, tone = "light", style }) => (
  <div style={{ fontFamily: sans, fontSize: 20, fontWeight: 600, letterSpacing: "0.22em", textTransform: "uppercase", color: tone === "light" ? C.moss600 : C.moss300, ...style }}>{children}</div>
);

/** Fades and lifts its children in at `at` (scene-local), optionally out at `out`. */
export const In: React.FC<{ at: number; out?: number; y?: number; blur?: boolean; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, out, y = 24, blur = true, children, style }) => {
  const f = useCurrentFrame();
  const p = ramp(f, at, at + 18);
  const o = out != null ? interpolate(f, [out, out + 12], [1, 0], clamp) : 1;
  return <div style={{ opacity: p * o, transform: `translateY(${(1 - p) * y}px)`, filter: blur && p < 1 ? `blur(${(1 - p) * 8}px)` : undefined, ...style }}>{children}</div>;
};

/** A white card in the app's style. */
export const Card: React.FC<{ children: React.ReactNode; style?: React.CSSProperties; dark?: boolean }> = ({ children, style, dark }) => (
  <div style={{
    borderRadius: 28, padding: "28px 32px",
    background: dark ? "rgba(255,255,255,0.05)" : "#ffffff",
    boxShadow: dark ? "0 0 0 1px rgba(255,255,255,0.10)" : "0 0 0 1px rgba(15,31,25,0.07), 0 24px 60px rgba(10,66,51,0.10)",
    ...style,
  }}>{children}</div>
);

export const Pill: React.FC<{ children: React.ReactNode; tone?: "moss" | "gold" | "clay" | "dark"; style?: React.CSSProperties }> = ({ children, tone = "moss", style }) => {
  const t = { moss: [C.moss50, C.moss700, C.moss200], gold: [C.gold100, C.gold700, "#F3D9A6"], clay: [C.clay100, C.clay600, "#F2C2B6"], dark: ["rgba(255,255,255,0.08)", C.moss200, "rgba(255,255,255,0.14)"] }[tone];
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "8px 18px", borderRadius: 999, background: t[0], color: t[1], boxShadow: `inset 0 0 0 1.5px ${t[2]}`, fontFamily: sans, fontWeight: 600, fontSize: 22, ...style }}>{children}</span>;
};

/** A live dot, as in the app's LIVE FIBER badge. */
export const LiveDot: React.FC<{ color?: string }> = ({ color = C.moss500 }) => {
  const f = useCurrentFrame();
  const r = (f % 45) / 45;
  return (
    <span style={{ position: "relative", display: "inline-block", width: 12, height: 12 }}>
      <span style={{ position: "absolute", inset: 0, borderRadius: 6, background: color }} />
      <span style={{ position: "absolute", inset: -8 * r, borderRadius: 99, border: `2px solid ${color}`, opacity: 1 - r }} />
    </span>
  );
};

/**
 * Salda's mark: six white segments of a ring with one gold segment, round a centre dot.
 * `p` 0 -> 1 draws it: segments appear in turn, the gold one last, then the dot.
 */
export const Mark: React.FC<{ size: number; p?: number; tile?: boolean; spin?: number }> = ({ size, p = 1, tile = true, spin = 0 }) => {
  const seg = 16.94, gap = 4, circ = 2 * Math.PI * 20;
  const shown = Math.max(0, Math.min(6, p * 7));
  return (
    <svg width={size} height={size} viewBox="0 0 64 64">
      <defs>
        <linearGradient id="salda-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0F6B4F" />
          <stop offset="1" stopColor="#0A4233" />
        </linearGradient>
      </defs>
      {tile && <rect width="64" height="64" rx="16" fill="url(#salda-g)" />}
      <g transform={`translate(32 32) scale(0.82) rotate(${spin}) translate(-32 -32)`}>
        {Array.from({ length: 6 }, (_, i) => {
          const gold = i === 0; // the gold segment is drawn last
          const a = Math.max(0, Math.min(1, shown - (gold ? 5 : i - 1)));
          return (
            <circle key={i} cx="32" cy="32" r="20" fill="none" stroke={gold ? C.gold400 : "#ffffff"} strokeWidth="6"
              strokeDasharray={`${seg * a} ${circ - seg * a}`} transform={`rotate(${-84 + i * 60} 32 32)`} opacity={a > 0 ? 1 : 0} />
          );
        })}
        <circle cx="32" cy="32" r={5 * Math.max(0, Math.min(1, p * 7 - 6))} fill="#ffffff" />
      </g>
    </svg>
  );
};

/** The wordmark lockup: mark + "Salda" in Fraunces. */
export const Lockup: React.FC<{ size?: number; p?: number; color?: string }> = ({ size = 120, p = 1, color = "#ffffff" }) => (
  <div style={{ display: "flex", alignItems: "center", gap: size * 0.28 }}>
    <Mark size={size} p={p} />
    <span style={{ fontFamily: display, fontWeight: 600, fontSize: size * 0.86, color, letterSpacing: "-0.02em" }}>Salda</span>
  </div>
);

/** A real logo from public/logos (or public/brand). */
export const Logo: React.FC<{ src: string; h: number; style?: React.CSSProperties }> = ({ src, h, style }) => (
  <Img src={staticFile(src)} style={{ height: h, width: "auto", display: "block", ...style }} />
);

/** A curved route between two points with a travelling dot, like the landing page's hero lines. */
export const Route: React.FC<{
  from: [number, number]; to: [number, number]; bend?: number; at: number; dur?: number; color?: string; dashed?: boolean; width?: number; dot?: boolean; pulse?: number;
}> = ({ from, to, bend = -0.25, at, dur = 40, color = C.moss300, dashed = true, width = 3, dot = true, pulse }) => {
  const f = useCurrentFrame();
  const mx = (from[0] + to[0]) / 2, my = (from[1] + to[1]) / 2;
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const cx = mx - dy * bend, cy = my + dx * bend;
  const d = `M ${from[0]} ${from[1]} Q ${cx} ${cy} ${to[0]} ${to[1]}`;
  const p = ramp(f, at, at + dur, soft);
  const ev = evolvePath(p, d);
  const q = pulse != null ? ((f - pulse) % 50) / 50 : p;
  const t = Math.max(0, Math.min(1, q));
  const px = (1 - t) * (1 - t) * from[0] + 2 * (1 - t) * t * cx + t * t * to[0];
  const py = (1 - t) * (1 - t) * from[1] + 2 * (1 - t) * t * cy + t * t * to[1];
  return (
    <svg style={{ position: "absolute", inset: 0, overflow: "visible" }} width={1920} height={1080}>
      <path d={d} fill="none" stroke={color} strokeOpacity={0.25} strokeWidth={width} strokeDasharray={dashed ? "2 12" : undefined} strokeLinecap="round" />
      <path d={d} fill="none" stroke={color} strokeWidth={width} strokeDasharray={ev.strokeDasharray} strokeDashoffset={ev.strokeDashoffset} strokeLinecap="round" />
      {dot && p > 0 && (
        <g>
          <circle cx={px} cy={py} r={16} fill={color} opacity={0.18} />
          <circle cx={px} cy={py} r={7} fill={color} />
        </g>
      )}
    </svg>
  );
};

/** Big display type. */
export const H: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({ children, size = 96, color = C.ink, style }) => (
  <div style={{ fontFamily: display, fontWeight: 500, fontSize: size, lineHeight: 1.04, letterSpacing: "-0.025em", color, ...style }}>{children}</div>
);
export const Em: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = C.moss600 }) => (
  <span style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 400, color }}>{children}</span>
);
export const Body: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({ children, size = 30, color = "rgba(15,31,25,0.62)", style }) => (
  <div style={{ fontFamily: sans, fontSize: size, lineHeight: 1.45, color, ...style }}>{children}</div>
);
export const Mono: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({ children, size = 22, color = C.moss200, style }) => (
  <span style={{ fontFamily: mono, fontSize: size, color, ...style }}>{children}</span>
);

/** Icons used across scenes (lucide paths, as in the app). */
const ICONS: Record<string, string> = {
  bolt: "M13 2 3 14h9l-1 8 10-12h-9l1-8z",
  home: "M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z",
  lock: "M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5z",
  key: "M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4zM16.5 7.5h.01",
  check: "M20 6 9 17l-5-5",
  x: "M18 6 6 18M6 6l12 12",
  undo: "M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  chat: "M7.9 20A9 9 0 1 0 4 16.1L2 22z",
  clock: "M12 6v6l4 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20",
  shield: "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",
  receipt: "M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1zM16 8H8M16 12H8M13 16H8",
  phone: "M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM12 18h.01",
  terminal: "M4 17l6-6-6-6M12 19h8",
  globe: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10",
  mail: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 7l-10 7L2 7",
};
export const Icon: React.FC<{ name: keyof typeof ICONS | string; size?: number; color?: string; stroke?: number }> = ({ name, size = 28, color = "currentColor", stroke = 2 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[name]} /></svg>
);

/** A rounded icon tile, as on the app's purpose buttons. */
export const Tile: React.FC<{ icon: string; size?: number; bg?: string; color?: string }> = ({ icon, size = 64, bg = C.moss600, color = "#fff" }) => (
  <div style={{ width: size, height: size, borderRadius: size * 0.28, background: bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
    <Icon name={icon} size={size * 0.48} color={color} />
  </div>
);

export { expo, soft, clamp, ramp, TONE };
