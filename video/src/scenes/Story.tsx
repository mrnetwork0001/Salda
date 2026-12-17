import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, display, mono, sans } from "../theme";
import { Count } from "../ui/Count";
import { Words } from "../ui/Words";
import { clamp, expo, pop, ramp, soft } from "../ui/motion";
import { Body, Card, Em, Fill, H, Icon, In, Kicker, Lockup, Mark, Route, Tile, useCue } from "./common";

/** A city on the route: a pulsing pin, the name, who lives there. */
const City: React.FC<{ x: number; y: number; at: number; name: string; who: string; flag: string; align?: "left" | "right" }> = ({ x, y, at, name, who, flag, align = "left" }) => {
  const f = useCurrentFrame();
  const p = pop(f, at);
  const r = ((f - at) % 60) / 60;
  return (
    <div style={{ position: "absolute", left: x, top: y, opacity: Math.min(1, p) }}>
      <div style={{ position: "absolute", left: -11, top: -11, width: 22, height: 22, borderRadius: 11, background: C.gold400, transform: `scale(${p})`, boxShadow: "0 0 30px rgba(233,162,59,0.6)" }} />
      {f > at && <div style={{ position: "absolute", left: -11 - 26 * r, top: -11 - 26 * r, width: 22 + 52 * r, height: 22 + 52 * r, borderRadius: 99, border: `2px solid ${C.gold400}`, opacity: 1 - r }} />}
      <div style={{ position: "absolute", bottom: 40, left: 0, whiteSpace: "nowrap", textAlign: "center", transform: `translateX(-50%) translateY(${(1 - Math.min(1, p)) * 20}px)` }}>
        <div style={{ fontFamily: sans, fontSize: 22, fontWeight: 600, letterSpacing: "0.2em", textTransform: "uppercase", color: C.moss300 }}>{flag} {who}</div>
        <div style={{ fontFamily: display, fontSize: 104, fontWeight: 500, color: C.sand50, letterSpacing: "-0.03em", lineHeight: 1 }}>{name}</div>
      </div>
    </div>
  );
};

/** A bill waiting at home. */
const Bill: React.FC<{ at: number; icon: string; title: string; sub: string; amount: string; note: string; tone: "moss" | "gold" }> = ({ at, icon, title, sub, amount, note, tone }) => {
  const f = useCurrentFrame();
  const p = ramp(f, at, at + 22);
  return (
    <div style={{ opacity: p, transform: `translateY(${(1 - p) * 60}px) rotate(${(1 - p) * 2}deg)`, width: 560 }}>
      <Card style={{ display: "flex", gap: 24, alignItems: "center", padding: "26px 30px" }}>
        <Tile icon={icon} size={76} bg={tone === "moss" ? C.moss600 : C.gold400} />
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: sans, fontSize: 34, fontWeight: 600, color: C.ink }}>{title}</div>
          <div style={{ fontFamily: sans, fontSize: 22, color: "rgba(15,31,25,0.55)", marginTop: 4 }}>{sub}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontFamily: display, fontSize: 44, fontWeight: 600, color: C.ink }}>{amount}</div>
          <div style={{ fontFamily: sans, fontSize: 19, color: "rgba(15,31,25,0.5)" }}>{note}</div>
        </div>
      </Card>
    </div>
  );
};

export const Open: React.FC = () => {
  const f = useCurrentFrame();
  const cue = useCue("open");
  const lift = interpolate(f, [cue("This") - 6, cue("This") + 24], [0, -110], { ...clamp, easing: soft });
  return (
    <Fill tone="dark" glow={[50, 30]}>
      <AbsoluteFill style={{ transform: `translateY(${lift}px)` }}>
        <Route from={[330, 470]} to={[1590, 470]} bend={0.22} at={cue("Your") + 8} dur={cue("Lagos.") - cue("Your") + 4} color={C.gold400} width={3.5} pulse={cue("Lagos.") + 10} />
        <City x={330} y={470} at={cue("Milan.") - 2} name="Milan" who="You" flag="🇮🇹" />
        <City x={1590} y={470} at={cue("Lagos.") - 2} name="Lagos" who="Mum" flag="🇳🇬" align="right" />
        <div style={{ position: "absolute", left: 0, right: 0, top: 560, textAlign: "center", opacity: ramp(f, cue("Lagos.") + 6, cue("Lagos.") + 26) * interpolate(f, [cue("This") - 6, cue("This") + 6], [1, 0], clamp) }}>
          <span style={{ fontFamily: mono, fontSize: 22, color: "rgba(251,249,244,0.45)", letterSpacing: "0.08em" }}>about 4,400 km apart</span>
        </div>
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 0, right: 0, top: 560, display: "flex", justifyContent: "center", gap: 40 }}>
        <Bill at={cue("electricity")} icon="bolt" title="Electricity" sub="Prepaid meter, Lagos" amount="€4" note="≈ ₦5,853" tone="moss" />
        <Bill at={cue("roof.") - 6} icon="home" title="A new roof" sub="Family house in Lekki" amount="€280" note="in 3 stages" tone="gold" />
      </div>
      <In at={cue("This") - 4} style={{ position: "absolute", left: 0, right: 0, top: 120, textAlign: "center" }}>
        <Kicker tone="dark">This month</Kicker>
      </In>
    </Fill>
  );
};

