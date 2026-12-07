import tailwindcssRtl from 'tailwindcss-rtl'

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        heebo: ['Heebo', 'Arial Hebrew', 'sans-serif'],
      },
      animation: {
        'fade-in-up': 'fade-in-up 0.45s ease-out',
        'pulse-glow': 'pulse-glow 2s ease-in-out infinite',
      },
      keyframes: {
        'fade-in-up': {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'pulse-glow': {
          '0%, 100%': { boxShadow: '0 4px 20px rgba(46, 230, 168, 0.25)' },
          '50%': { boxShadow: '0 4px 32px rgba(46, 230, 168, 0.35)' },
        },
      },
    },
  },
  plugins: [tailwindcssRtl],
}
