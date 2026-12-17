import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, display, mono, sans } from "../theme";
import { Count } from "../ui/Count";
import { Words } from "../ui/Words";
import { clamp, expo, pop, ramp, soft } from "../ui/motion";
import { Card, Fill, Icon, In, Kicker, LiveDot, Lockup, Logo, useCue } from "./common";

/** A person as a small dot that lights up. */
const Person: React.FC<{ at: number; color?: string }> = ({ at, color = C.moss300 }) => {
  const f = useCurrentFrame();
  const p = Math.min(1, pop(f, at));
  return (
    <svg width="46" height="56" viewBox="0 0 46 56" style={{ opacity: 0.18 + 0.82 * p, transform: `scale(${0.8 + 0.2 * p})` }}>
      <circle cx="23" cy="14" r="11" fill={p > 0.3 ? color : "rgba(255,255,255,0.3)"} />
      <path d="M3 54c0-12 9-20 20-20s20 8 20 20z" fill={p > 0.3 ? color : "rgba(255,255,255,0.3)"} />
    </svg>
  );
};

export const Traction: React.FC = () => {
  const f = useCurrentFrame();
  const cue = useCue("traction");
  const n = cue("eighteen");
  return (
    <Fill tone="dark" glow={[30, 40]}>
      <In at={0} style={{ position: "absolute", left: 0, right: 0, top: 100, textAlign: "center" }}>
        <Kicker tone="dark">Already in people's hands</Kicker>
      </In>
      <div style={{ position: "absolute", left: 160, top: 220, width: 760 }}>
        <div style={{ fontFamily: display, fontSize: 230, fontWeight: 500, color: C.sand50, lineHeight: 0.9, letterSpacing: "-0.04em", opacity: ramp(f, n - 14, n - 2) }}>
          <Count to={18} at={n - 8} dur={34} />
          <span style={{ color: C.gold400 }}>+</span>
        </div>
        <div style={{ fontFamily: sans, fontSize: 34, color: "rgba(251,249,244,0.75)", marginTop: 20, lineHeight: 1.35 }}>people shown Salda running on Fiber testnet. We collected their feedback and suggestions.</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 34, width: 520 }}>
          {Array.from({ length: 18 }, (_, i) => <Person key={i} at={n - 8 + i * 2} />)}
        </div>
      </div>
      <div style={{ position: "absolute", left: 1040, top: 240, width: 720, opacity: ramp(f, cue("users") - 6, cue("users") + 14), transform: `translateY(${(1 - ramp(f, cue("users") - 6, cue("users") + 14)) * 40}px)` }}>
        <Card dark style={{ padding: "44px 46px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <LiveDot color={C.gold400} />
            <span style={{ fontFamily: sans, fontSize: 22, fontWeight: 600, letterSpacing: "0.18em", textTransform: "uppercase", color: C.gold400 }}>Waiting for Salda on mainnet</span>
          </div>
          <div style={{ fontFamily: display, fontSize: 84, fontWeight: 500, color: C.sand50, marginTop: 20, letterSpacing: "-0.03em", lineHeight: 1 }}>Users in Europe</div>
          <div style={{ fontFamily: sans, fontSize: 32, color: "rgba(251,249,244,0.72)", marginTop: 20, lineHeight: 1.4 }}>ready to start sending home the day Salda goes live on Fiber mainnet.</div>
          <div style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 36, opacity: ramp(f, cue("mainnet.") - 14, cue("mainnet.") + 2) }}>
            <Logo src="logos/fiber-wordmark.svg" h={40} />
            <span style={{ fontFamily: mono, fontSize: 22, color: C.moss200 }}>Salda: testnet → mainnet</span>
          </div>
        </Card>
      </div>
    </Fill>
  );
};

const Fee: React.FC<{ at: number; big: string; title: string; sub: string; tone?: "moss" | "gold"; size?: number }> = ({ at, big, title, sub, tone = "moss", size = 104 }) => {
  const f = useCurrentFrame();
  const p = ramp(f, at, at + 20);
  return (
    <div style={{ width: 500, opacity: p, transform: `translateY(${(1 - p) * 50}px)` }}>
      <Card style={{ height: 380, padding: "40px 40px" }}>
        <div style={{ fontFamily: display, fontSize: size, fontWeight: 500, whiteSpace: "nowrap", color: tone === "gold" ? C.gold700 : C.moss600, letterSpacing: "-0.035em", lineHeight: 1 }}>{big}</div>
        <div style={{ fontFamily: sans, fontSize: 32, fontWeight: 600, color: C.ink, marginTop: 26 }}>{title}</div>
        <div style={{ fontFamily: sans, fontSize: 23, color: "rgba(15,31,25,0.56)", marginTop: 10, lineHeight: 1.4 }}>{sub}</div>
      </Card>
    </div>
  );
};

