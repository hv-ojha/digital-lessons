import type { Config } from "tailwindcss";

const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: ["class"],
  future: { hoverOnlyWhenSupported: true },
  content: ["./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: token("paper"),
        surface: token("surface"),
        ink: token("ink"),
        muted: token("muted"),
        line: token("line"),
        field: token("field"),
        accent: token("accent"),
        good: { DEFAULT: token("good"), soft: token("good-soft") },
        bad: { DEFAULT: token("bad"), soft: token("bad-soft") },
      },
      boxShadow: { letter: "0 1px 2px rgb(16 24 48 / 0.10), 0 12px 32px -8px rgb(16 24 48 / 0.22)" },
      fontFamily: {
        display: ["var(--font-display)", "var(--font-hindi)", "sans-serif"],
        body: ["var(--font-body)", "var(--font-hindi)", "system-ui", "sans-serif"],
      },
    },
  },
} satisfies Config;
