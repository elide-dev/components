import { describe, expect, test } from "bun:test";
import { splitSourcePath } from "../src/source-path.ts";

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
