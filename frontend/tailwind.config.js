/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif']
      },
      colors: {
        brand: {
          50: '#fdf2f8',
          100: '#fce7f3',
          200: '#fbcfe8',
          300: '#f9a8d4',
          400: '#f472b6',
          500: '#ec4899',
          600: '#db2777',
          700: '#be185d',
          800: '#9d174d',
          900: '#831843'
        }
      },
      boxShadow: {
        soft: '0 2px 10px rgba(236, 72, 153, 0.06), 0 8px 24px rgba(168, 85, 247, 0.05)',
        elevated: '0 12px 32px -6px rgba(236, 72, 153, 0.16), 0 4px 12px -4px rgba(168, 85, 247, 0.10)'
      }
    }
  },
  plugins: []
};
