import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { getCodeEditorStaticDirs } from "storybook-addon-code-editor/getStaticDirs";

// Use classic scripts inside the opaque-origin iframe. Bundle the two resources
// that otherwise require cross-origin reads (React declarations and icon font).
const [monaco] = getCodeEditorStaticDirs(import.meta.filename);
if (!monaco) throw new Error("Missing editor assets");
export default defineConfig({
  publicDir: false,
  plugins: [
    tailwindcss(),
    {
      name: "sandbox-editor-assets",
      enforce: "pre",
      resolveId(id, importer) {
        if (id === "./reactTypesLoader" && importer?.includes("storybook-addon-code-editor")) {
          return resolve("playground/reactTypes.ts");
        }
        return undefined;
      },
      writeBundle() {
        const target = resolve("dist/workshop", monaco.to);
        cpSync(monaco.from, target, { recursive: true });
        const css = resolve(target, "vs/editor/editor.main.css");
        const font = "../base/browser/ui/codicons/codicon/codicon.ttf";
        const data = readFileSync(resolve(target, "vs/editor", font), "base64");
        writeFileSync(css, readFileSync(css, "utf8").replace(font, `data:font/ttf;base64,${data}`));
      },
    },
  ],
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    outDir: "dist/workshop",
    lib: {
      entry: "playground/client.tsx",
      formats: ["iife"],
      name: "ElidePlayground",
      fileName: () => "playground/client.js",
      cssFileName: "playground/client",
    },
  },
});
