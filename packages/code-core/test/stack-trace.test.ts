import { describe, expect, test } from "bun:test";
import { detectTraceLanguage, frameRuns, parseStackTrace, exceptionLines, splitQualified, traceFromElide, traceLanguages, traceText } from "../src/stack-trace.ts";

const node = `TypeError: Cannot read properties of undefined (reading 'postMessage')
    at Pool.spawn (file:///repo/src/worker/pool.ts:31:12)
    at new Pool (/repo/src/worker/pool.ts:18:10)
    at async startWorkers (/repo/src/worker/pool.test.ts:9:5)
    at Object.<anonymous> (/repo/node_modules/vitest/dist/runner.js:120:3)
    at process.processTicksAndRejections (node:internal/process/task_queues:95:5)
    at /repo/src/worker/boot.ts:4:1 {
  [cause]: Error: worker script failed to load
      at load (/repo/src/worker/script.ts:44:9)
}`;

const bun = `29 |   spawn() {
30 |     const worker = this.workers[this.next]
31 |     worker.postMessage({ kind: "start" })
                ^
TypeError: undefined is not an object (evaluating 'worker.postMessage')
      at spawn (/repo/src/worker/pool.ts:31:12)
      at <anonymous> (/repo/src/worker/pool.test.ts:9:5)
      at native`;

const gecko = `spawn@http://localhost:5173/src/worker/pool.ts:31:12
@http://localhost:5173/src/main.ts:4:1`;

const python = `Traceback (most recent call last):
  File "/repo/app/table.py", line 21, in lookup
    return table[name.lower()]
           ~~~~~^^^^^^^^^^^^^^
KeyError: 'util'

The above exception was the direct cause of the following exception:

Traceback (most recent call last):
  File "/repo/app/resolve.py", line 88, in resolve
    return lookup(table, name)
  File "/usr/lib/python3.12/functools.py", line 909, in wrapper
    return dispatch(args[0].__class__)(*args, **kw)
  File "/repo/.venv/lib/python3.12/site-packages/attr/_make.py", line 12, in call
    return fn()
app.errors.ResolveError: could not resolve 'util'`;

const jvm = `Exception in thread "main" java.lang.IllegalStateException: Registry is closed
\tat org.example.kgeo.Registry.lookup(Registry.kt:42)
\tat org.example.kgeo.Shapes$parse$1.invokeSuspend(Shapes.kt:17)
\tat kotlinx.coroutines.DispatchedTask.run(DispatchedTask.kt:108)
\tat java.base/java.lang.Thread.run(Thread.java:1583)
\tat jdk.internal.reflect.GeneratedMethodAccessor1.invoke(Unknown Source)
\tat org.junit.platform.engine.support.Node.execute(Node.java:81)
Caused by: java.io.IOException: Stream closed
\tat org.example.kgeo.io.Reader.next(Reader.kt:63)
\tat java.base/java.io.BufferedReader.readLine(Native Method)
\t... 12 more
\tSuppressed: java.lang.RuntimeException: close failed
\t\tat org.example.kgeo.io.Reader.close(Reader.kt:80)`;

describe("detectTraceLanguage", () => {
  test("recognises each runtime", () => {
    expect(detectTraceLanguage(node)).toBe("js");
    expect(detectTraceLanguage(bun)).toBe("js");
    expect(detectTraceLanguage(gecko)).toBe("js");
    expect(detectTraceLanguage(python)).toBe("python");
    expect(detectTraceLanguage(jvm)).toBe("jvm");
    expect(detectTraceLanguage("just a log line")).toBeNull();
  });
});

describe("JavaScript", () => {
  test("parses V8 frames, owners, constructors, async and causes", () => {
    const trace = parseStackTrace(node);
    expect(trace.parsed).toBe(true);
    expect(trace.order).toBe("newest-first");
    const [error, cause] = trace.exceptions;
    expect(error?.type).toBe("TypeError");
    expect(error?.message).toBe("Cannot read properties of undefined (reading 'postMessage')");
    expect(error?.frames[0]).toMatchObject({ owner: "Pool", fn: "spawn", file: "/repo/src/worker/pool.ts", line: 31, column: 12, origin: "app" });
    expect(error?.frames[1]).toMatchObject({ fn: "Pool", construct: true, line: 18 });
    expect(error?.frames[2]).toMatchObject({ fn: "startWorkers", async: true });
    expect(error?.frames[3]?.origin).toBe("library");
    expect(error?.frames[4]?.origin).toBe("runtime");
    expect(error?.frames[5]).toMatchObject({ file: "/repo/src/worker/boot.ts", line: 4, origin: "app" });
    expect(cause).toMatchObject({ type: "Error", message: "worker script failed to load", relation: "cause" });
    expect(cause?.frames[0]).toMatchObject({ fn: "load", line: 44 });
  });

  test("skips Bun's source excerpt and keeps native frames as runtime", () => {
    const [error] = parseStackTrace(bun).exceptions;
    expect(error?.type).toBe("TypeError");
    expect(error?.frames.map(frame => frame.origin)).toEqual(["app", "app", "runtime"]);
    expect(error?.frames[1]?.fn).toBe("<anonymous>");
  });

  test("parses SpiderMonkey and JavaScriptCore frames", () => {
    const [error] = parseStackTrace(gecko).exceptions;
    expect(error?.frames).toHaveLength(2);
    expect(error?.frames[0]).toMatchObject({ fn: "spawn", line: 31, column: 12 });
    expect(error?.frames[1]?.fn).toBeUndefined();
  });
});

