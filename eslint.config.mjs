import backendConfig from './backend/eslint.config.js';

const scopeFlatConfig = (prefix, configArray, defaultFiles) =>
  configArray.map((configItem) => {
    const scoped = { ...configItem };

    if (Array.isArray(scoped.files)) {
      scoped.files = scoped.files.map((pattern) => `${prefix}/${pattern}`);
    } else {
      scoped.files = defaultFiles;
    }

    if (Array.isArray(scoped.ignores)) {
      scoped.ignores = scoped.ignores.map((pattern) => `${prefix}/${pattern}`);
    }

    return scoped;
  });

export default [
  {
    ignores: [
      'frontend/**',
      'node_modules/**',
      '**/node_modules/**',
      'dist/**',
      '**/dist/**',
      'coverage/**',
      '**/coverage/**',
    ],
  },
  ...scopeFlatConfig('backend', backendConfig, ['backend/**/*.js']),
];
