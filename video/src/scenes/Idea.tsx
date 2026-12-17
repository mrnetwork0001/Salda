import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, display, mono, sans } from "../theme";
import { clamp, expo, pop, ramp, soft } from "../ui/motion";
import { Card, Fill, Icon, In, Kicker, LiveDot, Logo, Mono, useCue } from "./common";

/** One node of the network, as a glowing disc with a label. */
const Node: React.FC<{ x: number; y: number; at: number; label: string; sub: string; color?: string; icon?: string }> = ({ x, y, at, label, sub, color = C.moss300, icon }) => {
  const f = useCurrentFrame();
  const p = Math.min(1, pop(f, at));
  return (
    <div style={{ position: "absolute", left: x - 150, top: y - 46, width: 300, textAlign: "center", opacity: p, transform: `scale(${0.7 + 0.3 * p})` }}>
      <div style={{ margin: "0 auto", width: 92, height: 92, borderRadius: 46, background: "rgba(255,255,255,0.06)", boxShadow: `0 0 0 2px ${color}, 0 0 40px ${color}55`, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {icon ? <Icon name={icon} size={40} color={color} /> : <span style={{ width: 22, height: 22, borderRadius: 11, background: color }} />}
      </div>
      <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 28, color: C.sand50, marginTop: 18 }}>{label}</div>
      <div style={{ fontFamily: mono, fontSize: 18, color: "rgba(251,249,244,0.5)", marginTop: 4 }}>{sub}</div>
    </div>
  );
};

/** A channel between two nodes, with payments pulsing along it. */
const Channel: React.FC<{ x1: number; x2: number; y: number; at: number; pulse?: boolean; color?: string }> = ({ x1, x2, y, at, pulse = true, color = C.moss300 }) => {
  const f = useCurrentFrame();
  const p = ramp(f, at, at + 24, soft);
  const len = x2 - x1 - 120;
  return (
    <div style={{ position: "absolute", left: x1 + 60, top: y - 2, width: len * p, height: 4, borderRadius: 2, background: `linear-gradient(90deg, ${color}33, ${color}, ${color}33)` }}>
      {pulse && p >= 1 && [0, 0.5].map((o) => {
        const t = (((f - at) / 34 + o) % 1);
        return <span key={o} style={{ position: "absolute", left: t * len - 8, top: -6, width: 16, height: 16, borderRadius: 8, background: C.gold400, boxShadow: `0 0 18px ${C.gold400}` }} />;
      })}
    </div>
  );
};

const Stat: React.FC<{ at: number; kicker: string; big: React.ReactNode; sub: string }> = ({ at, kicker, big, sub }) => {
  const f = useCurrentFrame();
  const p = ramp(f, at, at + 20);
  return (
    <div style={{ width: 470, opacity: p, transform: `translateY(${(1 - p) * 40}px)` }}>
      <Card dark style={{ padding: "34px 36px", height: 300 }}>
        <Kicker tone="dark" style={{ fontSize: 18 }}>{kicker}</Kicker>
        <div style={{ fontFamily: display, fontSize: 108, fontWeight: 500, color: C.sand50, letterSpacing: "-0.03em", marginTop: 18, lineHeight: 1 }}>{big}</div>
        <div style={{ fontFamily: sans, fontSize: 23, color: "rgba(251,249,244,0.58)", marginTop: 18, lineHeight: 1.4 }}>{sub}</div>
      </Card>
    </div>
  );
};

