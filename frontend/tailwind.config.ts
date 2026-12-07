import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        canvas: "#F8F7F4",
        surface: "#FFFFFF",
        subtle: "#F2F0EB",
        hairline: "#E4E1DA",
        ink: {
          DEFAULT: "#14171A",
          secondary: "#4B525C",
          muted: "#6B7280",
        },
        brand: {
          DEFAULT: "#0F766E",
          hover: "#115E59",
          subtle: "#F0FDFA",
        },
      },
    },
  },
  plugins: [],
};

export default config;
