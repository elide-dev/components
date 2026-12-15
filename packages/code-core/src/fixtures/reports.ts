import type { TestResult } from "../test-report.js";

export const compilerFiles = [
  { path: "parser.ts", covered: 96, total: 100 },
  { path: "resolve.ts", covered: 63, total: 75 },
  { path: "cache.ts", covered: 25, total: 25 },
];

export const compilerCases: TestResult[] = [
  { id: "relative", label: "resolves relative imports", outcome: "passed", detail: "14 ms" },
  { id: "local", label: "prefers local modules", outcome: "failed", detail: "28 ms" },
  { id: "comments", label: "ignores comments", outcome: "passed", detail: "6 ms" },
  { id: "cached", label: "reuses cached results", outcome: "passed", detail: "9 ms" },
];

export const modeCases: TestResult[] = [
  { ...compilerCases[1]!, id: "local:strict", detail: "strict" },
  { ...compilerCases[1]!, id: "local:default", detail: "default" },
  compilerCases[0]!,
];