/** A stat with a count-up and a bar showing what the fee takes out of €200. */
const FeeBar: React.FC<{ at: number; pct: number; label: string; source: string; color: string }> = ({ at, pct, label, source, color }) => {
  const f = useCurrentFrame();
  const p = ramp(f, at + 6, at + 46);
  const lost = (200 * pct) / 100;
  return (
    <In at={at}>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 34 }}>
        <div style={{ fontFamily: display, fontSize: 190, fontWeight: 500, color, lineHeight: 0.9, letterSpacing: "-0.04em", width: 560 }}>
          <Count to={pct} at={at} dur={40} decimals={2} suffix="%" />
        </div>
        <div style={{ paddingBottom: 20 }}>
          <div style={{ fontFamily: sans, fontSize: 32, fontWeight: 600, color: C.ink }}>{label}</div>
          <div style={{ fontFamily: sans, fontSize: 21, color: "rgba(15,31,25,0.5)", marginTop: 6 }}>{source}</div>
        </div>
      </div>
      <div style={{ marginTop: 26, width: 1500, height: 54, borderRadius: 16, background: C.sand100, position: "relative", overflow: "hidden", boxShadow: `inset 0 0 0 1px ${C.sand200}` }}>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${100 - pct * p}%`, background: `linear-gradient(90deg, ${C.moss200}, ${C.moss300})` }} />
        <div style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: `${pct * p}%`, background: color }} />
        <div style={{ position: "absolute", left: 22, top: 0, bottom: 0, display: "flex", alignItems: "center", fontFamily: sans, fontWeight: 600, fontSize: 22, color: C.moss900 }}>Of €200 sent home</div>
        <div style={{ position: "absolute", right: `${pct * p + 1}%`, top: 0, bottom: 0, display: "flex", alignItems: "center", fontFamily: sans, fontWeight: 700, fontSize: 22, color: C.ink, opacity: p }}>
          about €{(lost * p).toFixed(0)} goes in fees
        </div>
      </div>
    </In>
  );
};

/** Pains at home: money spent unseen, builders paid on trust, circles on WhatsApp. */
const Pain: React.FC<{ at: number; icon: string; title: string; children?: React.ReactNode; accent?: string }> = ({ at, icon, title, children, accent = C.clay600 }) => {
  const f = useCurrentFrame();
  const p = ramp(f, at, at + 20);
  return (
    <div style={{ width: 520, opacity: p, transform: `translateY(${(1 - p) * 50}px)` }}>
      <Card style={{ height: 470, padding: "34px 34px", display: "flex", flexDirection: "column" }}>
        <Tile icon={icon} size={64} bg={C.clay100} color={accent} />
        <div style={{ fontFamily: display, fontSize: 44, fontWeight: 500, color: C.ink, marginTop: 24, lineHeight: 1.1, letterSpacing: "-0.02em" }}>{title}</div>
        <div style={{ flex: 1, marginTop: 22, position: "relative" }}>{children}</div>
      </Card>
    </div>
  );
};

const Bubble: React.FC<{ at: number; text: string; me?: boolean; who?: string }> = ({ at, text, me, who }) => {
  const f = useCurrentFrame();
  const p = pop(f, at);
  return (
    <div style={{ display: "flex", justifyContent: me ? "flex-end" : "flex-start", marginBottom: 10, opacity: Math.min(1, p), transform: `scale(${0.8 + 0.2 * Math.min(1, p)})`, transformOrigin: me ? "100% 50%" : "0 50%" }}>
      <div style={{ maxWidth: 380, padding: "10px 16px", borderRadius: 18, background: me ? "#D9FDD3" : C.sand100, fontFamily: sans, fontSize: 21, color: C.ink, boxShadow: "0 1px 0 rgba(0,0,0,0.06)" }}>
        {who && <div style={{ fontSize: 16, fontWeight: 600, color: C.moss600, marginBottom: 2 }}>{who}</div>}
        {text}
      </div>
    </div>
  );
};

export const Problem: React.FC = () => {
  const f = useCurrentFrame();
  const cue = useCue("problem");
  const partB = cue("And", 2); // "six and a half", "and close", then "And money"
  const stamp = pop(f, cue("trust,"));
  return (
    <Fill tone="light" glow={[85, 12]}>
      {/* Part A: the fees */}
      <div style={{ position: "absolute", left: 210, top: 130, opacity: interpolate(f, [partB - 14, partB - 2], [1, 0], clamp) }}>
        <In at={0}><Kicker>What it costs to send money home</Kicker></In>
        <div style={{ marginTop: 40 }}>
          <FeeBar at={cue("six") - 4} pct={6.49} label="Global average" source="World Bank, Remittance Prices Worldwide, Q1 2025" color={C.gold400} />
        </div>
        <div style={{ marginTop: 56 }}>
          <FeeBar at={cue("nine") - 4} pct={8.78} label="To Sub-Saharan Africa" source="World Bank, same survey" color={C.clay600} />
        </div>
      </div>
      {/* Part B: the trust problem */}
      {f >= partB - 4 && (
        <>
          <In at={partB - 2} style={{ position: "absolute", left: 0, right: 0, top: 120, textAlign: "center" }}>
            <Kicker>And when you pay for work at home</Kicker>
          </In>
          <div style={{ position: "absolute", left: 0, right: 0, top: 210, display: "flex", justifyContent: "center", gap: 36 }}>
            <Pain at={cue("spent") - 6} icon="home" title="Spent before you see the work">
              <Body size={24}>You send it for the roof. You find out later what happened to it.</Body>
            </Pain>
            <Pain at={cue("Builders") - 6} icon="users" title="Builders paid on trust">
              <Body size={24}>Pay up front, then hope the job gets finished.</Body>
              <div style={{
                position: "absolute", right: 0, bottom: 10, padding: "10px 24px", border: `5px solid ${C.clay600}`, borderRadius: 14, color: C.clay600,
                fontFamily: sans, fontWeight: 800, fontSize: 34, letterSpacing: "0.16em", transform: `rotate(-9deg) scale(${1.6 - 0.6 * Math.min(1, stamp)})`, opacity: Math.min(1, stamp),
              }}>ON TRUST</div>
            </Pain>
            <Pain at={cue("savings") - 6} icon="chat" title="Savings circles on WhatsApp" accent={C.moss600}>
              <Bubble at={cue("savings") + 10} who="Tunde" text="Who hasn't paid in yet?" />
              <Bubble at={cue("run") + 2} me text="I'll send mine Friday" />
              <Bubble at={cue("WhatsApp.") + 8} who="Damilola" text="Still waiting on two of us…" />
            </Pain>
          </div>
        </>
      )}
    </Fill>
  );
};

export const Turn: React.FC = () => {
  const f = useCurrentFrame();
  const cue = useCue("turn");
  const markP = ramp(f, 0, 34, soft);
  const scale = interpolate(f, [0, 40], [1.25, 1], { ...clamp, easing: expo });
  const up = interpolate(f, [cue("Send") - 12, cue("Send") + 10], [0, -150], { ...clamp, easing: soft });
  return (
    <Fill tone="brand" glow={[50, 45]}>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ transform: `translateY(${up}px) scale(${scale})` }}>
          <Lockup size={150} p={markP} />
        </div>
        <div style={{ position: "absolute", top: 600, width: 1500, textAlign: "center", fontFamily: display, fontWeight: 500, fontSize: 84, lineHeight: 1.1, letterSpacing: "-0.025em", color: "#fff" }}>
          <Words text="Send money home." at={cue("Send")} every={6} />
          <br />
          <Words text="Release it when the job is done." at={cue("release")} every={5} accent={{ release: C.gold400, done: C.gold400 }} style={{ color: C.moss100 }} />
        </div>
      </AbsoluteFill>
    </Fill>
  );
};

// kept for Poster
export { Mark };
