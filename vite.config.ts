import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
// `vitest/config` rather than `vite` so the `test` block below type-checks.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  /**
   * GitHub Pages serves project sites from `/<repo-name>/`, so assets 404 with
   * the default `/` base. The deploy workflow sets VITE_BASE_URL for us; keep
   * the trailing slash if you set it by hand.
   */
  base: process.env.VITE_BASE_URL || '/',

  plugins: [react(), tailwindcss()],

  server: {
    port: 5173,
    // Only used when you opt into the optional OAuth backend. The app works
    // without it, so a missing server here is not an error.
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
        secure: false,
      },
    },
  },

  build: {
    outDir: 'dist',
    sourcemap: true,
    // No `manualChunks` here on purpose. pdf.js is ~400 kB and must stay out of
    // the initial bundle, but it is already reached through a dynamic `import()`
    // in `features/import/pdfImport.ts`, so the bundler splits it out by itself.
    // (Vite 8's rolldown backend also rejects the object form of manualChunks.)
  },

  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.{test,spec}.{ts,tsx}'],

    /**
     * Vitest's default is 5s, which is generous for a pure-function test and too
     * tight for the ones in `App.test.tsx` that type into the form: `userEvent`
     * sends one keystroke at a time and each one re-renders the whole app under
     * jsdom. Run on their own they finish in 1-2s. Run as part of the full suite
     * they are sharing a machine with several other jsdom workers, and the same
     * test can take three times as long — which was reddening CI at random,
     * roughly two runs in three, always on those tests.
     *
     * Raised rather than worked around because the tests are not wrong: driving
     * the real input is the point of them. A genuine hang still fails here, just
     * fifteen seconds later.
     */
    testTimeout: 15_000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['src/core/**/*.ts', 'src/lib/**/*.ts'],
      // The engine is the part that must stay correct, so it carries the bar.
      thresholds: {
        'src/core/**/*.ts': {
          statements: 85,
          branches: 80,
          functions: 85,
          lines: 85,
        },
      },
    },
  },
});
