import React from "react";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import { C, display, mono, sans } from "../theme";
import { Browser, PhoneClip, align, markOf, type Rect } from "../ui/Footage";
import { clamp, expo, pop, ramp, soft } from "../ui/motion";
import { Body, Card, Fill, Icon, In, Kicker, LiveDot, Logo, Mono, Pill, Tile, useCue } from "./common";

const URL = "salda.mrnetwork.tech";
/** The standard placement of a recorded desktop page. */
const BW = 1440, BL = 240, BT = 86;

/** A floating note over the footage, the way the app shows a confirmation. */
const Float: React.FC<{ at: number; out?: number; x: number; y: number; children: React.ReactNode; w?: number; dark?: boolean }> = ({ at, out, x, y, children, w, dark }) => {
  const f = useCurrentFrame();
  const p = Math.min(1, pop(f, at));
  const o = out != null ? interpolate(f, [out, out + 10], [1, 0], clamp) : 1;
  return (
    <div style={{
      position: "absolute", left: x, top: y, width: w, opacity: p * o, transform: `translateY(${(1 - p) * 26}px) scale(${0.92 + 0.08 * p})`,
      background: dark ? C.moss900 : "#ffffff", color: dark ? C.sand50 : C.ink, borderRadius: 24, padding: "20px 26px",
      boxShadow: dark ? "0 0 0 1px rgba(255,255,255,0.1), 0 30px 70px rgba(0,0,0,0.4)" : "0 0 0 1px rgba(15,31,25,0.08), 0 30px 70px rgba(10,66,51,0.22)",
      fontFamily: sans, zIndex: 5,
    }}>{children}</div>
  );
};

/** Title block at the top-left of a demo scene. */
const Head: React.FC<{ kicker: string; title: string; at?: number; tone?: "light" | "dark" }> = ({ kicker, title, at = 0, tone = "light" }) => (
  <In at={at} style={{ position: "absolute", left: 90, top: 46 }}>
    <Kicker tone={tone}>{kicker}</Kicker>
    <div style={{ fontFamily: display, fontSize: 46, fontWeight: 500, letterSpacing: "-0.02em", color: tone === "light" ? C.ink : C.sand50, marginTop: 6 }}>{title}</div>
  </In>
);

export const Send: React.FC = () => {
  const cue = useCue("send");
  const card: Rect = { x: 333, y: 570, w: 790, h: 200 };
  const s = Math.max(0, markOf("send", "send_click") - (cue("arrives") - 4));
  const recAt = cue("receipt") - 6;
  return (
    <Fill tone="light">
      <Browser name="send" url={`${URL}/app?tab=send`} width={BW} left={BL} top={BT} light startFrom={s} stopAt={318}
        cams={[{ f: 0, rect: { x: 330, y: 300, w: 800, h: 400 }, z: 1.2 }, { f: cue("arrives") - 12, rect: { x: 330, y: 380, w: 800, h: 400 }, z: 1.2 }, { f: cue("arrives") + 14, rect: card, z: 1.55 }]}
        exit={recAt - 8} />
      <Float at={cue("milliseconds,") - 2} out={recAt} x={1130} y={150}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Tile icon="bolt" size={56} />
          <div>
            <div style={{ fontSize: 30, fontWeight: 700 }}>Arrived in 71 ms</div>
            <div style={{ fontSize: 20, color: "rgba(15,31,25,0.55)", display: "flex", alignItems: "center", gap: 8 }}><LiveDot /> live Fiber payment, CKB testnet</div>
          </div>
        </div>
      </Float>
      <Sequence from={recAt + 2} layout="none">
        <Browser name="receipt" url={`${URL}/r/…`} width={BW} left={BL} top={BT} light startFrom={70} enter={0}
          cams={[{ f: 0, z: 1.2, rect: { x: 544, y: 330, w: 512, h: 400 } }, { f: 46, z: 1.55, rect: { x: 560, y: 700, w: 480, h: 190 } }]} />
        <Float at={52} x={1180} y={170} w={520}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <Tile icon="receipt" size={52} />
            <div style={{ fontSize: 24, fontWeight: 600, lineHeight: 1.3 }}>Anyone can check it: SHA-256 of the proof matches the payment hash.</div>
          </div>
        </Float>
      </Sequence>
    </Fill>
  );
};

