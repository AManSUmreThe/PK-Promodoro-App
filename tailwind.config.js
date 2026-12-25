/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        mono: ["SF Mono", "Menlo", "Monaco", "Consolas", "monospace"],
        press: ['"Press Start 2P"', "cursive"],
        vt323: ['"VT323"', "monospace"],
      },
      colors: {
        accent: "#0a84ff",
        "accent-hover": "#006ee6",
        focus: "#ff3b30",
        "focus-bg": "#fdeaea",
        break: "#34c759",
        "break-bg": "#e9f7ea",
        paused: "#afb2b7",
        border: "#d2d2d7",
        danger: "#ff453a",
        surface: "#f5f5f7",
        bg: "#ffffff",
        text: "#1d1d1f",
        "text-secondary": "#86868b",
      },
      borderRadius: {
        sm: "8px",
        DEFAULT: "16px",
      },
      spacing: {
        sm: "12px",
        DEFAULT: "24px",
      },
      animation: {
        "walk-cycle": "walk-cycle 0.7s steps(5) infinite",
        "ball-shake": "ball-shake 0.7s ease-in-out 2",
      },
      keyframes: {
        "walk-cycle": {
          from: { backgroundPositionX: "0" },
          to: { backgroundPositionX: "calc(-5 * var(--step))" },
        },
        "ball-shake": {
          "0%, 100%": { transform: "rotate(0)" },
          "15%": { transform: "rotate(-14deg)" },
          "35%": { transform: "rotate(12deg)" },
          "55%": { transform: "rotate(-8deg)" },
          "75%": { transform: "rotate(5deg)" },
        },
      },
    },
  },
  plugins: [],
}
