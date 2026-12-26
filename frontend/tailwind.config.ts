import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        forest: {
          950: "#0f291e",
          900: "#1b4332",
          800: "#245440",
          700: "#2d6a4f",
          600: "#40916c",
          100: "#e6f0ea",
          50: "#f2f7f4",
        },
        surface: {
          canvas: "#f7f9f7",
          card: "#ffffff",
          border: "#dde5e0",
        },
      },
    },
  },
  plugins: [],
};

export default config;