describe("Python", () => {
  test("orders the chain outermost first and keeps frames oldest first", () => {
    const trace = parseStackTrace(python);
    expect(trace.order).toBe("oldest-first");
    const [outer, root] = trace.exceptions;
    expect(outer).toMatchObject({ type: "app.errors.ResolveError", message: "could not resolve 'util'" });
    expect(outer?.relation).toBeUndefined();
    expect(root).toMatchObject({ type: "KeyError", message: "'util'", relation: "cause" });
    expect(outer?.frames.map(frame => frame.origin)).toEqual(["app", "runtime", "library"]);
  });

  test("keeps source lines and turns carets into a marked range", () => {
    const [, root] = parseStackTrace(python).exceptions;
    const frame = root?.frames[0];
    expect(frame).toMatchObject({ fn: "lookup", file: "/repo/app/table.py", line: 21, source: "return table[name.lower()]" });
    expect(frame?.mark).toEqual([7, 26]);
    expect(frame?.source?.slice(...frame.mark!)).toBe("table[name.lower()]");
  });

  test("names exceptions raised while handling another", () => {
    const text = `Traceback (most recent call last):
  File "a.py", line 1, in <module>
ValueError: bad

During handling of the above exception, another exception occurred:

Traceback (most recent call last):
  File "a.py", line 3, in <module>
RuntimeError`;
    const [outer, inner] = parseStackTrace(text).exceptions;
    expect(outer?.type).toBe("RuntimeError");
    expect(outer?.message).toBeUndefined();
    expect(inner).toMatchObject({ type: "ValueError", relation: "context" });
  });
});

describe("JVM", () => {
  test("parses frames, module prefixes, causes, suppressed and omitted frames", () => {
    const trace = parseStackTrace(jvm);
    const [error, cause, suppressed] = trace.exceptions;
    expect(error).toMatchObject({ type: "java.lang.IllegalStateException", message: "Registry is closed" });
    expect(error?.frames[0]).toMatchObject({ owner: "org.example.kgeo.Registry", fn: "lookup", file: "Registry.kt", line: 42, origin: "app" });
    expect(error?.frames[3]).toMatchObject({ owner: "java.lang.Thread", fn: "run", origin: "runtime" });
    expect(error?.frames.map(frame => frame.origin)).toEqual(["app", "runtime", "runtime", "runtime", "runtime", "library"]);
    expect(cause).toMatchObject({ type: "java.io.IOException", relation: "cause", omitted: 12 });
    expect(cause?.frames[1]).toMatchObject({ fn: "readLine", origin: "runtime" });
    expect(cause?.frames[1]?.file).toBeUndefined();
    expect(suppressed).toMatchObject({ type: "java.lang.RuntimeException", relation: "suppressed" });
  });

  test("treats configured prefixes as the user's code", () => {
    const trace = parseStackTrace(jvm, { appPrefixes: ["kotlinx.coroutines"] });
    expect(trace.exceptions[0]?.frames[2]?.origin).toBe("app");
  });
});

describe("frameRuns", () => {
  test("groups the user's frames and folds the rest", () => {
    const [error] = parseStackTrace(node).exceptions;
    const runs = frameRuns(error?.frames ?? []);
    expect(runs.map(run => [run.origin, run.frames.length])).toEqual([["app", 3], ["library", 2], ["app", 1]]);
  });
});

test("unrecognised text stays raw", () => {
  const trace = parseStackTrace("Segmentation fault (core dumped)");
  expect(trace).toMatchObject({ parsed: false, language: null, exceptions: [] });
});

test("splitQualified shades qualifiers back", () => {
  expect(splitQualified("java.io.IOException")).toEqual(["java.io.", "IOException"]);
  expect(splitQualified("app.errors.ResolveError")).toEqual(["app.errors.", "ResolveError"]);
  expect(splitQualified("src/worker/pool.ts")).toEqual(["src/worker/", "pool.ts"]);
  expect(splitQualified("Geo::Shape")).toEqual(["Geo::", "Shape"]);
  expect(splitQualified("TypeError")).toEqual(["", "TypeError"]);
});

