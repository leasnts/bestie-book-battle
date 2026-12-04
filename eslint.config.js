// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // Règles écrites pour le React Compiler, que l'app n'active pas : elles
    // prennent les valeurs partagées de Reanimated (`progress.value = 1`) et
    // les refs lues au rendu pour des erreurs. Gardées visibles, en avertissement.
    rules: {
      'react-hooks/immutability': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/preserve-manual-memoization': 'warn',
    },
  },
  {
    ignores: [
      'dist/*',
      'ios/*',
      'android/*',
      'video/*',
      'store-screenshots/*',
      'supabase/functions/*',
      '.rnstorybook/*',
      '.claude/*',
      '.agents/*',
      'scripts/*',
    ],
  },
]);
