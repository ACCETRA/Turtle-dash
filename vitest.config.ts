import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Node by default (fast, deterministic). Files that need a DOM opt in with
    // a `// @vitest-environment jsdom` pragma at the top of the file.
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
