/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Newsreader"', 'Georgia', '"Times New Roman"', 'serif'],
        sans: ['"Inter"', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        ivory: {
          DEFAULT: '#faf9f5',
          card: '#f3f1ea',
          button: '#e7e4db',
          hover: '#dcd8cd',
          border: '#e4e1d7',
          rule: '#d8d4c9',
        },
        ink: {
          DEFAULT: '#141413',
          soft: '#3f3e39',
          muted: '#6c6a61',
          faint: '#969388',
        },
      },
    },
  },
  plugins: [],
};
