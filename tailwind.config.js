/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'bio-black': '#030811',
        'bio-navy': '#060d1a',
        'bio-dark': '#0a1628',
        'bio-card': '#0d1e35',
        'neon-green': '#00ff9d',
        'neon-cyan': '#00e5ff',
        'neon-violet': '#7b2fff',
        'neon-lime': '#a8ff3e',
        'bio-text': '#a0b4c8',
      },
      fontFamily: {
        'mono': ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace'],
        'sans': ['Inter', 'system-ui', 'sans-serif'],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'float': 'float 6s ease-in-out infinite',
        'spin-slow': 'spin 20s linear infinite',
        'dna-spin': 'spin 15s linear infinite',
        'glow-pulse': 'glowPulse 2.5s ease-in-out infinite',
        'scan': 'scan 3s linear infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-20px)' },
        },
        glowPulse: {
          '0%, 100%': { boxShadow: '0 0 5px #00ff9d40, 0 0 10px #00ff9d20' },
          '50%': { boxShadow: '0 0 20px #00ff9d80, 0 0 40px #00ff9d40, 0 0 60px #00ff9d20' },
        },
        scan: {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100%)' },
        },
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
}