export const Protect: React.FC = () => {
  const cue = useCue("protect");
  const s = Math.max(0, markOf("protect", "protect_set") - (cue("aside") + 14));
  const keyR: Rect = { x: 398, y: 393, w: 704, h: 50 };
  return (
    <Fill tone="light" glow={[20, 15]}>
      <Browser name="protect" url={`${URL}/app?tab=protected`} width={BW} left={BL} top={BT} light startFrom={s}
        cams={[{ f: 0, z: 1.08, rect: { x: 330, y: 250, w: 800, h: 500 } }, { f: cue("aside"), z: 1.25, rect: { x: 330, y: 300, w: 800, h: 400 } }, { f: cue("key") - 6, z: 1.7, rect: keyR, dy: 40 }]} />
      <Float at={cue("phone,") - 10} x={1160} y={560} w={560}>
        <div style={{ display: "flex", gap: 16 }}>
          <Tile icon="key" size={56} bg={C.gold400} />
          <div>
            <div style={{ fontSize: 28, fontWeight: 700 }}>The release key stays on your phone</div>
            <div style={{ fontSize: 21, color: "rgba(15,31,25,0.6)", marginTop: 6, lineHeight: 1.4 }}>Salda only keeps its fingerprint (the payment hash), so it cannot pay the builder on its own.</div>
          </div>
        </div>
      </Float>
      <Float at={cue("hundred") - 4} out={cue("key") - 10} x={1220} y={150}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Tile icon="lock" size={52} bg={C.gold400} />
          <div><div style={{ fontSize: 28, fontWeight: 700 }}>€150 set aside</div><div style={{ fontSize: 20, color: "rgba(15,31,25,0.55)" }}>Materials delivered · stage 1 of 3</div></div>
        </div>
      </Float>
    </Fill>
  );
};

/** A line that reveals on a cue, used beside the phones. */
const Beat: React.FC<{ at: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, children, style }) => {
  const f = useCurrentFrame();
  const p = ramp(f, at, at + 18);
  return <div style={{ opacity: p, transform: `translateX(${(1 - p) * 40}px)`, ...style }}>{children}</div>;
};