export const Why: React.FC = () => {
  const f = useCurrentFrame();
  const cue = useCue("why");
  const hold = cue("hold");
  // logos sit large, then move up to make room
  const up = interpolate(f, [cue("Payments") - 14, cue("Payments") + 8], [0, 1], { ...clamp, easing: soft });
  const statsOut = interpolate(f, [cue("And") - 10, cue("And") + 2], [1, 0], clamp);
  const netOut = interpolate(f, [cue("Payments") - 14, cue("Payments")], [1, 0], clamp);
  // the hold invoice: a payment travels, waits at the lock, then the key releases it
  const lockAt = cue("lock");
  const keyAt = cue("key");
  const relAt = cue("releases");
  const xA = 330, xLock = 1080, xB = 1590, yR = 640;
  const go1 = ramp(f, hold + 6, lockAt + 4, soft);
  const go2 = ramp(f, relAt, relAt + 18, expo);
  const dotX = xA + 60 + (xLock - xA - 100) * go1 + (xB - 60 - (xLock - 40)) * go2;
  const keyP = ramp(f, keyAt - 8, keyAt + 14, expo);
  const open = ramp(f, relAt - 2, relAt + 8);
  const paid = Math.min(1, pop(f, relAt + 16));
  return (
    <Fill tone="dark" glow={[50, 22]}>
      {/* Fiber Network, on Nervos CKB */}
      <div style={{ position: "absolute", left: 0, right: 0, top: interpolate(up, [0, 1], [250, 78]), display: "flex", flexDirection: "column", alignItems: "center", transform: `scale(${interpolate(up, [0, 1], [1, 0.56])})`, transformOrigin: "50% 0" }}>
        <In at={cue("Fiber") - 6}>
          <Logo src="logos/fiber-wordmark.svg" h={110} />
        </In>
        <In at={cue("Nervos") - 4} style={{ marginTop: 34, display: "flex", alignItems: "center", gap: 20 }}>
          <span style={{ fontFamily: sans, fontSize: 30, color: "rgba(251,249,244,0.6)" }}>the payment channel network of</span>
          <Logo src="logos/nervos.svg" h={44} style={{ filter: "invert(1)" }} />
          <span style={{ fontFamily: sans, fontWeight: 600, fontSize: 34, color: C.sand50 }}>Nervos CKB</span>
        </In>
      </div>
      {/* channels between nodes, first beat */}
      <div style={{ opacity: netOut }}>
        <Channel x1={460} x2={960} y={760} at={cue("payment") - 4} />
        <Channel x1={960} x2={1460} y={760} at={cue("channel") - 2} />
        <Node x={460} y={760} at={cue("payment") - 8} label="Milan" sub="sender" />
        <Node x={960} y={760} at={cue("channel") - 8} label="Salda hub" sub="routing" />
        <Node x={1460} y={760} at={cue("network", 1) - 8} label="Lagos" sub="recipient" />
      </div>
      {/* second beat: speed, cost, small amounts */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 330, display: "flex", justifyContent: "center", gap: 40, opacity: statsOut }}>
        <Stat at={cue("milliseconds,") - 4} kicker="Arrives in" big={<>71<span style={{ fontSize: 56 }}> ms</span></>} sub="€4 to Lagos on Salda's live testnet nodes" />
        <Stat at={cue("fraction") - 4} kicker="Network fee" big={<>&lt;€0.01</>} sub="a fraction of a cent, so the fee does not eat the payment" />
        <Stat at={cue("four") - 4} kicker="Small amounts work" big="€4" sub="a bill, a top-up, a little every day" />
      </div>
      {/* third beat: the hold invoice */}
      {f >= hold - 12 && (
        <AbsoluteFill style={{ opacity: ramp(f, hold - 12, hold + 6) }}>
          <In at={hold - 6} style={{ position: "absolute", left: 0, right: 0, top: 330, textAlign: "center" }}>
            <Kicker tone="dark">Hold invoices</Kicker>
            <div style={{ fontFamily: display, fontSize: 64, fontWeight: 500, color: C.sand50, marginTop: 14, letterSpacing: "-0.02em" }}>Locked on the way. Released by a key.</div>
          </In>
          <div style={{ position: "absolute", left: xA + 60, top: yR - 2, width: xB - xA - 120, height: 4, borderRadius: 2, background: "rgba(134,201,168,0.35)" }} />
          <Node x={xA} y={yR} at={hold - 4} label="You" sub="Milan" icon="phone" />
          <Node x={xB} y={yR} at={hold + 2} label="Chinedu" sub="builder, Lagos" icon="home" color={paid > 0.5 ? C.moss300 : "rgba(134,201,168,0.6)"} />
          {/* the money */}
          <div style={{ position: "absolute", left: dotX - 46, top: yR - 26, width: 92, height: 52, borderRadius: 26, background: C.gold400, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: sans, fontWeight: 700, fontSize: 24, color: C.moss900, boxShadow: `0 0 30px ${C.gold400}88`, opacity: ramp(f, hold + 4, hold + 12) }}>€150</div>
          {/* the lock */}
          <div style={{ position: "absolute", left: xLock - 44, top: yR - 140, width: 88, textAlign: "center", opacity: ramp(f, lockAt - 4, lockAt + 8), transform: `translateY(${(1 - ramp(f, lockAt - 4, lockAt + 10)) * -20}px)` }}>
            <div style={{ width: 88, height: 88, borderRadius: 24, background: open > 0.5 ? C.moss500 : C.moss800, boxShadow: `0 0 0 2px ${open > 0.5 ? C.moss300 : C.gold400}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke={open > 0.5 ? "#fff" : C.gold400} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d={`M7 11V7a5 5 0 0 1 ${open > 0.5 ? "9.9-1" : "10 0v4"}`} />
                <rect x="5" y="11" width="14" height="10" rx="2" />
              </svg>
            </div>
            <div style={{ fontFamily: mono, fontSize: 17, color: "rgba(251,249,244,0.55)", marginTop: 10, whiteSpace: "nowrap", marginLeft: -60, width: 208 }}>{open > 0.5 ? "settle_invoice ✓" : "hash lock"}</div>
          </div>
          {/* the key, from your phone */}
          <div style={{ position: "absolute", left: interpolate(keyP, [0, 1], [xA - 20, xLock - 26]), top: interpolate(keyP, [0, 1], [yR - 200, yR - 230]), opacity: keyP * (1 - open), transform: `rotate(${(1 - keyP) * -40}deg)` }}>
            <Icon name="key" size={52} color={C.gold400} />
          </div>
          <div style={{ position: "absolute", left: xB + 50, top: yR - 90, opacity: paid, transform: `scale(${paid})` }}>
            <div style={{ width: 54, height: 54, borderRadius: 27, background: C.moss500, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="check" size={32} color="#fff" stroke={3} /></div>
          </div>
        </AbsoluteFill>
      )}
      <div style={{ position: "absolute", right: 64, top: 52, display: "flex", alignItems: "center", gap: 12, opacity: ramp(f, cue("Payments"), cue("Payments") + 14) }}>
        <LiveDot color={C.moss300} />
        <Mono size={20} color={C.moss200}>fnn on CKB testnet</Mono>
      </div>
    </Fill>
  );
};
