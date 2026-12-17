import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { C, display, mono, sans, serif } from "./theme";
import { Icon, Logo, Mark } from "./scenes/common";

/** A phone showing a real screen from the live app (public/stills, 400x860 CSS px at 2x). */
const Phone: React.FC<{ src: string; w: number; x: number; y: number; rot: number; z?: number }> = ({ src, w, x, y, rot, z = 1 }) => {
  const b = Math.round(w * 0.04);
  const sw = w - 2 * b;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, padding: b, borderRadius: w * 0.15, background: "#0b1410", transform: `rotate(${rot}deg)`, zIndex: z,
      boxShadow: "0 0 0 2px rgba(255,255,255,0.10) inset, 0 60px 120px rgba(0,0,0,0.55), 0 20px 40px rgba(0,0,0,0.3)" }}>
      <div style={{ width: sw, height: sw * 2.15, borderRadius: w * 0.11, overflow: "hidden", position: "relative" }}>
        <Img src={staticFile(src)} style={{ width: sw, height: sw * 2.15, objectFit: "cover", objectPosition: "top" }} />
        <div style={{ position: "absolute", top: 12, left: "50%", width: sw * 0.3, height: sw * 0.075, marginLeft: -sw * 0.15, borderRadius: 99, background: "#0b1410" }} />
      </div>
    </div>
  );
};

const Chip: React.FC<{ x: number; y: number; icon: string; bg: string; title: string; sub: string; rot?: number }> = ({ x, y, icon, bg, title, sub, rot = 0 }) => (
  <div style={{ position: "absolute", left: x, top: y, zIndex: 9, display: "flex", alignItems: "center", gap: 18, padding: "18px 28px 18px 18px", borderRadius: 26, background: "#fff", transform: `rotate(${rot}deg)`,
    boxShadow: "0 30px 70px rgba(0,0,0,0.45), 0 0 0 1px rgba(15,31,25,0.06)" }}>
    <div style={{ width: 64, height: 64, borderRadius: 18, background: bg, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name={icon} size={34} color="#fff" stroke={2.6} /></div>
    <div>
      <div style={{ fontFamily: sans, fontWeight: 800, fontSize: 36, color: C.ink, letterSpacing: "-0.01em" }}>{title}</div>
      <div style={{ fontFamily: sans, fontWeight: 500, fontSize: 22, color: "rgba(15,31,25,0.55)" }}>{sub}</div>
    </div>
  </div>
);

/** YouTube thumbnail, 1920x1080 (exported at 1280x720). `light` swaps to Salda's sand surface. */
export const Thumbnail: React.FC<{ light?: boolean }> = ({ light }) => {
  const ink = light ? C.ink : "#ffffff";
  const accent = light ? C.moss600 : C.gold400;
  return (
    <AbsoluteFill style={{ background: light ? C.sand50 : C.deep, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: light
        ? `radial-gradient(900px 700px at 78% 45%, rgba(134,201,168,0.55), transparent 65%), radial-gradient(700px 500px at 5% 100%, rgba(251,239,213,1), transparent 60%)`
        : `radial-gradient(1000px 800px at 75% 45%, rgba(31,138,99,0.55), transparent 65%), radial-gradient(700px 500px at 0% 100%, rgba(233,162,59,0.16), transparent 60%)` }} />
      {!light && <AbsoluteFill style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)", backgroundSize: "72px 72px" }} />}

      {/* brand */}
      <div style={{ position: "absolute", left: 96, top: 84, display: "flex", alignItems: "center", gap: 22 }}>
        <Mark size={92} />
        <span style={{ fontFamily: display, fontWeight: 600, fontSize: 80, color: ink, letterSpacing: "-0.02em" }}>Salda</span>
      </div>

      {/* headline */}
      <div style={{ position: "absolute", left: 92, top: 270, width: 1060, fontFamily: display, fontWeight: 600, fontSize: 158, lineHeight: 0.95, letterSpacing: "-0.04em", color: ink }}>
        Pay only
        <br />
        <span style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 500, color: accent }}>when it's done.</span>
      </div>
      <div style={{ position: "absolute", left: 98, top: 640, width: 940, fontFamily: sans, fontWeight: 600, fontSize: 44, lineHeight: 1.2, color: light ? "rgba(15,31,25,0.72)" : "rgba(255,255,255,0.82)" }}>
        Send money home.<br />The builder can't take it early.
      </div>

      {/* built on Fiber */}
      <div style={{ position: "absolute", left: 96, bottom: 84, display: "flex", alignItems: "center", gap: 22, padding: "18px 30px", borderRadius: 999, background: light ? C.ink : "rgba(255,255,255,0.08)", boxShadow: light ? "none" : "inset 0 0 0 2px rgba(255,255,255,0.16)" }}>
        <span style={{ width: 16, height: 16, borderRadius: 8, background: C.moss300, boxShadow: `0 0 16px ${C.moss300}` }} />
        <span style={{ fontFamily: mono, fontWeight: 500, fontSize: 30, color: "#fff" }}>LIVE on</span>
        <Logo src="logos/fiber-wordmark.svg" h={46} />
        <span style={{ fontFamily: mono, fontWeight: 500, fontSize: 30, color: C.moss200 }}>testnet</span>
      </div>

      {/* real screens from the live app */}
      <Phone src="stills/approve.png" w={400} x={1440} y={150} rot={7} z={1} />
      <Phone src="stills/refuse.png" w={430} x={1110} y={110} rot={-6} z={2} />
      <Chip x={1020} y={760} icon="x" bg={C.clay600} title="Refused" sub="Taking it early: nothing moved" rot={-3} />
      <Chip x={1470} y={86} icon="check" bg={C.moss500} title="Paid in 43 ms" sub="when Amaka approved" rot={4} />
    </AbsoluteFill>
  );
};
