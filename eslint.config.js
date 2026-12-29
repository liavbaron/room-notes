import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Keeps the dependency direction between the layers: a layer that imports from
 * one of its forbidden layers fails the lint.
 */
function forbidImports(layer, forbiddenLayers) {
  return {
    files: [`src/${layer}/**/*.ts`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: forbiddenLayers.map((forbidden) => `**/${forbidden}/**`),
              message: `The ${layer} layer must not depend on: ${forbiddenLayers.join(', ')}.`,
            },
            {
              group: ['**/createApplication.js', '**/openStorage.js', '**/main.js'],
              message: 'Only the server and the tests may use the composition root.',
            },
          ],
        },
      ],
    },
  };
}

export default tseslint.config(
  { ignores: ['dist/', 'coverage/'] },
  js.configs.recommended,
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      // An implementation may be async only to match its interface, such as an
      // in-memory repository that has nothing to wait for.
      '@typescript-eslint/require-await': 'off',
    },
  },
  // The web pages run in the browser, as plain JavaScript.
  { files: ['public/**/*.js'], languageOptions: { globals: globals.browser } },
  forbidImports('domain', ['application', 'infrastructure', 'presentation', 'config']),
  forbidImports('application', ['infrastructure', 'presentation', 'config']),
  forbidImports('infrastructure', ['presentation']),
  forbidImports('presentation', ['infrastructure']),
);
