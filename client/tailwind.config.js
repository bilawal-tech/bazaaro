/** @type {import('tailwindcss').Config} */
// Bazaaro design system (Option A: saaf aur taaza).
// Rang yahin se badlte hain. Components mein hex likhne ke bajaye in naamon ko use karo:
//   Light: sand background, terracotta support, cobalt buttons.
//   Dark : indigo background, celadon buttons + support, gold touch.
//   Asal rang src/index.css ke CSS variables mein hain, yahan sirf naam hain.
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      // Cart badge: item add hone par halka sa uchhalta hai
      keyframes: {
        bump: {
          '0%, 100%': { transform: 'scale(1)' },
          '40%':      { transform: 'scale(1.4)' },
        },
        'fade-up': {
          '0%':   { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%':   { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'pop-in': {
          '0%':   { opacity: '0', transform: 'scale(0.94) translateY(8px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        'slide-up': {
          '0%':   { opacity: '0', transform: 'translateY(100%)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'dot-bounce': {
          '0%, 80%, 100%': { transform: 'translateY(0)', opacity: '0.5' },
          '40%':           { transform: 'translateY(-10px)', opacity: '1' },
        },
        'draw': {
          '0%':   { strokeDashoffset: '40' },
          '100%': { strokeDashoffset: '0' },
        },
        'ring-out': {
          '0%':   { transform: 'scale(0.6)', opacity: '0.6' },
          '100%': { transform: 'scale(1.6)', opacity: '0' },
        },
      },
      animation: {
        bump: 'bump 0.35s ease-out',
        'fade-up': 'fade-up 0.5s cubic-bezier(0.22, 1, 0.36, 1) both',
        'fade-in': 'fade-in 0.3s ease-out both',
        'pop-in': 'pop-in 0.25s cubic-bezier(0.22, 1, 0.36, 1) both',
        'slide-up': 'slide-up 0.35s cubic-bezier(0.22, 1, 0.36, 1) both',
        'dot-bounce': 'dot-bounce 1s ease-in-out infinite',
        'draw': 'draw 0.5s 0.15s ease-out both',
        'ring-out': 'ring-out 1.2s ease-out infinite',
      },
      colors: {
        // Sab rang CSS variables se aate hain (src/index.css: :root = light, .dark = dark).
        // Isliye brand-*, accent-*, ink, line, surface wali purani classes dono themes mein chalti hain.
        //   brand   = action rang (light: cobalt, dark: celadon). 800 = main button
        //   accent  = terracotta (light) / gold (dark)
        //   surface = page ka background (light: sand, dark: indigo)
        //   paper   = card / input / navbar ka background
        //   support = doosra rang (light: terracotta, dark: celadon)
        brand: {
          50:  'rgb(var(--brand-50) / <alpha-value>)',
          100: 'rgb(var(--brand-100) / <alpha-value>)',
          200: 'rgb(var(--brand-200) / <alpha-value>)',
          300: 'rgb(var(--brand-300) / <alpha-value>)',
          400: 'rgb(var(--brand-400) / <alpha-value>)',
          500: 'rgb(var(--brand-500) / <alpha-value>)',
          600: 'rgb(var(--brand-600) / <alpha-value>)',
          700: 'rgb(var(--brand-700) / <alpha-value>)',
          800: 'rgb(var(--brand-800) / <alpha-value>)',
          900: 'rgb(var(--brand-900) / <alpha-value>)',
          950: 'rgb(var(--brand-950) / <alpha-value>)',
        },
        accent: {
          50:  'rgb(var(--accent-50) / <alpha-value>)',
          100: 'rgb(var(--accent-100) / <alpha-value>)',
          200: 'rgb(var(--accent-200) / <alpha-value>)',
          300: 'rgb(var(--accent-300) / <alpha-value>)',
          400: 'rgb(var(--accent-400) / <alpha-value>)',
          500: 'rgb(var(--accent-500) / <alpha-value>)',
          600: 'rgb(var(--accent-600) / <alpha-value>)',
          700: 'rgb(var(--accent-700) / <alpha-value>)',
        },
        ink: {
          DEFAULT: 'rgb(var(--ink) / <alpha-value>)',
          soft:    'rgb(var(--ink-soft) / <alpha-value>)',
          faint:   'rgb(var(--ink-faint) / <alpha-value>)',
        },
        line:      'rgb(var(--line) / <alpha-value>)',
        surface:   'rgb(var(--surface) / <alpha-value>)',
        paper:     'rgb(var(--paper) / <alpha-value>)',
        support:   'rgb(var(--support) / <alpha-value>)',
        'support-soft': 'rgb(var(--support-soft) / <alpha-value>)',
        touch:     'rgb(var(--touch) / <alpha-value>)',
        'on-brand':  'rgb(var(--on-brand) / <alpha-value>)',
        'on-accent': 'rgb(var(--on-accent) / <alpha-value>)',
        footer: {
          DEFAULT: 'rgb(var(--footer-bg) / <alpha-value>)',
          fg:      'rgb(var(--footer-fg) / <alpha-value>)',
          soft:    'rgb(var(--footer-soft) / <alpha-value>)',
        },
      },
      fontFamily: {
        display: ['"Fraunces"', 'ui-serif', 'Georgia', 'serif'],
        sans: [
          '"Inter"',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          '"Segoe UI"',
          'Roboto',
          '"Helvetica Neue"',
          'Arial',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 1px 2px rgb(var(--shadow) / 0.06), 0 4px 12px rgb(var(--shadow) / 0.05)',
        pop:  '0 8px 24px rgb(var(--shadow) / 0.16), 0 2px 6px rgb(var(--shadow) / 0.08)',
      },
    },
  },
  plugins: [],
}
