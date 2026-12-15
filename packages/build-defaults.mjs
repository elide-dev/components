// Only theme defaults belong in the public packages. Clear obsolete build
// artifacts before TypeScript emits the current element entry points.
import { copyFileSync, mkdirSync, rmSync } from "node:fs";

if (process.argv[2] === "elements") rmSync("dist", { recursive: true, force: true });
mkdirSync("dist", { recursive: true });
copyFileSync("../tokens/src/tokens.css", "dist/tokens.css");
if (process.argv[2] === "ui") copyFileSync("../tokens/src/theme.css", "dist/theme.css");
