/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        runway: {
          green: '#1D9E75',
          amber: '#EF9F27',
          red: '#E24B4A',
        },
      },
    },
  },
  plugins: [],
};
