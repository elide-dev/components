import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "website",
    environment: "jsdom",
    setupFiles: ["../ui/src/test-setup.ts"],
    include: ["src/**/*.test.tsx"],
  },
});
