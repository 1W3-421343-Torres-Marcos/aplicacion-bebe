/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      colors: {
        app: 'var(--bg-app)',
        card: 'var(--bg-card)',
        primary: 'var(--text-primary)',
        muted: 'var(--text-muted)',
        subtle: 'var(--border-subtle)',
        nursing: 'var(--accent-nursing)',
        milk: 'var(--accent-milk)',
        diapers: 'var(--accent-diapers)',
        discomfort: 'var(--accent-discomfort)',
        growth: 'var(--accent-growth)',
      },
      fontFamily: {
        heading: ['var(--font-heading)'],
        body: ['var(--font-body)'],
      },
      boxShadow: {
        card: 'var(--shadow-card)',
      },
      borderRadius: {
        card: '20px',
        sheet: '24px',
      },
    },
  },
  plugins: [],
};
