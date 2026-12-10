/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#0F1E4D',
          50: '#EEF0F7',
          100: '#DADFEE',
          400: '#3C4C86',
          600: '#152461',
          700: '#0F1E4D',
          800: '#0B1638',
          900: '#070F26',
        },
        brand: {
          DEFAULT: '#2F6FED',
          50: '#EFF4FC',
          100: '#DCE8FC',
          200: '#B7D0F8',
          400: '#5B8DF1',
          500: '#2F6FED',
          600: '#1E56D6',
          700: '#1743A8',
        },
        surface: '#EFF4FC',
        success: { DEFAULT: '#1C9A6C', bg: '#E6F6EF', text: '#0F6B49' },
        warn: { DEFAULT: '#D97F1E', bg: '#FDF1E1', text: '#9A5A11' },
        danger: { DEFAULT: '#D6473C', bg: '#FBEAE8', text: '#A8342B' },
        accent: {
          DEFAULT: '#7C5CFC',
          50: '#F1EDFE',
          400: '#9B84FD',
          500: '#7C5CFC',
          600: '#6237F0',
        },
        cyan: {
          DEFAULT: '#22C4D4',
          50: '#E4F9FB',
          400: '#4FD5E2',
          500: '#22C4D4',
        },
      },
      fontFamily: {
        display: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        body: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      backgroundImage: {
        'brand-gradient': 'linear-gradient(135deg, #2F6FED 0%, #7C5CFC 100%)',
        'brand-gradient-hover': 'linear-gradient(135deg, #1E56D6 0%, #6237F0 100%)',
        'hero-gradient': 'linear-gradient(135deg, #0F1E4D 0%, #17296B 45%, #2F52C4 100%)',
        'mesh-glow': 'radial-gradient(circle at 15% 20%, rgba(124,92,252,0.35), transparent 40%), radial-gradient(circle at 85% 15%, rgba(34,196,212,0.30), transparent 45%), radial-gradient(circle at 60% 90%, rgba(47,111,237,0.35), transparent 45%)',
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 30, 77, 0.06), 0 1px 8px rgba(15, 30, 77, 0.06)',
        pop: '0 12px 32px rgba(15, 30, 77, 0.16)',
        glow: '0 8px 24px rgba(47, 111, 237, 0.35)',
        'glow-lg': '0 16px 40px rgba(47, 111, 237, 0.32), 0 4px 12px rgba(124, 92, 252, 0.24)',
        'accent-glow': '0 10px 30px rgba(124, 92, 252, 0.35)',
        '3d': '0 2px 0 rgba(15,30,77,0.08), 0 14px 28px rgba(15,30,77,0.12)',
      },
      borderRadius: {
        xl2: '1.25rem',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        'float-slow': {
          '0%, 100%': { transform: 'translateY(0px) rotate(0deg)' },
          '50%': { transform: 'translateY(-14px) rotate(2deg)' },
        },
        'gradient-pan': {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        drift: {
          '0%': { transform: 'translate(0, 0)', opacity: 0 },
          '10%': { opacity: 0.9 },
          '90%': { opacity: 0.9 },
          '100%': { transform: 'translate(var(--drift-x, 20px), -140px)', opacity: 0 },
        },
        'spin-slow': {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
      },
      animation: {
        float: 'float 5s ease-in-out infinite',
        'float-slow': 'float-slow 7s ease-in-out infinite',
        'gradient-pan': 'gradient-pan 10s ease-in-out infinite',
        drift: 'drift 6s ease-in infinite',
        'spin-slow': 'spin-slow 18s linear infinite',
      },
    },
  },
  plugins: [],
}
