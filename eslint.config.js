import js from '@eslint/js';
import globals from 'globals';
import react from 'eslint-plugin-react';
import prettier from 'eslint-config-prettier';

export default [
  {
    ignores: ['**/node_modules/**', '**/dist/**', '**/coverage/**', 'server/uploads/**'],
  },
  js.configs.recommended,
  {
    // Root tooling files and scripts run in Node.
    files: ['*.js', 'scripts/**/*.js'],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ['server/**/*.js'],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ['client/**/*.{js,jsx}'],
    plugins: { react },
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
    settings: {
      react: { version: 'detect' },
    },
    rules: {
      ...react.configs.flat.recommended.rules,
      ...react.configs.flat['jsx-runtime'].rules,
      // No TypeScript and no prop-types package in this project. See decision 0002.
      'react/prop-types': 'off',
    },
  },
  {
    // docs/DESIGN.md: every colour comes from the MUI theme. Colour strings (hex, rgb(),
    // hsl()) are only allowed in client/src/theme.js (and its test). See decision 0003.
    files: ['client/src/**/*.{js,jsx}'],
    ignores: ['client/src/theme.js', 'client/src/theme.test.js'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'Literal[value=/(^|[^\\w&])#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\\b|\\b(rgba?|hsla?)\\(/i]',
          message: 'Hard-coded colour. Use a token from client/src/theme.js instead.',
        },
        {
          selector:
            'TemplateElement[value.raw=/(^|[^\\w&])#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\\b|\\b(rgba?|hsla?)\\(/i]',
          message: 'Hard-coded colour. Use a token from client/src/theme.js instead.',
        },
      ],
    },
  },
  // Must stay last: turns off rules that would conflict with Prettier.
  prettier,
];