export const Money: React.FC = () => {
  const cue = useCue("money");
  return (
    <Fill tone="light" glow={[50, 10]}>
      <In at={0} style={{ position: "absolute", left: 0, right: 0, top: 120, textAlign: "center" }}>
        <Kicker>How Salda earns</Kicker>
        <div style={{ fontFamily: display, fontSize: 64, fontWeight: 500, color: C.ink, marginTop: 10, letterSpacing: "-0.02em" }}>Small, clear fees. Nothing when money comes back.</div>
      </In>
      <div style={{ position: "absolute", left: 0, right: 0, top: 380, display: "flex", justifyContent: "center", gap: 40 }}>
        <Fee at={cue("small") - 4} big="0.25–0.4%" size={80} title="On each payment" sub="A service fee on settled payments, well under a typical transfer." />
        <Fee at={cue("half") - 4} big="0.5%" title="On a released protection" sub="When a protected payment is approved and paid out." tone="gold" />
        <Fee at={cue("Refunds") - 4} big="€0" title="On refunds" sub="Cancelled, or not approved in time: it all comes back." />
      </div>
    </Fill>
  );
};

export const Close: React.FC = () => {
  const f = useCurrentFrame();
  const cue = useCue("close");
  const markP = ramp(f, 0, 30, soft);
  const up = interpolate(f, [cue("Send") - 12, cue("Send") + 10], [0, -130], { ...clamp, easing: soft });
  const tail = cue("done.") + 22;
  return (
    <Fill tone="dark" glow={[50, 40]}>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ transform: `translateY(${up}px)` }}><Lockup size={130} p={markP} /></div>
        <div style={{ position: "absolute", top: 560, width: 1500, textAlign: "center", fontFamily: display, fontWeight: 500, fontSize: 70, lineHeight: 1.12, letterSpacing: "-0.025em", color: C.sand50 }}>
          <Words text="Send money home." at={cue("Send")} every={5} />
          <br />
          <Words text="Release it when the job is done." at={cue("Release")} every={4} accent={{ release: C.gold400, done: C.gold400 }} style={{ color: C.moss200 }} />
        </div>
        <div style={{ position: "absolute", top: 790, display: "flex", flexDirection: "column", alignItems: "center", gap: 26, opacity: ramp(f, tail - 10, tail + 10) }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 26px", borderRadius: 999, background: "rgba(255,255,255,0.07)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.14)" }}>
            <LiveDot color={C.moss300} />
            <span style={{ fontFamily: mono, fontSize: 30, color: C.sand50 }}>salda.mrnetwork.tech</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
            <span style={{ fontFamily: sans, fontSize: 22, color: "rgba(251,249,244,0.5)" }}>Built on</span>
            <Logo src="logos/fiber-wordmark.svg" h={38} />
            <span style={{ width: 1, height: 30, background: "rgba(255,255,255,0.2)" }} />
            <Logo src="logos/nervos.svg" h={30} style={{ filter: "invert(1)" }} />
            <span style={{ fontFamily: sans, fontWeight: 600, fontSize: 24, color: C.sand50 }}>Nervos CKB</span>
          </div>
        </div>
      </AbsoluteFill>
    </Fill>
  );
};

export const PosterArt: React.FC = () => (
  <Fill tone="dark" glow={[50, 40]}>
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ transform: "translateY(-120px)" }}><Lockup size={140} /></div>
      <div style={{ position: "absolute", top: 580, textAlign: "center", fontFamily: display, fontSize: 78, fontWeight: 500, color: C.sand50, letterSpacing: "-0.025em", lineHeight: 1.1 }}>
        Send money home.<br /><span style={{ color: C.moss200 }}>Release it when the job is done.</span>
      </div>
      <div style={{ position: "absolute", top: 860, display: "flex", alignItems: "center", gap: 20 }}>
        <span style={{ fontFamily: sans, fontSize: 24, color: "rgba(251,249,244,0.55)" }}>Built on</span>
        <Logo src="logos/fiber-wordmark.svg" h={40} />
        <Logo src="logos/nervos.svg" h={32} style={{ filter: "invert(1)" }} />
        <span style={{ fontFamily: sans, fontWeight: 600, fontSize: 26, color: C.sand50 }}>Nervos CKB</span>
      </div>
    </AbsoluteFill>
  </Fill>
);

export { Icon, expo };
