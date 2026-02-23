/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: '#059669',  // Emerald-600
        secondary: '#0d9488', // Teal-600
        accent: '#10b981',   // Emerald-500
        light: '#f0fdf4',    // Green-50
        dark: '#064e3b',     // Emerald-900
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
