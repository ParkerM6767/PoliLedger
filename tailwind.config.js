/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  // 'media' crashes NativeWind on web; the dark class is synced to the OS in src/lib/system-dark-class.web.ts.
  darkMode: 'class',
  theme: {
    extend: {},
  },
  plugins: [],
};
