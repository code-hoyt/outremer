import { defineConfig } from 'vitest/config';

// Unit + golden tests run the rules in Node (no DOM): src/store.ts falls back to an in-memory store.
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/golden/**/*.test.ts'],
    environment: 'node',
    testTimeout: 60_000,
  },
});
