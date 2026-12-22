const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  { ignores: ['dist/*', 'android/*', 'ios/*'] },
  expoConfig,
  {
    rules: {
      // Règle pensée pour le HTML : les apostrophes sont sans risque dans un <Text>.
      'react/no-unescaped-entities': 'off',
    },
  },
]);
