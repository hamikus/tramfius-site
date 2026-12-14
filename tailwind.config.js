/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './index.html',
    './secret-room.html',
    './encyclopedia.html',
    './scanner.html',
    './war-stats.html',
    './lore_data.js'
  ],
  theme: {
    screens: {
      xs: '420px',
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
      '2xl': '1536px'
    },
    extend: {
      colors: {
        slurm: {
          300: '#86efac',
          400: '#4ade80',
          500: '#22c55e',
          DEFAULT: '#10b981',
          neon: '#00ff66'
        },
        express: {
          red: '#ef4444',
          darkred: '#991b1b',
          neon: '#ff2a2a'
        },
        cosmic: {
          950: '#03050c',
          900: '#070913',
          800: '#0f172a',
          700: '#1e293b'
        }
      },
      fontFamily: {
        sans: ['Outfit', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
        display: ['Space Grotesk', 'sans-serif']
      }
    }
  },
  plugins: []
};
