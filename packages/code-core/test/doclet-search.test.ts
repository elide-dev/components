import { expect, test } from "bun:test";
import { search, type Entry } from "../src/doclet-search.js";

test("a bounded search keeps the first ties and admits better results late in the index", () => {
  const rows: Entry[] = Array.from({ length: 400 }, (_, i) => [
    "read(String)", "method", String(i), "Owner", "Read the next line.",
  ]);
  rows.push(["read", "guide", "guide", "", ""], ["read()", "function", "fn", "", ""]);
  expect(search(rows, " READ ", 4).map(row => row[2])).toEqual(["guide", "fn", "0", "1"]);
  expect(search(rows, "read", 0)).toEqual([]);
  expect(search(rows, "read")).toEqual(search(rows, "read", Infinity).slice(0, 40));
});

test("word starts, qualified labels and overload details retain their ranking", () => {
  const rows: Entry[] = [
    ["start", "method", "substring", "", ""],
    ["ResolvedType", "class", "initials", "", ""],
    ["pkg.rt", "class", "exact", "", ""],
    ["load(rtValue)", "method", "argument", "", ""],
    ["lookup()", "method", "details", "", "", "return rt"],
    ["other", "field", "summary", "", "rt"],
  ];
  expect(search(rows, "rt").map(row => row[2])).toEqual(["exact", "initials", "argument", "substring", "summary", "details"]);
  expect(search(rows, "load(rtValue)")).toEqual([rows[3]!]);
  expect(search(rows, "pkg.rt")).toEqual([rows[2]!]);
});
