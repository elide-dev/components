import { defineConfig } from "tsup";

export default defineConfig({
  entry: [
    "src/index.ts", "src/proto.ts", "src/components/elide-logo.tsx",
    "src/elements/logo.ts",
    "src/elements/react-logo.tsx", "src/elements/define/logo.ts", "src/elements/ssr.ts",
  ],
  format: ["esm"],
  target: "es2022",
  clean: true,
  splitting: true,
  dts: true,
});
