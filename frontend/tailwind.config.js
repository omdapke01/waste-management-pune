/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        surface: {
          950: "#07070c",
          900: "#0f1018",
          850: "#15172a"
        },
        accent: {
          400: "#9d5cff",
          500: "#7a29ff",
          600: "#5f1ed0"
        }
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(122,41,255,.45), 0 0 30px rgba(122,41,255,.22)"
      }
    }
  },
  plugins: []
};
