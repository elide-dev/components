import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Pure component unit tests in jsdom (logic/DOM/props/callbacks), run separately
// from the Storybook browser-mode suite in apps/storybook (which owns visual +
// interaction/play tests in real Chromium). Both emit coverage; Codecov merges
// the `ui-unit` and `ui-browser` flags.
export default defineConfig({
  plugins: [react()],
  test: {
    name: "ui-unit",
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test-setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    // JUnit output feeds Codecov Test Analytics (uploaded in CI); the default
    // reporter stays on for readable local runs.
    reporters: ["default", ["junit", { outputFile: "./test-report.junit.xml" }]],
    coverage: {
      provider: "v8",
      // Both suites report the same repository-relative paths to Codecov.
      reporter: ["text", "json", ["lcov", { projectRoot: resolve(import.meta.dirname, "../..") }]],
      reportsDirectory: "./coverage",
      include: ["src/components/**", "src/i18n/**", "src/lib/**"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/**/*.stories.tsx"],
    },
  },
});