export const Refuse: React.FC = () => {
  const f = useCurrentFrame();
  const cue = useCue("refuse");
  const a = align("refuse", "refuse_try", cue("tries") + 4);
  const no = cue("refuses.") - 6;
  const shake = f > no && f < no + 16 ? Math.sin((f - no) * 2.2) * (16 - (f - no)) * 0.9 : 0;
  return (
    <Fill tone="dark" glow={[30, 40]}>
      <PhoneClip name="refuse" width={430} left={230} top={70} {...a} enter={0} style={{ transform: `translateX(${shake}px)` }} />
      <div style={{ position: "absolute", left: 800, top: 140, width: 960 }}>
        <Beat at={0}><Kicker tone="dark">The builder's phone · no login</Kicker></Beat>
        <Beat at={cue("see") - 6} style={{ marginTop: 22 }}>
          <div style={{ fontFamily: display, fontSize: 64, fontWeight: 500, color: C.sand50, letterSpacing: "-0.02em", lineHeight: 1.1 }}>Chinedu can see the €150 is there.</div>
        </Beat>
        <Beat at={cue("tries") - 4} style={{ marginTop: 26 }}>
          <div style={{ fontFamily: sans, fontSize: 32, color: "rgba(251,249,244,0.66)" }}>He taps “Try to take it now”, with a key he made up.</div>
        </Beat>
        <Beat at={no} style={{ marginTop: 44 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 22, padding: "24px 32px", borderRadius: 26, background: "rgba(181,65,42,0.16)", boxShadow: `inset 0 0 0 2px ${C.clay600}` }}>
            <div style={{ width: 70, height: 70, borderRadius: 20, background: C.clay600, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="x" size={40} color="#fff" stroke={3} /></div>
            <div>
              <div style={{ fontFamily: display, fontSize: 50, fontWeight: 600, color: "#fff" }}>Refused by the Fiber node</div>
              <Mono size={24} color="#F2C2B6">settle_invoice → "Hash mismatch"</Mono>
            </div>
          </div>
        </Beat>
        <Beat at={cue("Nothing") - 4} style={{ marginTop: 30 }}>
          <Pill tone="dark" style={{ fontSize: 26 }}><Icon name="lock" size={24} color={C.moss200} /> Nothing moved · still set aside</Pill>
        </Beat>
      </div>
    </Fill>
  );
};

const Step: React.FC<{ at: number; icon: string; title: string; sub: string; tone?: "moss" | "gold" | "done"; last?: boolean }> = ({ at, icon, title, sub, tone = "moss", last }) => {
  const f = useCurrentFrame();
  const p = ramp(f, at, at + 18);
  const bg = tone === "gold" ? C.gold400 : tone === "done" ? C.moss500 : C.moss600;
  return (
    <div style={{ display: "flex", gap: 26, opacity: 0.25 + 0.75 * p, transform: `translateX(${(1 - p) * 30}px)` }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ transform: `scale(${0.8 + 0.2 * p})` }}><Tile icon={icon} size={70} bg={p > 0.1 ? bg : C.sand200} /></div>
        {!last && <div style={{ width: 3, flex: 1, minHeight: 40, background: C.sand200, marginTop: 8, marginBottom: 8 }} />}
      </div>
      <div style={{ paddingTop: 6, paddingBottom: last ? 0 : 26 }}>
        <div style={{ fontFamily: sans, fontSize: 34, fontWeight: 600, color: C.ink }}>{title}</div>
        <div style={{ fontFamily: sans, fontSize: 23, color: "rgba(15,31,25,0.56)", marginTop: 6 }}>{sub}</div>
      </div>
    </div>
  );
};

export const Approve: React.FC = () => {
  const cue = useCue("approve");
  const a = align("approve", "approve_yes", cue("approves") + 10);
  return (
    <Fill tone="light" glow={[25, 30]}>
      <PhoneClip name="approve" width={430} left={240} top={70} {...a} enter={0} />
      <div style={{ position: "absolute", left: 820, top: 120, width: 960 }}>
        <In at={0}><Kicker>Someone at home checks the work</Kicker></In>
        <div style={{ marginTop: 36 }}>
          <Step at={cue("Amaka") - 6} icon="users" title="Amaka, your sister, checks the roof" sub="She opens a private link on her phone. No account." />
          <Step at={cue("approves") - 4} icon="key" title="She approves from the link" sub="The link carries the stage's release key, in the part a server never sees." />
          <Step at={cue("Chinedu") - 4} icon="check" tone="done" title="Chinedu is paid in 43 ms" sub="The node releases the hold. Proof of payment for everyone." />
          <Step at={cue("If") - 4} icon="undo" tone="gold" title="No approval in time? It comes back." sub="The hold expires and the money returns to you, on its own." last />
        </div>
      </div>
    </Fill>
  );
};

export const Circle: React.FC = () => {
  const cue = useCue("circle");
  const a = align("circle", "circle_start", 26);
  return (
    <Fill tone="light" glow={[80, 70]}>
      <Browser name="circle" url={`${URL}/app?tab=circle`} width={BW} left={BL} top={BT} light {...a}
        cams={[{ f: 0, z: 1.18, rect: { x: 330, y: 260, w: 800, h: 500 } }, { f: cue("everyone") + 10, z: 1.3, rect: { x: 330, y: 220, w: 800, h: 360 } }]} />
      <Float at={cue("Ajo,") - 4} x={1260} y={130} w={430}>
        <Kicker style={{ fontSize: 16 }}>Rotating savings</Kicker>
        <div style={{ fontFamily: display, fontSize: 38, fontWeight: 500, marginTop: 4 }}>Ajo · Esusu · Arisan</div>
        <div style={{ fontSize: 20, color: "rgba(15,31,25,0.56)", marginTop: 6 }}>Each share is held, not sent, until everyone is in.</div>
      </Float>
      <Float at={cue("missing") - 4} x={1240} y={640} w={450} dark>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <Tile icon="undo" size={56} bg={C.gold400} color={C.moss900} />
          <div style={{ fontSize: 25, fontWeight: 600, lineHeight: 1.3 }}>Someone missing at the deadline? Every share goes back.</div>
        </div>
      </Float>
    </Fill>
  );
};

const WalletRow: React.FC<{ at: number; src: string; name: string; sub: string; round?: boolean }> = ({ at, src, name, sub, round }) => {
  const f = useCurrentFrame();
  const p = Math.min(1, pop(f, at));
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 22, padding: "16px 22px", borderRadius: 22, background: "#fff", boxShadow: "0 0 0 1px rgba(15,31,25,0.08), 0 16px 40px rgba(10,66,51,0.10)", opacity: p, transform: `translateX(${(1 - p) * 50}px) scale(${0.9 + 0.1 * p})`, marginBottom: 16 }}>
      <div style={{ width: 70, height: 70, borderRadius: round ? 35 : 18, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", background: C.sand50, boxShadow: "inset 0 0 0 1px rgba(15,31,25,0.06)" }}>
        <Logo src={src} h={round ? 70 : 52} />
      </div>
      <div>
        <div style={{ fontFamily: sans, fontSize: 30, fontWeight: 600, color: C.ink }}>{name}</div>
        <div style={{ fontFamily: sans, fontSize: 20, color: "rgba(15,31,25,0.55)" }}>{sub}</div>
      </div>
    </div>
  );
};

