import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/app/domain/**/*.spec.ts', 'src/app/core/**/*.spec.ts'],
  },
});
