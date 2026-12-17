import { loadFont as loadDisplay } from "@remotion/google-fonts/Fraunces";
import { loadFont as loadSans } from "@remotion/google-fonts/Inter";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";

/** Salda's families (src/app/layout.tsx): Fraunces for display, Inter for text, JetBrains Mono for hashes. */
export const display = loadDisplay("normal", { weights: ["400", "500", "600"], subsets: ["latin"] }).fontFamily;
export const serif = loadDisplay("italic", { weights: ["400", "500"], subsets: ["latin"] }).fontFamily;
export const sans = loadSans("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] }).fontFamily;
export const mono = loadMono("normal", { weights: ["400", "500"], subsets: ["latin"] }).fontFamily;

/** Salda's tokens (tailwind.config.ts): ink, moss, sand, gold, clay; the landing page's deep green. */
export const C = {
  ink: "#0F1F19",
  deep: "#0A1813",
  moss50: "#EEF7F2", moss100: "#D9EFE3", moss200: "#B5DFC9", moss300: "#86C9A8", moss500: "#1F8A63",
  moss600: "#0F6B4F", moss700: "#0B5540", moss800: "#0A4233", moss900: "#072E24",
  sand50: "#FBF9F4", sand100: "#EFEADF", sand200: "#E3DDCF", sand300: "#CFC7B4",
  gold100: "#FBEFD5", gold400: "#E9A23B", gold700: "#8A5A12",
  clay100: "#FBE4DE", clay600: "#B5412A",
  // the names the shared ui/ helpers use
  bg: "#0A1813", a: "#1F8A63", faint: "rgba(251,249,244,0.4)",
};

export type Tone = "dark" | "light" | "brand";
export const TONE: Record<Tone, { bg: string; ink: string; muted: string; line: string; pill: string }> = {
  dark: { bg: C.deep, ink: C.sand50, muted: "rgba(251,249,244,0.6)", line: "rgba(251,249,244,0.14)", pill: "rgba(7,24,19,0.8)" },
  light: { bg: C.sand50, ink: C.ink, muted: "rgba(15,31,25,0.58)", line: "rgba(15,31,25,0.12)", pill: "rgba(251,249,244,0.92)" },
  brand: { bg: C.moss700, ink: "#ffffff", muted: "rgba(255,255,255,0.72)", line: "rgba(255,255,255,0.22)", pill: "rgba(7,46,36,0.6)" },
};
export const SCENE_TONE: Record<string, Tone> = {
  open: "dark", problem: "light", turn: "brand", why: "dark",
  send: "light", protect: "light", refuse: "dark", approve: "light", circle: "light", wallet: "light", live: "dark",
  traction: "dark", money: "light", close: "dark",
};
