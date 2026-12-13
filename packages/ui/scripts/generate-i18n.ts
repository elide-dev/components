import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { supportedLocales } from "../src/i18n/locales";

const write = process.argv.includes("--write");
for (const locale of supportedLocales) {
  const base = fileURLToPath(new URL(`../src/i18n/locales/${locale}`, import.meta.url));
  const source = JSON.parse(readFileSync(`${base}.json`, "utf8"));
  let generated = `// Generated from ${locale}.json. Run bun run i18n:generate; do not edit.\n`;
  if (locale === "en") {
    // Allow code-only imports to drop unrelated English defaults without a provider.
    const { codeBlock, codeSample, terminal, ...rest } = source;
    generated += `export const codeMessages = ${JSON.stringify({ codeBlock, codeSample, terminal }, null, 2)} as const;\n`;
    generated += `const messages = /* @__PURE__ */ Object.assign({}, codeMessages, ${JSON.stringify(rest, null, 2)} as const);\n`;
  } else {
    generated += 'import type { Messages } from "../messages";\n';
    generated += `const messages: Messages = ${JSON.stringify(source, null, 2)};\n`;
  }
  generated += "export default messages;\n";
  const target = `${base}.ts`;
  if (write) writeFileSync(target, generated);
  else if (readFileSync(target, "utf8") !== generated) throw new Error(`${locale}: generated catalog is stale; run bun run i18n:generate`);
}
