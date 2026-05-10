/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#eef6ff',
          100: '#d9ebff',
          200: '#bcdeff',
          300: '#8ecaff',
          400: '#59adff',
          500: '#3b8bff',
          600: '#1d6bf7',
          700: '#1555e3',
          800: '#1845b8',
          900: '#1a3d91',
          950: '#142758',
        },
        surface: {
          light: '#f0f6ff',
          dark: '#080c14',
        },
        /* ── Solarized Dark Palette ── */
        sol: {
          base03: '#002b36',   // bg darkest
          base02: '#073642',   // bg highlights
          base01: '#586e75',   // comments / secondary
          base00: '#657b83',   // body text alt
          base0: '#839496',   // body text
          base1: '#93a1a1',   // emphasized
          base2: '#eee8d5',   // light bg
          base3: '#fdf6e3',   // lightest bg
          yellow: '#b58900',
          orange: '#cb4b16',
          red: '#dc322f',
          magenta: '#d33682',
          violet: '#6c71c4',
          blue: '#268bd2',
          cyan: '#2aa198',
          green: '#859900',
        },
      },
      backgroundImage: {
        'brand-gradient': 'linear-gradient(135deg, #0ea5e9, #2563eb, #4f46e5)',
        'brand-gradient-r': 'linear-gradient(to right, #0ea5e9, #2563eb, #4f46e5)',
        'dark-gradient': 'linear-gradient(180deg, #080c14, #0d1525)',
        'glass-gradient': 'linear-gradient(135deg, rgba(255,255,255,0.1), rgba(255,255,255,0.05))',
        'risk-low': 'linear-gradient(135deg, #22c55e, #16a34a)',
        'risk-medium': 'linear-gradient(135deg, #f59e0b, #d97706)',
        'risk-high': 'linear-gradient(135deg, #ef4444, #dc2626)',
        'mesh-dark': 'radial-gradient(ellipse 80% 60% at 50% -20%, rgba(59,130,246,0.15), transparent)',
      },
      boxShadow: {
        'glass': '0 8px 32px rgba(0, 0, 0, 0.06)',
        'glass-lg': '0 16px 48px rgba(0, 0, 0, 0.08)',
        'glow-blue': '0 0 40px rgba(59, 130, 246, 0.15)',
        'glow-green': '0 0 30px rgba(34, 197, 94, 0.2)',
        'glow-amber': '0 0 30px rgba(245, 158, 11, 0.2)',
        'glow-red': '0 0 30px rgba(239, 68, 68, 0.2)',
        'card': '0 1px 3px rgba(0,0,0,0.04), 0 6px 24px rgba(0,0,0,0.04)',
        'card-hover': '0 4px 12px rgba(0,0,0,0.06), 0 12px 36px rgba(0,0,0,0.06)',
        'dark-card': '0 8px 32px rgba(0,0,0,0.4)',
      },
      animation: {
        'float': 'float 6s ease-in-out infinite',
        'float-delayed': 'float 6s ease-in-out 2s infinite',
        'shimmer': 'shimmer 2s linear infinite',
        'pulse-soft': 'pulse-soft 2s ease-in-out infinite',
        'slide-up': 'slide-up 0.4s ease-out',
        'slide-in-right': 'slide-in-right 0.3s ease-out',
        'fade-in': 'fade-in 0.5s ease-out',
        'count-up': 'count-up 1.2s ease-out',
        'gauge-fill': 'gauge-fill 1.2s ease-out',
        'bounce-subtle': 'bounce-subtle 0.6s ease-out',
        'shake': 'shake 0.4s ease-in-out',
      },
      keyframes: {
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '15%': { transform: 'translateX(-8px)' },
          '35%': { transform: 'translateX(8px)' },
          '55%': { transform: 'translateX(-4px)' },
          '75%': { transform: 'translateX(4px)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-12px)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        'pulse-soft': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.6' },
        },
        'slide-up': {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in-right': {
          '0%': { opacity: '0', transform: 'translateX(100%)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'gauge-fill': {
          '0%': { strokeDashoffset: '100' },
          '100%': { strokeDashoffset: '0' },
        },
        'bounce-subtle': {
          '0%, 100%': { transform: 'translateY(0)' },
          '30%': { transform: 'translateY(-6px)' },
          '60%': { transform: 'translateY(-2px)' },
        },
      },
      backdropBlur: {
        'xs': '2px',
      },
    },
  },
  plugins: [],
}
