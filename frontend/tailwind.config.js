/**
 * @AUTHOR: Garima Mittal
 * @FILE: tailwind.config.js
 * @RESPONSIBILITY: Defines LearnSphere SaaS design tokens including Indigo/Violet palette, slate surfaces, and Inter typography.
 * @DEPENDENCIES: tailwindcss
 */

export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#EEF2FF",
          100: "#E0E7FF",
          200: "#C7D2FE",
          500: "#6366F1",
          600: "#4F46E5",
          700: "#4338CA",
          800: "#3730A3",
        },
        accent: {
          50: "#F5F3FF",
          500: "#8B5CF6",
          600: "#7C3AED",
        },
        surface: {
          canvas: "#F8FAFC",
          card: "#FFFFFF",
          border: "#E2E8F0",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px 0 rgba(15, 23, 42, 0.04)",
        elevated: "0 10px 30px -10px rgba(15, 23, 42, 0.08)",
      },
    },
  },
  plugins: [],
};
