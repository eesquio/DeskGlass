import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

export default defineConfig(
  { ignores: ['out/**', 'release/**', 'node_modules/**', '.superpowers/**', 'native/**'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    files: ['src/renderer/**/*.{ts,tsx}', 'src/widgets/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
    languageOptions: { globals: globals.browser },
  },
  {
    // Widgets são desenhados pelo host oculto dentro de janelas filhas: use useCardContext().
    files: ['src/widgets/**/*.{ts,tsx}'],
    ignores: ['src/widgets/**/*.test.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'Use useCardContext().win (o card vive numa janela filha).' },
        { name: 'document', message: 'Use useCardContext().doc (o card vive numa janela filha).' },
        {
          name: 'requestAnimationFrame',
          message: 'Use useCardContext().win.requestAnimationFrame.',
        },
        { name: 'setInterval', message: 'Use o ticker compartilhado (useTicker).' },
      ],
    },
  },
  {
    files: [
      'src/main/**/*.ts',
      'src/preload/**/*.ts',
      'e2e/**/*.ts',
      'scripts/**/*.{js,mjs}',
      '*.config.*',
    ],
    languageOptions: { globals: globals.node },
  },
  prettier,
);
