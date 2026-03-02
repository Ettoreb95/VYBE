/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class', '[data-theme="dark"]'],
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        primary: {
          DEFAULT: '#8B5A3C', // Bronze/Brown
          hover: '#6F4830',
          light: '#A67252',
        },
        background: '#FAF8F6', // Off-white
        surface: '#FFFFFF',
        text: {
          primary: '#2D2821', // Dark Brown/Black
          secondary: '#5C5550',
        },
        accent: {
          beige: '#C19A6B',
          caramel: '#9E7B5B',
          olive: '#5A6F5E',
        },
        input: {
          border: 'rgba(193, 154, 107, 0.7)',
          bg: 'rgba(250, 248, 246, 0.9)',
          placeholder: 'rgba(92, 85, 80, 0.7)',
          focus: 'rgba(45, 40, 33, 0.3)',
        }
      },
      boxShadow: {
        'soft': '0 2px 4px rgba(0, 0, 0, 0.1)',
        'focus': '0 0 0 2px rgba(45, 40, 33, 0.3)',
      },
      borderRadius: {
        DEFAULT: '8px',
      }
    },
  },
  plugins: [],
}
