import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { componentClasses } from "@elide-dev/components/styles";
import { pruneComponentStyles } from "@elide-dev/components/style-filter";
import postcss from "postcss";

const copy = (from, to) => cpSync(from, "dist/" + to, { recursive: true });
rmSync("dist", { recursive: true, force: true });
cpSync("../brand/dist", "dist/brand", {
  recursive: true,
  filter: path => !/react-logo\.|[\\/]define$|[\\/]proto\./.test(path),
});
copy("../brand/assets/svg", "brand/assets/svg");
copy("../tokens/dist", "tokens");
for (const file of ["theme.css", "tokens.css"]) copy("../tokens/src/" + file, "tokens/" + file);
copy("../../tsconfig.strict.json", "tsconfig.strict.json");
copy("../ui/scripts/style-selectors.mjs", "styles.js");
copy("src/styles.d.ts", "styles.d.ts");

// First-party pages and offline reports need self-contained styles without preflight.
const sheet = name => readFileSync("../ui/src/" + name + ".css", "utf8");
const font = readFileSync("../ui/src/fonts/elide-icons.woff2", "base64");
const icons = sheet("icons").replaceAll("./fonts/elide-icons.woff2", "data:font/woff2;base64," + font);
const components = sheet("component-styles");
const code = sheet("code-surface");
const reports = [
  sheet("container-layouts"), sheet("overlay-motion"), sheet("native-anchor"), code,
  sheet("coverage"), sheet("selection"), icons, sheet("navigation"), components,
];
writeFileSync("dist/reports.css", reports.join("\n"));

function styles(names) {
  const classes = names.flatMap(name => Object.values(componentClasses[name]));
  const root = postcss.parse(components);
  pruneComponentStyles(root, classes);
  // Tailwind must also see the utilities that remain outside the generated rules.
  return '@source inline("' + classes.join(" ") + '");\n' + root;
}
writeFileSync("dist/button.css", styles(["button"]));
const controls = styles([
  "codeBlock", "codeLines", "codeSample", "codeSurface", "codeSurfaceActions",
  "codeSurfaceStyles", "codeToken", "copyButton", "terminal", "terminalRecording",
]);
writeFileSync("dist/code.css", [code, icons, controls].join("\n"));
