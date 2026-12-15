import { globSync, readFileSync } from "node:fs";
import { visitClasses } from "./style-selectors.mjs";

// Published documentation markup, shadow DOM and browser fixtures all have
// selectors consumed outside JSX. Type those names without renaming them.
export function workspaceStyles(emit) {
  const root = new URL("../../../", import.meta.url);
  const read = file => readFileSync(new URL(file, root), "utf8");
  function classes(file, sheets, hooks = []) {
    const names = new Set(hooks);
    for (const sheet of sheets) {
      visitClasses(file, sheet, name => { names.add(name); });
    }
    if (!names.size) return;
    const values = Object.fromEntries([...names].sort().map(name => [name, name]));
    emit("../../../" + file, `export const css = ${JSON.stringify(values, null, 2)} as const;
export type CssClass = keyof typeof css;
`);
  }
  classes("packages/apidocs/src/styles/classes.ts", [
    read("packages/apidocs/src/styles/apidocs.css"),
    read("packages/apidocs/src/astro/apidocs-astro.css"),
  ], [
    // Stable markup hooks for themes and client scripts without a default rule.
    "default-arg", "facts-unnamed", "guide", "guide-card-title", "guide-group",
    "guide-index", "guide-prev", "in-package", "nav-children-wrap", "nav-packages",
  ]);
  classes("apps/benchmark/src/classes.ts", ["style", "performance"].map(name => read("apps/benchmark/src/" + name + ".css")));
  for (const file of globSync(["packages/elements/src/*.ts", "packages/website/src/elements/*.ts"], { cwd: root })) {
    const source = read(file);
    const sheets = [...source.matchAll(/css`([^`]+)`/g)].map(match => match[1]);
    if (sheets.length) classes(file.replace(/\.ts$/, "-classes.ts"), sheets);
    if (/\s(?:class|part)=["']/.test(source)) throw Error(file + " must use typed Lit classes and parts");
  }
  for (const file of globSync("packages/apidocs/src/**/*.astro", { cwd: root })) {
    if (/\sclass=["']/.test(read(file))) throw Error(file + " must use the typed stylesheet");
  }
}

// Demos deliberately exercise the consumer's Tailwind escape hatch. Check
// literal utilities with the same compiler, keeping them out of published CSS.
export async function checkMarkup(compiler, known) {
  const { default: ts } = await import("@typescript/typescript6");
  const root = new URL("../../../", import.meta.url);
  const examples = new Map();
  const paths = [
    "packages/*/src/**/*.tsx",
    "apps/*/src/**/*.tsx",
    "apps/storybook/{.storybook,stories,playground}/**/*.tsx",
  ];
  for (const file of globSync(paths, { cwd: root })) {
    if (file.endsWith(".test.tsx")) continue;
    const text = readFileSync(new URL(file, root), "utf8");
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest);
    const example = file.includes("/stories/") || file.startsWith("apps/");
    function inspect(node) {
      if (ts.isJsxAttribute(node) && ["class", "className"].includes(node.name.getText(source))) {
        function check(value) {
          if (!value) return;
          if (ts.isJsxExpression(value)) return check(value.expression);
          if (ts.isConditionalExpression(value)) {
            check(value.whenTrue);
            check(value.whenFalse);
          }
          if (ts.isCallExpression(value) && ["cn", "mergeClassName"].includes(value.expression.getText(source))) {
            value.arguments.forEach(check);
          }
          if (ts.isBinaryExpression(value) && value.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
            check(value.right);
          }
          if (!ts.isStringLiteralLike(value) || !value.text.trim()) return;
          const line = source.getLineAndCharacterOfPosition(value.getStart(source)).line + 1;
          if (!example) throw Error(`${file}:${line} use a typed style slot for "${value.text}"`);
          for (const utility of value.text.trim().split(/\s+/)) {
            if (!known.has(utility) && !["group", "dark"].includes(utility)) examples.set(utility, file + ":" + line);
          }
        }
        check(node.initializer);
      }
      ts.forEachChild(node, inspect);
    }
    inspect(source);
  }
  const result = compiler.build([...examples.keys()]);
  visitClasses("examples.css", result, name => { examples.delete(name); });
  if (examples.size) throw Error("Unknown example utilities: " + JSON.stringify([...examples]));
}
