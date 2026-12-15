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
        soft: "0 1px 0 rgba(15,31,25,0.03), 0 1px 3px rgba(15,31,25,0.05), 0 12px 32px -16px rgba(15,31,25,0.14)",
        button: "inset 0 1px 0 rgba(255,255,255,0.14), 0 1px 2px rgba(7,46,36,0.25), 0 10px 24px -12px rgba(15,107,79,0.7)",
        ring: "0 0 0 4px rgba(31,138,99,0.14)",
      },
      keyframes: {
        rise: { from: { opacity: "0", transform: "translateY(8px)" }, to: { opacity: "1", transform: "none" } },
        pop: { "0%": { transform: "scale(0.6)", opacity: "0" }, "100%": { transform: "scale(1)", opacity: "1" } },
        pulseDot: { "0%, 100%": { opacity: "1" }, "50%": { opacity: "0.35" } },
      },
      animation: {
        rise: "rise 0.35s ease-out both",
        pop: "pop 0.25s ease-out both",
        "pulse-dot": "pulseDot 1.6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
export default config;
