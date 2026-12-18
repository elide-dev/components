import { describe, expect, test } from "bun:test";
import { displayFileName, languageOfPath, languageOfTask, languageOfTool, mixesLanguages } from "../src/languages.ts";
import { formatJvmSourceName, jvmPackageName, jvmSourceName, jvmSourceNames, splitSourcePath } from "../src/source-path.ts";

describe("splitSourcePath", () => {
  test.each([
    ["src/main/java/com/acme/billing/Currency.java", ["src/main/java/", "com/acme/billing/", "Currency.java"]],
    ["src/test/kotlin/com/acme/InvoiceTest.kt", ["src/test/kotlin/", "com/acme/", "InvoiceTest.kt"]],
    ["src/http/h2/session.ts", ["src/", "http/h2/", "session.ts"]],
    ["packages/app/src/index.ts", ["packages/app/src/", "", "index.ts"]],
    ["tests/test_ingest.py", ["tests/", "", "test_ingest.py"]],
    ["acme/ingest/csv.py", ["", "acme/ingest/", "csv.py"]],
    ["Money.kt", ["", "", "Money.kt"]],
    ["./src/config.ts", ["./src/", "", "config.ts"]],
  ] as const)("%s", (path, parts) => {
    expect(splitSourcePath(path)).toEqual(parts);
    expect(splitSourcePath(path).join("")).toBe(path);
  });
});

describe("jvmSourceName", () => {
  test.each([
    ["src/main/java/com/acme/billing/Currency.java", "com.acme.billing.Currency"],
    ["src/test/kotlin/com/acme/InvoiceTest.kt", "com.acme.InvoiceTest"],
    ["packages/cli/src/main/kotlin/elide/tool/cli/Entry.kt", "elide.tool.cli.Entry"],
    ["src/main/scala/acme/Ledger.scala", "acme.Ledger"],
    ["src/main/java/Main.java", "Main"],
    ["src/main/java/com/acme/billing/package-info.java", "com.acme.billing.package-info.java"],
    ["src/main/java/module-info.java", "module-info.java"],
  ] as const)("%s", (path, name) => {
    expect(formatJvmSourceName(jvmSourceName(path)!)).toBe(name);
  });

  test("leaves everything else alone", () => {
    for (const path of ["src/http/server.ts", "acme/Money.kt", "build.gradle.kts", "src/main/resources/app.properties", "src/main/java/README.md"]) {
      expect(jvmSourceName(path)).toBeUndefined();
    }
  });

  test("takes the roots a report declares", () => {
    const options = { sourceRoots: ["app/sources/"] };
    expect(formatJvmSourceName(jvmSourceName("app/sources/com/acme/App.java", options)!)).toBe("com.acme.App");
    expect(jvmPackageName("app/sources/com/acme", options)).toBe("com.acme");
  });

  test("names folders as packages", () => {
    expect(jvmPackageName("src/main/java/com/acme/billing/")).toBe("com.acme.billing");
    expect(jvmPackageName("src/main/java/")).toBeUndefined();
    expect(jvmPackageName("src/http/")).toBeUndefined();
  });

  test("shows a module or source set only when there is more than one, and marks two that read the same", () => {
    const one = jvmSourceNames(["src/main/java/a/A.java", "src/main/java/a/B.java"]);
    expect([...one.values()].map(formatJvmSourceName)).toEqual(["a.A", "a.B"]);
    const many = jvmSourceNames([
      "core/src/main/java/a/A.java", "core/src/test/java/a/ATest.java", "cli/src/main/kotlin/a/Ledger.kt",
      "cli/src/main/kotlin/a/Ledger.java",
    ]);
    expect([...many.values()].map(formatJvmSourceName)).toEqual([
      "core:main · a.A", "core:test · a.ATest", "cli:main · a.Ledger", "cli:main · a.Ledger",
    ]);
    expect([...many.values()].map(name => !!name.ambiguous)).toEqual([false, false, true, true]);
  });
});

describe("displayFileName", () => {
  test.each([
    ["WebhookTest.kt", "WebhookTest"], ["WebhookTest.java", "WebhookTest"], ["test_ingest.py", "test_ingest"],
    ["server.test.ts", "server.test.ts"], ["index.mjs", "index.mjs"], ["mod.wasm", "mod.wasm"], ["App.tsx", "App.tsx"],
    ["view.jsx", "view.jsx"], ["a.cjs", "a.cjs"], ["b.mts", "b.mts"], ["c.cts", "c.cts"], ["m.wat", "m.wat"],
    ["lib.rs", "lib.rs"], ["Makefile", "Makefile"], ["build.gradle.kts", "build.gradle.kts"], ["app.pkl", "app.pkl"],
  ] as const)("%s", (file, shown) => expect(displayFileName(file)).toBe(shown));
});

describe("languages", () => {
  test("from a path, a tool and a task label", () => {
    expect(languageOfPath("src/main/java/a/A.java")).toBe("java");
    expect(languageOfPath("acme/report/html.py")).toBe("python");
    expect(languageOfPath("Makefile")).toBeUndefined();
    expect(languageOfTool("detekt")).toBe("kotlin");
    expect(languageOfTool("oxlint")).toBeUndefined();
    expect(languageOfTask("compile typescript")).toBe("ts");
    expect(languageOfTask("package jar")).toBeUndefined();
  });
});

test("a view mixes languages when its paths span two", () => {
  expect(mixesLanguages(["a.ts", "b.ts", "README"])).toBe(false);
  expect(mixesLanguages(["a.ts", "src/main/kotlin/B.kt"])).toBe(true);
});
