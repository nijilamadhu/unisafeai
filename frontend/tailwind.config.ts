import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "-apple-system", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        forest: {
          950: "#0b2219",
          900: "#143829",
          800: "#1d4d39",
          700: "#26644a",
          600: "#358060",
          500: "#479c77",
          400: "#63b892",
          300: "#8fd1b3",
          200: "#c2dfd0",
          100: "#e3f1ea",
          50: "#f1f7f4",
        },
        sage: {
          50: "#f6f8f6",
          100: "#ecf1ed",
          200: "#d8e2db",
          300: "#bccbc1",
        },
        obsidian: {
          950: "#07100c",
          900: "#0c1813",
          850: "#10211a",
          800: "#152a21",
          700: "#1f3a2e",
          600: "#2d5141",
        },
        surface: {
          canvas: "#f5f7f5",
          card: "#ffffff",
          border: "#dce3de",
          muted: "#eef2ef",
        },
      },
      boxShadow: {
        card: "0 1px 2px rgba(11, 34, 25, 0.04), 0 4px 16px -4px rgba(11, 34, 25, 0.06)",
        "card-hover": "0 4px 12px rgba(11, 34, 25, 0.07), 0 18px 36px -10px rgba(11, 34, 25, 0.14)",
        elevated: "0 16px 48px -12px rgba(11, 34, 25, 0.24), 0 4px 12px -2px rgba(11, 34, 25, 0.08)",
        "glow-forest": "0 18px 48px -14px rgba(20, 56, 41, 0.42)",
        "glow-emerald": "0 0 36px -8px rgba(52, 211, 153, 0.35)",
      },
      keyframes: {
        "fade-in-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        "pulse-soft": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.55" },
        },
        "scan-beam": {
          "0%": { top: "4%", opacity: "0" },
          "12%": { opacity: "1" },
          "88%": { opacity: "1" },
          "100%": { top: "94%", opacity: "0" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-6px)" },
        },
        "float-delayed": {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(6px)" },
        },
        aurora: {
          "0%, 100%": { transform: "translate(0px, 0px) scale(1)" },
          "50%": { transform: "translate(18px, -14px) scale(1.08)" },
        },
      },
      animation: {
        "fade-in-up": "fade-in-up 0.42s cubic-bezier(0.22, 1, 0.36, 1) both",
        shimmer: "shimmer 1.8s ease-in-out infinite",
        "pulse-soft": "pulse-soft 2.2s ease-in-out infinite",
        "scan-beam": "scan-beam 2.2s cubic-bezier(0.45, 0, 0.55, 1) infinite",
        float: "float 5.5s ease-in-out infinite",
        "float-delayed": "float-delayed 6.5s ease-in-out infinite",
        aurora: "aurora 9s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
