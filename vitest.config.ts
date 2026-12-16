import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: [
      'src/app/domain/**/*.spec.ts',
      'src/app/core/**/*.spec.ts',
      'src/app/features/**/data/**/*.spec.ts',
      'src/app/features/**/services/**/*.spec.ts',
    ],
  },
});
