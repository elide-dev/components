import { defineConfig } from "tsup";
import { readdirSync } from "node:fs";

export default defineConfig({
  entry: ["src/dynamic-ui/index.ts", "src/index.ts", "src/styles.ts", "src/lib/timing.ts", "src/lib/icons.ts", "src/charts/proto.ts", "src/contracts/index.ts", "src/i18n/index.ts", "src/i18n/messages.ts", "src/i18n/locales.ts", "src/i18n/loader.ts",
    "src/style-filter.ts",
    ...readdirSync("src/i18n/locales").filter(name => name.endsWith(".ts")).map(name => `src/i18n/locales/${name}`), ...readdirSync("src/components")
    .filter((name) => /\.tsx?$/.test(name) && !name.includes(".test."))
    .map((name) => `src/components/${name}`)],
  format: ["esm"],
  target: "es2022",
  splitting: true,
  // Keep type-only self imports intact so declarations can reference public component types.
  external: ["@elide-dev/components"],
  noExternal: ["@elide-dev/code-core"],
  treeshake: true,
  dts: true,
  clean: true,
});