describe("Elide", () => {
  const esc = "\u001b"
  const polyglot = [
    "TypeError: Cannot read property 'rows' of None",
    `${esc}[2m╭─${esc}[0m [${esc}[33mts${esc}[0m] loadReport   ${esc}]8;;file:///repo/src/report.ts${esc}\\src/report.ts${esc}]8;;${esc}\\:12:9-31`,
    "│─ [py] fetch_rows   app/db.py:44",
    "│─ [kt] Store.query   src/main/kotlin/Store.kt:88",
    "│─ dev.elide.runtime.core.GuestBridge.invoke   GuestBridge.kt:210",
    "│─ [js] <anonymous>   node_modules/vitest/dist/runner.js:120:3",
  ].join("\n")

  test("detects the tree form and labels each frame's language", () => {
    expect(detectTraceLanguage(polyglot)).toBe("elide")
    const trace = parseStackTrace(polyglot)
    const [error] = trace.exceptions
    expect(error).toMatchObject({ type: "TypeError", message: "Cannot read property 'rows' of None" })
    expect(error?.frames.map(frame => [frame.language, frame.fn, frame.origin])).toEqual([
      ["ts", "loadReport", "app"],
      ["python", "fetch_rows", "app"],
      ["kotlin", "Store.query", "app"],
      ["kotlin", "invoke", "runtime"],
      ["js", "<anonymous>", "library"],
    ])
    expect(error?.frames[0]).toMatchObject({ file: "src/report.ts", line: 12, column: 9, endColumn: 31 })
    expect(error?.frames[3]).toMatchObject({ host: true, owner: "dev.elide.runtime.core.GuestBridge", file: "GuestBridge.kt", line: 210 })
    expect(traceLanguages(trace)).toEqual(["ts", "python", "kotlin", "js"])
  })

  test("builds a trace from the structured exception with its cause chain", () => {
    const trace = traceFromElide({
      message: "ValueError: no rows",
      language: "python",
      stack: [
        { function: "fetch_rows", file: "app/db.py", line: 44, isGuest: true, language: "python" },
        { function: "loadReport", file: "src/report.ts", line: 12, isGuest: true, language: "typescript" },
        { function: "dev.elide.runtime.core.GuestBridge.invoke", file: "GuestBridge.kt", line: 210, isGuest: false },
      ],
      causedBy: { message: "java.sql.SQLException: closed", stack: [{ function: "Store.query", file: "Store.kt", line: 88, isGuest: true, language: "kotlin" }] },
    })
    const [error, cause] = trace.exceptions
    expect(error).toMatchObject({ type: "ValueError", message: "no rows" })
    expect(error?.frames.map(frame => [frame.language, frame.origin])).toEqual([["python", "app"], ["ts", "app"], ["kotlin", "runtime"]])
    expect(cause).toMatchObject({ type: "java.sql.SQLException", relation: "cause" })
    expect(trace.raw.split("\n")[1]).toBe("╭─ [py] fetch_rows  app/db.py:44")
  })

  test("labels single-language frames from their files", () => {
    const [error] = parseStackTrace("Error: x\n    at a (/repo/src/a.ts:1:1)\n    at b (/repo/src/b.js:2:2)").exceptions
    expect(error?.frames.map(frame => frame.language)).toEqual(["ts", "js"])
    const [jvm] = parseStackTrace("java.lang.Error: x\n\tat a.B.c(B.java:1)\n\tat a.C.d(C.kt:2)").exceptions
    expect(jvm?.frames.map(frame => frame.language)).toEqual(["java", "kotlin"])
  })
})

describe("copying", () => {
  const all = (trace: ReturnType<typeof parseStackTrace>) => trace.exceptions.flatMap(exceptionLines)
  test.each([["node", node], ["bun", bun], ["python", python], ["jvm", jvm]])("every line of a %s trace is owned, so a copy reproduces it", (_, text) => {
    const trace = parseStackTrace(text)
    expect(traceText(trace, all(trace))).toBe(text)
  })

  test("a partial selection copies whole original lines in the runtime's order", () => {
    const trace = parseStackTrace(python)
    const [outer, root] = trace.exceptions
    // Shown outermost first, the outer headline sits above the root cause's frame; the copy follows Python's own order.
    const frame = root!.frames[0]!.lines!
    const lines = [outer!.lines!.at(-1)!, ...Array.from({ length: frame[1] - frame[0] }, (_, n) => frame[0] + n)]
    expect(traceText(trace, lines)).toBe([
      '  File "/repo/app/table.py", line 21, in lookup',
      "    return table[name.lower()]",
      "           ~~~~~^^^^^^^^^^^^^^",
      "app.errors.ResolveError: could not resolve 'util'",
    ].join("\n"))
  })

  test("the structured form produces matching raw lines", () => {
    const trace = traceFromElide({ message: "Error: two\nlines", stack: [{ function: "f", file: "a.ts", line: 1, isGuest: true, language: "typescript" }] })
    expect(traceText(trace, all(trace))).toBe("Error: two\nlines\n╭─ [ts] f  a.ts:1")
  })
})
