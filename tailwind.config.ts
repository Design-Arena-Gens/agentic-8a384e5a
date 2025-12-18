import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#f8f7ff",
          100: "#efecff",
          200: "#dcd6ff",
          300: "#c1b5ff",
          400: "#9d88ff",
          500: "#7f5cff",
          600: "#6438f5",
          700: "#4f29d1",
          800: "#4024a3",
          900: "#382485"
        }
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"]
      }
    }
  },
  plugins: []
};

export default config;

