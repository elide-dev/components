import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const json = path => JSON.parse(readFileSync(path, "utf8"));
const gitFiles = (...patterns) => execFileSync("git", ["ls-files", "-z", "--", ...patterns],
  { encoding: "utf8" }).split("\0").filter(Boolean);
const { compilerOptions: required } = json("tsconfig.strict.json");
for (const option of ["strict", "noUncheckedIndexedAccess", "exactOptionalPropertyTypes", "noImplicitOverride",
  "noImplicitReturns", "noPropertyAccessFromIndexSignature", "noFallthroughCasesInSwitch", "noUnusedLocals",
  "noUnusedParameters", "noUncheckedSideEffectImports", "noEmitOnError"]) {
  assert.equal(required[option], true, "Missing strict option " + option);
}
const strictOptions = [
  "noImplicitAny", "noImplicitThis", "strictNullChecks", "strictFunctionTypes", "strictBindCallApply",
  "strictPropertyInitialization", "strictBuiltinIteratorReturn", "useUnknownInCatchVariables", "alwaysStrict",
];
for (const file of gitFiles("apps/*/package.json", "packages/*/package.json")) {
  const dir = file.slice(0, -"/package.json".length);
  if (dir.split("/").length !== 2) continue;
  const project = join(dir, existsSync(join(dir, "tsconfig.test.json")) ? "tsconfig.test.json" : "tsconfig.json");
  const { compilerOptions, files } = JSON.parse(execFileSync("node_modules/.bin/tsc",
    ["--showConfig", "--project", project], { encoding: "utf8" }));
  for (const [option, value] of Object.entries(required)) {
    assert.equal(compilerOptions[option], value, project + " overrides " + option);
  }
  for (const option of strictOptions) {
    assert.notEqual(compilerOptions[option], false, project + " disables " + option);
  }
  const lint = json(file).scripts.lint;
  assert.ok(!compilerOptions.noCheck && /\btsc\b/.test(lint), project + " must typecheck during lint");
  if (project.endsWith("tsconfig.test.json")) assert.ok(lint.includes("tsconfig.test.json"), "Tests omitted by " + file);
  const included = new Set(files.map(path => resolve(dir, path)));
  for (const source of gitFiles(dir + "/src", dir + "/test", dir + "/stories", dir + "/playground")) {
    if (/\.tsx?$/.test(source)) assert.ok(included.has(resolve(source)), project + " excludes " + source);
  }
}
