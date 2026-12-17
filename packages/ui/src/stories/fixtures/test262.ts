import type { TestObservation } from "../../components/failure-inspector";
import type { TestResult } from "../../components/test-grid";

export const suite = "de8e621cdba4f40cff3cf244e6cfb8cb48746b4a";
export const build = "1.6.0+6e718933f";
export const digest = "4cbcae6c33a8b98c3c3ba5241fc17c8e61a74ab2b92e83320d78cd0bc5181738";
export const report = "https://github.com/elide-dev/testsuite/blob/d7ee3dea97f9896a8727e844db0cfe226515ee8e/reports/1.6.0%2B6e718933f/4cbcae6c33a8/test262/test262.md";
export const labels = { back: "Back to results", expected: "Expected", actual: "Actual", attempts: "Attempts" };

const outcomes = { pass: "passed", fail: "failed", skip: "skipped", error: "errored" } as const;
type Entry = [string, keyof typeof outcomes, string | null];

export function resultOf([id, status, message]: Entry): TestResult {
  const separator = id.lastIndexOf(".js ") + 3;
  const label = id.slice(status === "fail" ? id.lastIndexOf("/") + 1 : 0, separator);
  const detail = id.slice(separator + 1);
  return { id, label, detail, outcome: outcomes[status], ...(message === null ? {} : { group: message }) };
}

// See scripts/test262-fixture.mjs. Avoid serializing the entire dataset as story args.
async function loadResults() {
  const file = await fetch(new URL("./test262.bin", import.meta.url));
  if (!file.ok || !file.body) throw new Error("Missing Test262 fixture");
  const rows: Entry[] = await new Response(file.body.pipeThrough(new DecompressionStream("gzip"))).json();
  return rows.map(resultOf);
}

let cached: Promise<TestResult[]> | undefined;
export function results() {
  return cached ??= loadResults();
}

// Minimal pinned assertion excerpts from tc39/test262. See test262-LICENSE.txt.
// Copyright (C) 2018 Leo Balter. All rights reserved.
const own = "default-property-not-set-own.js";
const locations = new Map([
  [own, { line: 31, expected: "false", actual: "true",
    code: "    assert.sameValue(Object.prototype.hasOwnProperty.call(ns, 'default'), false);" }],
  ...["await", "promise-then"].map((prefix, i) => [`${prefix}-ns-delete-non-exported-no-strict.js`, {
    line: i === 0 ? 88 : 87, expected: "true", actual: "false",
    code: "    assert(delete ns.default, 'delete: default');",
  }] as const),
]);

export function observe(result: TestResult, version = build, image = digest): TestObservation {
  const path = result.id.split(" ")[0]!;
  const file = path.slice(path.lastIndexOf("/") + 1);
  const location = path.startsWith("test/language/expressions/dynamic-import/namespace/") ? locations.get(file) : undefined;
  const failed = result.outcome === "failed";
  return {
    runId: `${image}/${suite}`, runLabel: `${version} · ${image.slice(0, 12)}`,
    result,
    original: { id: "recorded", label: "Original", log: result.group,
      expected: failed ? location?.expected : undefined, actual: failed ? location?.actual : undefined },
    sourceHref: `https://github.com/tc39/test262/blob/${suite}/${path}${location ? `#L${location.line}` : ""}`,
    source: location && {
      path, revision: suite.slice(0, 12), code: location.code, lang: "js", startLine: location.line,
      activeId: "assertion",
      marks: [{ id: "assertion", start: location.line, end: location.line, label: "Assertion",
        severity: failed ? "warning" : undefined }],
    },
  };
}
