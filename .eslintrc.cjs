/**
 * DEPRECATED: ESLint v8 format
 * 
 * This file has been replaced by eslint.config.mjs
 * which uses the modern ESLint v9 flat config format.
 * 
 * To migrate from CommonJS to ES modules:
 * - ESLint v9 requires flat config (eslint.config.js or .mjs)
 * - See: https://eslint.org/docs/latest/use/configure/migration-guide
 * 
 * This file is kept for historical reference only.
 * DO NOT USE - Use eslint.config.mjs instead.
 */

/*
module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  parserOptions: {
    project: ['./tsconfig.json'],
    sourceType: 'module',
    ecmaVersion: 'latest',
  },
  plugins: ['@typescript-eslint', 'import'],
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:import/recommended',
    'plugin:import/typescript',
    'prettier',
  ],
  env: {
    node: true,
    es2022: true,
  },
  rules: {
    'import/order': [
      'warn',
      {
        groups: [['builtin', 'external'], ['internal'], ['parent', 'sibling', 'index']],
        'newlines-between': 'always',
        alphabetize: { order: 'asc', caseInsensitive: true },
      },
    ],
    '@typescript-eslint/consistent-type-imports': 'error',
    '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: false }],
  },
  settings: {
    'import/resolver': {
      typescript: {
        project: ['./tsconfig.json'],
      },
    },
  },
};
*/

