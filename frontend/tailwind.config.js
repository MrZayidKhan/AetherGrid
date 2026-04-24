export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"]
      },
      boxShadow: {
        neon: "0 0 28px rgba(59,130,246,0.28), 0 0 56px rgba(168,85,247,0.16)",
        glass: "0 24px 70px rgba(15,23,42,0.12)"
      },
      animation: {
        pulseGlow: "pulseGlow 3s ease-in-out infinite",
        float: "float 7s ease-in-out infinite",
        shimmer: "shimmer 9s linear infinite"
      },
      keyframes: {
        pulseGlow: {
          "0%, 100%": { boxShadow: "0 0 22px rgba(59,130,246,0.18)" },
          "50%": { boxShadow: "0 0 42px rgba(168,85,247,0.28)" }
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-12px)" }
        },
        shimmer: {
          "0%": { backgroundPosition: "0% 50%" },
          "100%": { backgroundPosition: "200% 50%" }
        }
      }
    }
  },
  plugins: []
};
