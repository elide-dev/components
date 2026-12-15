import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts", "src/proto.ts", "src/components/website-*.tsx"],
  format: ["esm"],
  target: "es2022",
  clean: true,
  splitting: true,
  external: ["@elide-dev/components", "@elide-dev/website", "@elide-dev/brand"],
  dts: true,
});
