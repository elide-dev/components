import type { TestCase } from "@elide-dev/code-core/test-report";
import type { ElideExceptionSummary } from "@elide-dev/code-core/stack-trace";

export const nodeTrace = `TypeError: Cannot read properties of undefined (reading 'postMessage')
    at Pool.spawn (/repo/src/worker/pool.ts:31:12)
    at new Pool (/repo/src/worker/pool.ts:18:10)
    at startWorkers (/repo/src/worker/pool.test.ts:9:5)
    at Object.<anonymous> (/repo/node_modules/vitest/dist/runner.js:120:3)
    at process.processTicksAndRejections (node:internal/process/task_queues:95:5) {
  [cause]: Error: worker script failed to load
      at load (/repo/src/worker/script.ts:44:9)
      at readFile (node:internal/fs/promises:1031:3)
}`;

export const pythonTrace = `Traceback (most recent call last):
  File "/repo/app/table.py", line 21, in lookup
    return table[name.lower()]
           ~~~~~^^^^^^^^^^^^^^
KeyError: 'util'

The above exception was the direct cause of the following exception:

Traceback (most recent call last):
  File "/repo/tests/test_resolve.py", line 14, in test_aliases
    resolve(table, "util")
  File "/repo/app/resolve.py", line 88, in resolve
    return lookup(table, name)
  File "/usr/lib/python3.12/functools.py", line 909, in wrapper
    return dispatch(args[0].__class__)(*args, **kw)
  File "/repo/.venv/lib/python3.12/site-packages/attr/_make.py", line 12, in call
    return fn()
app.errors.ResolveError: could not resolve 'util'`;

export const kotlinTrace = `java.lang.IllegalStateException: Registry is closed
\tat org.example.kgeo.Registry.lookup(Registry.kt:42)
\tat org.example.kgeo.Shapes.parse(Shapes.kt:17)
\tat kotlinx.coroutines.DispatchedTask.run(DispatchedTask.kt:108)
\tat java.base/java.lang.Thread.run(Thread.java:1583)
Caused by: java.io.IOException: Stream closed
\tat org.example.kgeo.io.Reader.next(Reader.kt:63)
\t... 12 more
\tSuppressed: java.lang.RuntimeException: close failed
\t\tat org.example.kgeo.io.Reader.close(Reader.kt:80)`;

/** One request through TypeScript, Python and Kotlin, as Elide reports it. */
export const polyglotException: ElideExceptionSummary = {
  message: "TypeError: Cannot read property 'rows' of None",
  language: "python",
  stack: [
    { function: "loadReport", file: "src/report.ts", line: 12, isGuest: true, language: "typescript" },
    { function: "renderSummary", file: "src/summary.ts", line: 40, isGuest: true, language: "typescript" },
    { function: "fetch_rows", file: "app/db.py", line: 44, isGuest: true, language: "python" },
    { function: "Store.query", file: "src/main/kotlin/Store.kt", line: 88, isGuest: true, language: "kotlin" },
    { function: "dev.elide.runtime.core.GuestBridge.invoke", file: "GuestBridge.kt", line: 210, isGuest: false },
    { function: "<anonymous>", file: "node_modules/vitest/dist/runner.js", line: 120, isGuest: true, language: "javascript" },
  ],
};

export const polyglotText = [
  "TypeError: Cannot read property 'rows' of None",
  "╭─ [ts] loadReport   src/report.ts:12:9-31",
  "│─ [ts] renderSummary   src/summary.ts:40:3",
  "│─ [py] fetch_rows   app/db.py:44",
  "│─ [kt] Store.query   src/main/kotlin/Store.kt:88",
  "│─ dev.elide.runtime.core.GuestBridge.invoke   GuestBridge.kt:210",
  "│─ [js] <anonymous>   node_modules/vitest/dist/runner.js:120:3",
].join("\n");

type Plan = [name: string, durationMs: number, outcome?: TestCase["outcome"]];
const files: [file: string, suite: string, tests: Plan[]][] = [
  ["src/parser/grammar.test.ts", "grammar", [["parses nested generics", 3.1], ["recovers from a missing brace", 4.0, "failed"], ["keeps comments attached", 1.2], ["handles unicode identifiers", 0.9], ["rejects reserved words", 0.7]]],
  ["src/resolve/imports.test.ts", "imports", [["resolves relative imports", 14], ["prefers local modules", 28, "failed"], ["falls back to node_modules", 11], ["caches lookups", 2.2]]],
  ["src/worker/pool.test.ts", "pool", [["starts the configured number of workers", 212, "errored"], ["drains on shutdown", 96], ["retries a crashed worker", 0, "skipped"]]],
  ["src/emit/js.test.ts", "js", [["emits ES2022", 8.4], ["keeps source positions", 6.1], ["strips types", 5.5], ["inlines constants", 3.3], ["dedupes helpers", 2.9], ["handles top-level await", 4.8]]],
  ["src/cli/flags.test.ts", "flags", [["parses --watch", 1.1], ["rejects unknown flags", 0.8], ["--help prints usage", 0, "skipped"]]],
];

