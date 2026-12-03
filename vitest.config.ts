import { defineConfig } from 'vitest/config';

/**
 * Tests unitaires de la logique pure (utils/). Pas de React Native ici : les
 * images que Metro résout avec require('…png') deviennent un simple numéro.
 */
export default defineConfig({
  plugins: [
    {
      name: 'rn-assets',
      transform(code, id) {
        if (id.includes('node_modules') || !/\.(ts|tsx)$/.test(id)) return null;
        return code.replace(/require\((['"])[^'"]+\.(png|jpe?g|webp|gif)\1\)/g, '0');
      },
    },
  ],
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
