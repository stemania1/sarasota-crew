import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        navy: "#17223F",
        heading: "#1F3D8F",
        rose: "#E8446B",
        mist: "#f4f6f8",
        banner: "#5e666e",
        ink: "#1c2434",
      },
      fontFamily: {
        poppins: ["var(--font-poppins)", "Poppins", "sans-serif"],
        lato: ["var(--font-lato)", "Lato", "sans-serif"],
        prompt: ["var(--font-prompt)", "Prompt", "sans-serif"],
      },
      maxWidth: {
        site: "1180px",
      },
    },
  },
  plugins: [],
};

export default config;