const failures: Record<string, TestCase["failure"]> = {
  "recovers from a missing brace": {
    type: "AssertionError", message: "expect(received).toEqual(expected)",
    expected: '{ kind: "Block", recovered: true, errors: 1 }', actual: '{ kind: "Block", recovered: false, errors: 1 }',
    trace: "AssertionError: expect(received).toEqual(expected)\n    at <anonymous> (/repo/src/parser/grammar.test.ts:48:22)",
    file: "src/parser/grammar.test.ts", line: 48,
  },
  "prefers local modules": {
    type: "AssertionError", message: "expect(received).toBe(expected)",
    expected: '"./lib/util.ts"', actual: '"node_modules/util/index.js"',
    trace: "AssertionError: expect(received).toBe(expected)\n    at <anonymous> (/repo/src/resolve/imports.test.ts:112:5)",
    file: "src/resolve/imports.test.ts", line: 112,
  },
  "starts the configured number of workers": {
    type: "TypeError", message: "Cannot read properties of undefined (reading 'postMessage')", trace: nodeTrace,
    file: "src/worker/pool.ts", line: 31,
  },
};

/** The finished run: 21 tests in five files, with start times so it can be replayed. */
export const finishedRun: TestCase[] = (() => {
  let at = 0;
  return files.flatMap(([file, suite, tests]) => tests.map(([name, durationMs, outcome = "passed"], index) => {
    const paced = outcome === "skipped" ? 0 : Math.max(40, durationMs * 3);
    const test: TestCase = {
      id: `${file}#${index}`, name, file, suite: [suite], outcome, durationMs,
      ...(outcome === "skipped" ? {} : { startMs: at }),
      ...(failures[name] ? { failure: failures[name] } : {}),
    };
    at += paced;
    return test;
  }));
})();

/** The same run part-way through: the first ten tests have finished and the eleventh is running. */
export const runningRun: TestCase[] = finishedRun.map((test, index) => {
  if (index < 10) return test;
  const { id, name, file, suite, startMs } = test;
  const queued: TestCase = { id, name, file, ...(suite ? { suite } : {}) };
  return index === 10 && startMs !== undefined ? { ...queued, startMs, running: true } : queued;
});

function without<K extends keyof TestCase>(test: TestCase, ...keys: K[]): TestCase {
  const copy: Partial<TestCase> = { ...test };
  for (const key of keys) delete copy[key];
  return copy as TestCase;
}

/** The same tests with every failure fixed. */
export const passingRun: TestCase[] = finishedRun.map(test => test.outcome === "skipped" ? test : { ...without(test, "failure"), outcome: "passed" });

/** The finished run from a tool that reports no start times, so it cannot be replayed. */
export const untimedRun: TestCase[] = finishedRun.map(test => without(test, "startMs"));

export const appPrefixes = ["/repo/src", "src/", "app/", "org.example"];

export const rubyTrace = `/repo/app/models/user.rb:12:in 'User#full_name': undefined method 'first' for nil (NoMethodError)
\tfrom /repo/app/models/user.rb:30:in 'block in User#display'
\tfrom /home/ci/.gem/ruby/3.4.0/gems/activesupport-7.2.0/lib/active_support/callbacks.rb:110:in 'ActiveSupport::Callbacks#run_callbacks'
\tfrom /usr/lib/ruby/3.4.0/set.rb:511:in 'Set#each'
\tfrom /repo/spec/models/user_spec.rb:8:in 'block (2 levels) in <top (required)>'
/repo/app/models/name.rb:3:in 'Name.parse': blank name (ArgumentError)
\tfrom /repo/app/models/user.rb:11:in 'User#full_name'`;

export const exceptionGroupTrace = `  + Exception Group Traceback (most recent call last):
  |   File "/repo/app/jobs.py", line 22, in run_all
  |     raise ExceptionGroup("2 jobs failed", errors)
  | ExceptionGroup: 2 jobs failed (2 sub-exceptions)
  +-+---------------- 1 ----------------
    | Traceback (most recent call last):
    |   File "/repo/app/jobs.py", line 14, in fetch
    |     return rows[0]
    |            ~~~~^^^
    | IndexError: list index out of range
    +---------------- 2 ----------------
    | Traceback (most recent call last):
    |   File "/repo/app/jobs.py", line 18, in save
    |     db.commit(timeout=2)
    |   File "/repo/.venv/lib/python3.12/site-packages/sqlalchemy/orm/session.py", line 1969, in commit
    |     trans.commit(_to_root=True)
    | TimeoutError: database did not answer
    +------------------------------------`;

export const aggregateTrace = `AggregateError: All promises were rejected
    at Promise.any (/repo/src/fetch.ts:9:18)
    at loadMirrors (/repo/src/fetch.ts:12:3) {
  [errors]: [
    Error: mirror one is down
        at fetchOne (/repo/src/fetch.ts:3:9),
    TypeError: fetch failed
        at fetchTwo (/repo/src/fetch.ts:6:9)
        at node:internal/deps/undici/undici:13510:13
  ]
}`;

/** A bundled trace and the map that leads it back to TypeScript. */
export const bundledTrace = `TypeError: Cannot read properties of null (reading 'rows')
    at renderSummary (/repo/dist/report.js:2:7)
    at loadReport (/repo/dist/report.js:3:3)
    at run (/repo/node_modules/runner/index.js:4:1)`;
export const bundledMaps: Record<string, string> = {
  "/repo/dist/report.js": JSON.stringify({ version: 3, sources: ["../src/report.ts"], names: [], mappings: "AAAA;IAwBI;EAMA" }),
};
