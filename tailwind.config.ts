import type { Config } from 'tailwindcss';
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { ink: '#12262a', paper: '#f2f4f3', brand: '#0b6e6e', ok: '#12a150', bad: '#d92d20' },
      fontFamily: { sans: ['"IBM Plex Sans Arabic"', '"IBM Plex Sans"', 'system-ui', 'sans-serif'] }
    }
  },
  plugins: []
} satisfies Config;
