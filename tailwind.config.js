/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary:   '#7C3AED',
        'primary-light': '#8B5CF6',
        'primary-dark':  '#6D28D9',
        accent:    '#A78BFA',
        surface:   'rgba(255,255,255,0.85)',
        'surface-strong': 'rgba(255,255,255,0.95)',
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', 'Inter', 'Segoe UI', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '16px',
        '3xl': '20px',
        '4xl': '24px',
      },
      boxShadow: {
        'card':  '0 2px 20px rgba(124,58,237,0.08), 0 1px 4px rgba(0,0,0,0.06)',
        'card-hover': '0 4px 32px rgba(124,58,237,0.14), 0 2px 8px rgba(0,0,0,0.08)',
        'btn':   '0 4px 20px rgba(124,58,237,0.4)',
      },
    },
  },
  plugins: [],
}
