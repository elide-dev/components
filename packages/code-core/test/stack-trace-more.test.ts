import { describe, expect, test } from "bun:test";
import { detectTraceLanguage, exceptionLines, parseStackTrace, remapTrace, traceText, type SourceMapV3 } from "../src/stack-trace.ts";

const ruby = `/repo/app/models/user.rb:12:in 'User#full_name': undefined method 'first' for nil (NoMethodError)
\tfrom /repo/app/models/user.rb:30:in 'block in User#display'
\tfrom /home/ci/.gem/ruby/3.4.0/gems/activesupport-7.2.0/lib/active_support/callbacks.rb:110:in 'ActiveSupport::Callbacks#run_callbacks'
\tfrom /usr/lib/ruby/3.4.0/set.rb:511:in 'Set#each'
\tfrom <internal:kernel>:187:in 'Kernel#loop'
\tfrom bin/rails:4:in '<main>'
/repo/app/models/name.rb:3:in 'Name.parse': blank name (ArgumentError)
\tfrom /repo/app/models/user.rb:11:in 'User#full_name'`;

const legacyRuby = `app.rb:2:in \`inner': boom (RuntimeError)
\tfrom app.rb:5:in \`outer'
\tfrom app.rb:8:in \`<main>'`;

const group = `  + Exception Group Traceback (most recent call last):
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
    | Exception Group Traceback (most recent call last):
    |   File "/repo/app/jobs.py", line 18, in save
    | ExceptionGroup: retries (1 sub-exception)
    +-+---------------- 1 ----------------
      | TimeoutError: database did not answer
      +------------------------------------`;

const aggregate = `AggregateError: All promises were rejected
    at Promise.any (/repo/src/fetch.ts:9:18) {
  [errors]: [
    Error: mirror one is down
        at fetchOne (/repo/src/fetch.ts:3:9),
    TypeError: fetch failed
        at fetchTwo (/repo/src/fetch.ts:6:9)
  ]
}`;

describe("Ruby", () => {
  test("reads the exception, its frames and causes, in both quote styles", () => {
    expect(detectTraceLanguage(ruby)).toBe("ruby");
    expect(detectTraceLanguage(legacyRuby)).toBe("ruby");
    const trace = parseStackTrace(ruby, { appPrefixes: ["/repo"] });
    expect(trace.order).toBe("newest-first");
    const [error, cause] = trace.exceptions;
    expect(error).toMatchObject({ type: "NoMethodError", message: "undefined method 'first' for nil" });
    expect(cause).toMatchObject({ type: "ArgumentError", message: "blank name", relation: "cause" });
    expect(error!.frames.map(frame => [frame.scope, frame.owner, frame.separator, frame.fn, frame.origin, frame.language])).toEqual([
      [undefined, "User", "#", "full_name", "app", "ruby"],
      ["block in", "User", "#", "display", "app", "ruby"],
      [undefined, "ActiveSupport::Callbacks", "#", "run_callbacks", "library", "ruby"],
      [undefined, "Set", "#", "each", "runtime", "ruby"],
      [undefined, "Kernel", "#", "loop", "runtime", "ruby"],
      [undefined, undefined, undefined, "<main>", "app", "ruby"],
    ]);
    expect(cause!.frames[0]).toMatchObject({ owner: "Name", fn: "parse", file: "/repo/app/models/name.rb", line: 3 });
    expect(parseStackTrace(legacyRuby).exceptions[0]!.frames.map(frame => frame.fn)).toEqual(["inner", "outer", "<main>"]);
  });

  test("copies exactly", () => {
    const trace = parseStackTrace(ruby);
    expect(traceText(trace, trace.exceptions.flatMap(exceptionLines))).toBe(ruby);
  });
});

describe("Python exception groups", () => {
  test("lists the group, then each member, including nested groups", () => {
    expect(detectTraceLanguage(group)).toBe("python");
    const trace = parseStackTrace(group, { appPrefixes: ["/repo"] });
    expect(trace.exceptions.map(exception => [exception.type, exception.message, exception.relation])).toEqual([
      ["ExceptionGroup", "2 jobs failed (2 sub-exceptions)", undefined],
      ["IndexError", "list index out of range", "member"],
      ["ExceptionGroup", "retries (1 sub-exception)", "member"],
      ["TimeoutError", "database did not answer", "member"],
    ]);
    const member = trace.exceptions[1]!.frames[0]!;
    expect(member).toMatchObject({ fn: "fetch", line: 14, source: "return rows[0]", mark: [7, 14] });
  });

  test("copies exactly", () => {
    const trace = parseStackTrace(group);
    expect(traceText(trace, trace.exceptions.flatMap(exceptionLines))).toBe(group);
  });
});

describe("AggregateError", () => {
  test("lists the errors it collects as members", () => {
    const trace = parseStackTrace(aggregate, { appPrefixes: ["/repo"] });
    expect(trace.exceptions.map(exception => [exception.type, exception.relation, exception.frames.map(frame => frame.fn)])).toEqual([
      ["AggregateError", undefined, ["any"]],
      ["Error", "member", ["fetchOne"]],
      ["TypeError", "member", ["fetchTwo"]],
    ]);
    expect(traceText(trace, trace.exceptions.flatMap(exceptionLines))).toBe(aggregate);
  });
});

describe("source maps", () => {
  // Generated line 2, column 5 onwards maps to src/app.ts line 10, column 3, named `start`.
  const map: SourceMapV3 = { version: 3, sources: ["../src/app.ts"], names: ["start"], mappings: "AAAA;IASEA" };
  const text = `Error: boom
    at start (/repo/dist/app.js:2:7)
    at run (/repo/node_modules/runner/index.js:4:1)`;

  test("moves frames to the original source and rewrites the copy to match", () => {
    const trace = remapTrace(parseStackTrace(text), { "/repo/dist/app.js": map }, { appPrefixes: ["/repo/src"] });
    const frame = trace.exceptions[0]!.frames[0]!;
    expect(frame).toMatchObject({ file: "/repo/src/app.ts", line: 10, column: 3, language: "ts", origin: "app", generated: { file: "/repo/dist/app.js", line: 2, column: 7 } });
    expect(trace.exceptions[0]!.frames[1]!.file).toBe("/repo/node_modules/runner/index.js");
    expect(trace.raw.split("\n")[1]).toBe("    at start (/repo/src/app.ts:10:3)");
  });

  test("leaves a trace without maps untouched", () => {
    const trace = parseStackTrace(text);
    expect(remapTrace(trace, {})).toBe(trace);
  });
});

describe("Kotlin backquoted test names", () => {
  test("keep a frame whose method name has spaces", () => {
    const { exceptions: [exception] } = parseStackTrace([
      "org.opentest4j.AssertionFailedError: expected: <1235> but was: <1234.5>",
      "\tat org.junit.jupiter.api.Assertions.assertEquals(Assertions.java:1145)",
      "\tat com.acme.billing.InvoiceTest.rounds to cents(InvoiceTest.kt:93)",
      "\tat com.acme.billing.Money.rounded(Money.kt:47)",
    ].join("\n"));
    expect(exception!.frames.map(frame => frame.fn)).toEqual(["assertEquals", "rounds to cents", "rounded"]);
  });
});
