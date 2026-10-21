import { defineConfig } from "vitest/config";

export default defineConfig({
  worker: { format: "es" },
  test: {
    include: ["sim/**/*.test.ts", "ui/**/*.test.ts", "checks/**/*.test.ts", "scripts/**/*.test.ts"],
    testTimeout: 60_000,
  },
});
