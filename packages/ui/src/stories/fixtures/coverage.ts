export { compilerFiles } from "@elide-dev/code-core/fixtures/reports";

/** A compiler with nested folders, a near-untested worker, and files with nothing to measure. */
export const compilerProject = [
  { path: "src/parser/lexer.ts", covered: 188, total: 196 },
  { path: "src/parser/grammar.ts", covered: 402, total: 431 },
  { path: "src/parser/recover.ts", covered: 61, total: 94 },
  { path: "src/resolve/scope.ts", covered: 141, total: 152 },
  { path: "src/resolve/imports.ts", covered: 77, total: 118 },
  { path: "src/resolve/cache.ts", covered: 40, total: 40 },
  { path: "src/emit/js.ts", covered: 233, total: 268 },
  { path: "src/emit/sourcemap.ts", covered: 58, total: 71 },
  { path: "src/diagnostics.ts", covered: 88, total: 92 },
  { path: "worker/pool.ts", covered: 8, total: 90 },
  { path: "worker/init.ts", covered: 0, total: 14 },
  { path: "worker/channel.ts", covered: 21, total: 38 },
  { path: "cli/main.ts", covered: 44, total: 61 },
  { path: "cli/flags.ts", covered: 30, total: 31 },
  { path: "types.d.ts", covered: 0, total: 0 },
  { path: "generated.ts", covered: null, total: null },
];
