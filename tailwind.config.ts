import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/components/**/*.{ts,tsx}", "./src/app/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#F6F3EC",
        ink: "#0F1F19",
        moss: {
          50: "#EEF7F2",
          100: "#D9EFE3",
          200: "#B5DFC9",
          300: "#86C9A8",
          500: "#1F8A63",
          600: "#0F6B4F",
          700: "#0B5540",
          800: "#0A4233",
          900: "#072E24",
        },
        sand: { 50: "#FBF9F4", 100: "#EFEADF", 200: "#E3DDCF", 300: "#CFC7B4" },
        gold: { 100: "#FBEFD5", 400: "#E9A23B", 700: "#8A5A12" },
        clay: { 100: "#FBE4DE", 600: "#B5412A" },
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(15,31,25,0.04), 0 8px 24px -12px rgba(15,31,25,0.12)",
        lift: "0 24px 60px -24px rgba(7,46,36,0.45)",
      },
      keyframes: {
        rise: { from: { opacity: "0", transform: "translateY(8px)" }, to: { opacity: "1", transform: "none" } },
        pop: { "0%": { transform: "scale(0.6)", opacity: "0" }, "100%": { transform: "scale(1)", opacity: "1" } },
      },
      animation: { rise: "rise 0.35s ease-out both", pop: "pop 0.25s ease-out both" },
    },
  },
  plugins: [],
};
export default config;
