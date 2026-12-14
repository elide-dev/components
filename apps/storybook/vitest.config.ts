import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
import { playwright } from "@vitest/browser-playwright";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";

// Runs every story as a test in a real Chromium (Playwright). Interaction
// assertions live in each story's `play` function. Storybook's plugin reuses
// the .storybook config (framework, Tailwind viteFinal, decorators), and since
// Storybook 10.3 the addon applies the preview annotations automatically.
//
// Match source files outside the Storybook root by their workspace-relative
// path from this app. Codecov merges ui-browser with the ui-unit report.
export default defineConfig({
  // Pre-bundle preview dependencies so the first focused run does not reload mid-test.
  optimizeDeps: { include: ["chromatic/isChromatic", "storybook-addon-source-link/preview", "@bufbuild/protobuf", "@bufbuild/protobuf/codegenv2"] },
  resolve: { dedupe: ["react", "react-dom"] },
  plugins: [storybookTest({ configDir: ".storybook" })],
  test: {
    name: "storybook",
    // JUnit output feeds Codecov Test Analytics (uploaded in CI).
    reporters: ["default", ["junit", { outputFile: "./test-report.junit.xml" }]],
    browser: {
      enabled: true,
      provider: playwright({ contextOptions: { permissions: ["clipboard-read", "clipboard-write"] } }),
      headless: true,
      instances: [{ browser: "chromium" }],
    },
    coverage: {
      provider: "v8",
      // Both suites report the same repository-relative paths to Codecov.
      reporter: ["text", "json", ["lcov", { projectRoot: resolve(import.meta.dirname, "../..") }]],
      reportsDirectory: "./coverage",
      allowExternal: true,
      include: ["../../packages/ui/src/components/**/*.{ts,tsx}"],
      exclude: ["**/*.test.{ts,tsx}", "**/*.stories.tsx"],
    },
  },
});