export const Wallet: React.FC = () => {
  const cue = useCue("wallet");
  const a = align("wallet", "wallet_modal", cue("fund") - 10);
  return (
    <Fill tone="light" glow={[85, 20]}>
      <Browser name="wallet" url={`${URL}/app?tab=wallet`} width={1180} left={80} top={150} light {...a}
        cams={[{ f: 0, z: 1.1, rect: { x: 330, y: 150, w: 800, h: 600 } }, { f: cue("fund") - 6, z: 1.15, rect: "modal" }]} />
      <In at={0} style={{ position: "absolute", left: 90, top: 40 }}>
        <Kicker>Your own wallet</Kicker>
        <div style={{ fontFamily: display, fontSize: 46, fontWeight: 500, color: C.ink, marginTop: 6, letterSpacing: "-0.02em" }}>Your Fiber channel, signed only in your browser</div>
      </In>
      <div style={{ position: "absolute", left: 1320, top: 190, width: 520 }}>
        <WalletRow at={cue("JoyID,") - 4} src="logos/joyid.svg" name="JoyID" sub="Passkey, no extension" />
        <WalletRow at={cue("MetaMask,") - 4} src="logos/metamask.svg" name="MetaMask" sub="Your Ethereum account" />
        <WalletRow at={cue("Rabby,") - 4} src="logos/rabby.png" name="Rabby" sub="Any EIP-6963 wallet" round />
        <WalletRow at={cue("email.") - 8} src="logos/privy.png" name="Just your email" sub="Email or Google, via Privy" round />
        <In at={cue("email.") + 14} style={{ marginTop: 8, display: "flex", gap: 14, alignItems: "center", paddingLeft: 8 }}>
          {["utxo-global.svg", "okx.svg", "unisat.svg"].map((s) => <Logo key={s} src={`logos/${s}`} h={40} style={{ borderRadius: 10 }} />)}
          <span style={{ fontFamily: sans, fontSize: 20, color: "rgba(15,31,25,0.5)" }}>and more</span>
        </In>
      </div>
    </Fill>
  );
};

