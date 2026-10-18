import { defineConfig } from "vitest/config";

export default defineConfig({
  worker: { format: "es" },
  test: {
    include: ["sim/**/*.test.ts", "ui/**/*.test.ts", "checks/**/*.test.ts"],
    testTimeout: 60_000,
  },
});
