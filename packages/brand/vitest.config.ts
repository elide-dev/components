import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "brand",
    environment: "node",
    globals: true,
    include: ["src/**/*.test.{ts,tsx}"],
    reporters: ["default", ["junit", { outputFile: "./test-report.junit.xml" }]],
  },
});