const NODES: [string, string, string][] = [
  ["Milan", "sender", "fnn v0.10.1"],
  ["Salda hub", "routing", "fnn v0.10.1"],
  ["Lagos", "recipient", "fnn v0.10.1"],
  ["Chinedu", "builder's node", "fnn v0.10.1"],
  ["Salda LSP", "your own wallet", "fnn v0.11.0-rc1"],
];

export const Live: React.FC = () => {
  const f = useCurrentFrame();
  const cue = useCue("live");
  const split = cue("And", 1) - 8; // after "and the same app"
  const a = align("corridor", "corridor_click", 16);
  const ins = Math.max(0, markOf("inspector", "insp_claim") - (cue("Inspector.") + 6 - split));
  const p1 = interpolate(f, [split - 6, split + 8], [1, 0], clamp);
  return (
    <Fill tone="dark" glow={[70, 30]}>
      <AbsoluteFill style={{ opacity: p1 }}>
        <Browser name="corridor" url={`${URL}/app`} width={BW} left={BL} top={BT} {...a}
          cams={[{ f: 0, z: 1.5, rect: "switch", dx: -260, dy: 200 }, { f: 40, z: 1.0 }, { f: cue("Arisan.") - 20, z: 1.2, rect: { x: 330, y: 220, w: 800, h: 360 } }]} />
        <Float at={cue("Kuala") - 4} out={split - 8} x={1290} y={620} dark w={420}>
          <div style={{ fontSize: 22, color: C.moss200, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase" }}>🇲🇾 → 🇮🇩 second corridor</div>
          <div style={{ fontFamily: display, fontSize: 38, marginTop: 6 }}>Kuala Lumpur to Surabaya</div>
          <div style={{ fontSize: 20, color: "rgba(251,249,244,0.6)", marginTop: 4 }}>Ringgit to rupiah, same app</div>
        </Float>
      </AbsoluteFill>
      {f >= split - 6 && (
        <AbsoluteFill style={{ opacity: 1 - p1 }}>
          <div style={{ position: "absolute", left: 90, top: 110, width: 640 }}>
            <Kicker tone="dark">All of it is live</Kicker>
            <div style={{ fontFamily: display, fontSize: 60, fontWeight: 500, color: C.sand50, letterSpacing: "-0.02em", marginTop: 8, lineHeight: 1.05 }}>Five Fiber nodes on CKB testnet</div>
            <div style={{ marginTop: 34 }}>
              {NODES.map(([n, r, v], i) => (
                <Beat key={n} at={cue("five") - 6 + i * 6} style={{ display: "flex", alignItems: "center", gap: 16, padding: "14px 20px", borderRadius: 16, background: "rgba(255,255,255,0.05)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.08)", marginBottom: 10 }}>
                  <LiveDot color={C.moss300} />
                  <span style={{ fontFamily: sans, fontSize: 27, fontWeight: 600, color: C.sand50, width: 190 }}>{n}</span>
                  <span style={{ fontFamily: sans, fontSize: 21, color: "rgba(251,249,244,0.55)", flex: 1 }}>{r}</span>
                  <Mono size={18} color={C.moss200}>{v}</Mono>
                </Beat>
              ))}
            </div>
          </div>
          <Sequence from={split} layout="none">
            <Browser name="inspector" url={`${URL}/app · Fiber Inspector`} width={1060} left={790} top={130} startFrom={ins}
              cams={[{ f: 0, z: 1.75, rect: "panel", dx: 0, dy: -40 }, { f: 140, z: 1.75, rect: "panel", dy: 120 }]} />
          </Sequence>
        </AbsoluteFill>
      )}
    </Fill>
  );
};
