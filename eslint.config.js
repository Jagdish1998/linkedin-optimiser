import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Flat ESLint config.
 *
 * Kept small on purpose. The one opinionated block worth reading is the
 * `src/core` override at the bottom, which mechanically enforces the rule that
 * the analysis engine stays free of React and the DOM.
 */
export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules', '*.min.*'] },

  js.configs.recommended,
  ...tseslint.configs.recommended,

  /* ------------------------------- browser -------------------------------- */
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      // Prefer `import type` so the bundler can drop type-only imports.
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },

  /* ----------------------------- engine purity ---------------------------- */
  {
    files: ['src/core/**/*.ts'],
    languageOptions: {
      // No browser globals here at all: referencing `window` or `document` in
      // the engine is a type error, not a code-review comment.
      globals: {},
    },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['react', 'react-dom', 'react/*', '../features/*', '../components/*'],
              message:
                'src/core must stay free of React and UI code so it remains testable and portable. See docs/ARCHITECTURE.md.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'src/core must not touch the DOM.' },
        { name: 'document', message: 'src/core must not touch the DOM.' },
        { name: 'localStorage', message: 'src/core must be free of I/O.' },
        { name: 'fetch', message: 'src/core must be free of I/O.' },
      ],
      // Date.now() in a rule would make the engine non-deterministic and break
      // snapshot tests. The timestamp is injected via AnalyzeOptions instead.
      'no-restricted-syntax': [
        'error',
        {
          selector: "MemberExpression[object.name='Date'][property.name='now']",
          message: 'Inject the time via AnalyzeOptions so analyze() stays pure.',
        },
        {
          selector: "MemberExpression[object.name='Math'][property.name='random']",
          message: 'The engine must be deterministic.',
        },
      ],
    },
  },

  /* --------------------------------- tests -------------------------------- */
  {
    files: ['tests/**/*.{ts,tsx}'],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      'no-console': 'off',
    },
  },

  /* -------------------------- optional Node server ------------------------ */
  {
    files: ['server/**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: globals.node,
    },
    rules: {
      'no-console': 'off',
      // Express identifies error-handling middleware by arity, so the unused
      // fourth parameter is load-bearing and cannot simply be dropped.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },

  /* ------------------------------ build scripts --------------------------- */
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: globals.node,
    },
    rules: {
      // These are command-line tools; printing what they did is the point.
      'no-console': 'off',
    },
  }
);
