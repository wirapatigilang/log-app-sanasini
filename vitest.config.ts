import { defineConfig } from "vitest/config";

process.loadEnvFile(".env.local");

export default defineConfig({
  test: {
    environment: "node",
    fileParallelism: false, // tests share one local database
    globalSetup: ["tests/teardown.ts"],
  },
});
