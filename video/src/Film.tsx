import React from "react";
import { AbsoluteFill, Audio, Freeze, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { T, scene, wordAt } from "./timing";
import { C } from "./theme";
import { Captions } from "./ui/Captions";
import { Grain } from "./ui/Grain";
import { clamp } from "./ui/motion";
import { Open, Problem, Turn } from "./scenes/Story";
import { Why } from "./scenes/Idea";
import { Send, Protect, Refuse, Approve, Circle, Wallet, Live } from "./scenes/Demo";
import { Traction, Money, Close } from "./scenes/End";

const SCENES: Record<string, React.FC> = {
  open: Open, problem: Problem, turn: Turn, why: Why, send: Send, protect: Protect, refuse: Refuse,
  approve: Approve, circle: Circle, wallet: Wallet, live: Live, traction: Traction, money: Money, close: Close,
};
const OVERLAP = 10;

const SceneIn: React.FC<{ S: React.FC; first: boolean }> = ({ S, first }) => {
  const f = useCurrentFrame();
  if (first) return <S />;
  const p = interpolate(f, [0, OVERLAP], [0, 1], { ...clamp, easing: (t) => 1 - Math.pow(1 - t, 3) });
  const body = f < OVERLAP ? <Freeze frame={0}><S /></Freeze> : <Sequence from={OVERLAP} layout="none"><S /></Sequence>;
  return <AbsoluteFill style={{ opacity: p, transform: `scale(${1.03 - 0.03 * p})`, filter: p < 1 ? `blur(${(1 - p) * 10}px)` : undefined }}>{body}</AbsoluteFill>;
};

const LINES = T.scenes.flatMap((s) => s.lines.map((l) => [l.startFrame, l.words[l.words.length - 1].end] as const));
const DUCK: number[] = (() => {
  const v = new Array<number>(T.totalFrames + 1).fill(0);
  for (let f = 0; f <= T.totalFrames; f++) {
    let d = 0;
    for (const [a, b] of LINES) d = Math.max(d, interpolate(f, [a - 10, a, b, b + 14], [0, 1, 1, 0], clamp));
    v[f] = d;
  }
  return v;
})();
const musicVolume = (f: number) => {
  const end = T.totalFrames;
  // music is mastered at about -12.7 LUFS, the voice at -16: about -38 LUFS under speech, -28 in the pauses
  return (0.17 - 0.115 * DUCK[Math.min(end, Math.max(0, f))]) * interpolate(f, [0, 12], [0, 1], clamp) * interpolate(f, [end - 50, end], [1, 0], clamp);
};

interface Fx { file: string; at: number; vol: number; dur?: number }
function effects(): Fx[] {
  const sc = (id: string) => scene(id).from;
  const w = (id: string, word: string, n = 0) => wordAt(id, word, n);
  const fx: Fx[] = [
    { file: "pop", at: w("open", "Milan.") - 2, vol: 0.3 },
    { file: "scan", at: w("open", "Your") + 6, vol: 0.16 },
    { file: "pop", at: w("open", "Lagos.") - 2, vol: 0.3 },
    { file: "swoosh_up", at: w("open", "electricity") - 4, vol: 0.24 },
    { file: "swoosh_up", at: w("open", "roof.") - 8, vol: 0.24 },
    { file: "whoosh", at: sc("problem") - 8, vol: 0.28 },
    { file: "tick", at: w("problem", "six") - 2, vol: 0.3 },
    { file: "tick", at: w("problem", "nine") - 2, vol: 0.3 },
    { file: "whoosh", at: w("problem", "And", 2) - 10, vol: 0.22 },
    { file: "pop", at: w("problem", "spent") - 4, vol: 0.28 },
    { file: "pop", at: w("problem", "Builders") - 4, vol: 0.28 },
    { file: "stamp", at: w("problem", "trust,") - 1, vol: 0.55 },
    { file: "pop", at: w("problem", "savings") + 8, vol: 0.24 },
    { file: "pop", at: w("problem", "run") + 2, vol: 0.24 },
    { file: "pop", at: w("problem", "WhatsApp.") + 8, vol: 0.24 },
    { file: "riser", at: sc("turn") - 80, vol: 0.32 },
    { file: "impact", at: sc("turn") + 2, vol: 0.5 },
    { file: "chime", at: w("turn", "release") - 2, vol: 0.26 },
    { file: "whoosh", at: sc("why") - 8, vol: 0.28 },
    { file: "pop", at: w("why", "Fiber") - 6, vol: 0.3 },
    { file: "pop", at: w("why", "Nervos") - 4, vol: 0.26 },
    ...["milliseconds,", "fraction", "four"].map((x) => ({ file: "pop", at: w("why", x) - 4, vol: 0.28 })),
    { file: "lock", at: w("why", "lock") + 2, vol: 0.45 },
    { file: "swoosh_up", at: w("why", "key") - 8, vol: 0.22 },
    { file: "chime", at: w("why", "releases") + 4, vol: 0.32 },
    { file: "swoosh_up", at: sc("send") - 8, vol: 0.28 },
    { file: "typing", at: sc("send") + 10, vol: 0.12, dur: 40 },
    { file: "click", at: w("send", "arrives") - 2, vol: 0.4 },
    { file: "coin", at: w("send", "milliseconds,") - 2, vol: 0.32 },
    { file: "whoosh", at: w("send", "receipt") - 8, vol: 0.22 },
    { file: "chime", at: w("send", "receipt") + 46, vol: 0.28 },
    { file: "whoosh", at: sc("protect") - 8, vol: 0.26 },
    { file: "click", at: w("protect", "aside") + 12, vol: 0.4 },
    { file: "lock", at: w("protect", "aside") + 18, vol: 0.45 },
    { file: "pop", at: w("protect", "phone,") - 10, vol: 0.28 },
    { file: "whoosh", at: sc("refuse") - 8, vol: 0.26 },
    { file: "click", at: w("refuse", "tries") + 4, vol: 0.4 },
    { file: "denied", at: w("refuse", "refuses.") - 6, vol: 0.55 },
    { file: "lock", at: w("refuse", "Nothing") - 4, vol: 0.35 },
    { file: "whoosh", at: sc("approve") - 8, vol: 0.26 },
    { file: "click", at: w("approve", "approves") + 10, vol: 0.4 },
    { file: "chime", at: w("approve", "Chinedu") - 2, vol: 0.34 },
    { file: "whoosh", at: sc("circle") - 8, vol: 0.26 },
    { file: "click", at: sc("circle") + 26, vol: 0.35 },
    { file: "coin", at: w("circle", "everyone") - 2, vol: 0.32 },
    { file: "whoosh", at: sc("wallet") - 8, vol: 0.26 },
    ...["JoyID,", "MetaMask,", "Rabby,", "email."].map((x) => ({ file: "pop", at: w("wallet", x) - 4, vol: 0.3 })),
    { file: "whoosh", at: sc("live") - 8, vol: 0.26 },
    { file: "click", at: sc("live") + 16, vol: 0.35 },
    { file: "whoosh", at: w("live", "And", 1) - 10, vol: 0.24 },
    { file: "scan", at: w("live", "five") - 4, vol: 0.2 },
    { file: "whoosh", at: sc("traction") - 8, vol: 0.28 },
    { file: "tick", at: w("traction", "eighteen") - 6, vol: 0.28 },
    { file: "swoosh_up", at: w("traction", "users") - 6, vol: 0.24 },
    { file: "whoosh", at: sc("money") - 8, vol: 0.26 },
    ...["small", "half", "Refunds"].map((x) => ({ file: "pop", at: w("money", x) - 4, vol: 0.3 })),
    { file: "whoosh", at: sc("close") - 8, vol: 0.28 },
    { file: "impact", at: sc("close") + 4, vol: 0.4 },
    { file: "chime", at: w("close", "done.") + 12, vol: 0.3 },
  ];
  return fx.filter((x) => x.at >= 0 && x.at < T.totalFrames);
}

export const Film: React.FC = () => {
  const hideCaptions = (f: number) => {
    const s = T.scenes.find((x) => f >= x.from && f < x.from + x.durationInFrames);
    return !s || ["turn", "close"].includes(s.id);
  };
  return (
    <AbsoluteFill style={{ background: C.deep }}>
      {T.scenes.map((s, i) => {
        const S = SCENES[s.id];
        const from = i === 0 ? s.from : s.from - OVERLAP;
        const dur = s.durationInFrames + (i === 0 ? 0 : OVERLAP);
        return S ? <Sequence key={s.id} from={from} durationInFrames={dur} name={s.id}><SceneIn S={S} first={i === 0} /></Sequence> : null;
      })}
      <Grain opacity={0.035} />
      <Captions hidden={hideCaptions} bottom={26} />
      <Audio src={staticFile("audio/music.mp3")} volume={musicVolume} />
      {T.scenes.flatMap((s) => s.lines).map((l, i) => (
        <Sequence key={`vo${i}`} from={l.startFrame} durationInFrames={l.durationFrames} name={`vo ${l.text.slice(0, 18)}`}>
          <Audio src={staticFile(l.file)} volume={1} />
        </Sequence>
      ))}
      {effects().map((x, i) => (
        <Sequence key={`fx${i}`} from={x.at} durationInFrames={x.dur ?? 120} name={`fx ${x.file}`}>
          <Audio src={staticFile(`audio/sfx/${x.file}.mp3`)} volume={x.vol} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
