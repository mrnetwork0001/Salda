import React from "react";
import { Freeze, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import footage from "../footage.json";
import { C } from "../theme";
import { clamp, soft } from "./motion";

interface Clip { file: string; width: number; height: number; durationFrames: number }
const LIB = footage as unknown as Record<string, Clip>;

/**
 * A phone playing a clip recorded at phone size (400x860 CSS px). `startFrom`/`hold` as in Browser;
 * `zoom` keyframes push in on a point of the screen (CSS px of the 400-wide page).
 */
export const PhoneClip: React.FC<{
  name: string; width: number; left: number; top: number; startFrom?: number; hold?: number; stopAt?: number;
  enter?: number; exit?: number; zoom?: { f: number; z: number; x?: number; y?: number }[]; style?: React.CSSProperties;
}> = ({ name, width, left, top, startFrom = 0, hold = 0, stopAt, enter = 0, exit, zoom = [], style }) => {
  const f = useCurrentFrame();
  const c = LIB[name];
  const bezel = Math.round(width * 0.035);
  const sw = width - bezel * 2;
  const sh = c ? Math.round((sw * c.height) / c.width) : Math.round(sw * 2.15);
  const k = sw / 400;
  let z = 1, cx = 200, cy = 430;
  if (zoom.length) {
    const pts = zoom.map((p) => ({ f: p.f, z: p.z, x: p.x ?? 200, y: p.y ?? 430 }));
    const i = pts.findIndex((p) => f <= p.f);
    if (i === -1) ({ z, x: cx, y: cy } = pts[pts.length - 1]);
    else if (i === 0) ({ z, x: cx, y: cy } = pts[0]);
    else {
      const a = pts[i - 1], b = pts[i];
      const t = interpolate(f, [a.f, b.f], [0, 1], { ...clamp, easing: soft });
      z = a.z + (b.z - a.z) * t; cx = a.x + (b.x - a.x) * t; cy = a.y + (b.y - a.y) * t;
    }
  }
  const tx = Math.min(0, Math.max(sw - 400 * k * z, sw / 2 - cx * k * z));
  const ty = Math.min(0, Math.max(sh - 860 * k * z, sh / 2 - cy * k * z));
  const inP = interpolate(f, [enter, enter + 22], [0, 1], { ...clamp, easing: soft });
  const outP = exit != null ? interpolate(f, [exit, exit + 14], [0, 1], { ...clamp, easing: soft }) : 0;
  const last = Math.min(c ? c.durationFrames - 2 : 0, stopAt ?? Infinity);
  const pos = Math.max(0, f - hold) + startFrom;
  const video = c ? <OffthreadVideo src={staticFile(c.file)} startFrom={startFrom} muted style={{ width: 400, height: 860 }} /> : null;
  const player = f < hold ? <Freeze frame={0}>{video}</Freeze> : pos >= last ? <Freeze frame={last - startFrom}>{video}</Freeze> : <Sequence from={hold} layout="none">{video}</Sequence>;
  return (
    <div style={{
      position: "absolute", left, top, width, height: sh + bezel * 2, borderRadius: width * 0.14, background: "#0b1410", padding: bezel,
      boxShadow: "0 0 0 1.5px rgba(255,255,255,0.08) inset, 0 50px 100px rgba(0,0,0,0.42), 0 10px 30px rgba(0,0,0,0.2)",
      opacity: inP * (1 - outP), transform: `translateY(${(1 - inP) * 60 - outP * 30}px) rotate(${(1 - inP) * -3}deg)`, ...style,
    }}>
      <div style={{ position: "relative", width: sw, height: sh, borderRadius: width * 0.11, overflow: "hidden", background: C.sand50 }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: 400, height: 860, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${k * z})` }}>{player}</div>
        <div style={{ position: "absolute", top: 10, left: "50%", width: sw * 0.3, height: sw * 0.075, marginLeft: -sw * 0.15, borderRadius: 99, background: "#0b1410" }} />
      </div>
    </div>
  );
};
