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
        forest: { 950: "#1a0b3d", 900: "#2a1266", 800: "#3b1c8c", 700: "#4c25b0", 600: "#5b30d6", 500: "#7047f5", 400: "#8f6dff", 300: "#b49bff", 200: "#d6c8ff", 100: "#ebe4ff", 50: "#f6f3ff" },
        emerald: { 950: "#3d0a1f", 900: "#66102f", 800: "#8f1442", 700: "#b81654", 600: "#db1f68", 500: "#ff3d7f", 400: "#ff6b9d", 300: "#ff9dbf", 200: "#ffc7da", 100: "#ffe3ec", 50: "#fff1f5" },
        teal: { 300: "#67e8f9", 400: "#22d3ee", 500: "#06b6d4", 600: "#0891b2", 700: "#0e7490" },
        sun: { 300: "#ffe066", 400: "#ffc928" },
        sage: { 50: "#faf9ff", 100: "#f1eefc", 200: "#e2dcf7", 300: "#c9bfee" },
        obsidian: {
          950: "#0d0720",
          900: "#140b2e",
          850: "#1b1040",
          800: "#241653",
          700: "#33216f",
          600: "#463094",
        },
        surface: {
          canvas: "#f8f6ff",
          card: "#ffffff",
          border: "#e4defa",
          muted: "#f1eefc",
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
