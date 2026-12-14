// Keep private workspaces out of consumers' dependency graphs.
import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("dist", { recursive: true });
copyFileSync("../tokens/src/tokens.css", "dist/tokens.css");
if (process.argv[2] === "elements") {
  // Include only the default mark's geometry, URL helpers and types.
  mkdirSync("dist/artwork", { recursive: true });
  for (const name of ["index", "paths", "manifest"]) {
    for (const ext of ["js", "d.ts"]) {
      copyFileSync(`../brand/dist/${name}.${ext}`, `dist/artwork/${name}.${ext}`);
    }
  }
} else {
  copyFileSync("../tokens/src/theme.css", "dist/theme.css");
}
