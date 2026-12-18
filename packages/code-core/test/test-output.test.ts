import { expect, test } from "bun:test";
import { outputLines, outputStreams, outputTail, outputText } from "../src/test-output";

const chunks = [
  { stream: "stdout" as const, text: "one\ntwo\n", atMs: 1 },
  { stream: "stderr" as const, text: "\x1b[31merr\x1b[0m", atMs: 2 },
  { stream: "stdout" as const, text: "", omitted: 40 },
  { stream: "log" as const, text: "connected\n", level: "INFO", logger: "acme.db", atMs: 9 },
];

test("output reads as lines attributed to their streams, numbered as the complete log", () => {
  const lines = outputLines(chunks);
  expect(lines.map(line => [line.number, line.stream, line.text])).toEqual([
    [1, "stdout", "one"], [2, "stdout", "two"], [3, "stderr", "\x1b[31merr\x1b[0m"], [4, "stdout", ""], [44, "log", "connected"],
  ]);
  expect(lines[3]!.omitted).toBe(40);
  expect(lines[4]!.logger).toBe("acme.db");
});

test("streams present, a tail, and text to copy", () => {
  expect(outputStreams(chunks)).toEqual(["stdout", "stderr", "log"]);
  expect(outputTail(chunks, 2).map(line => line.number)).toEqual([4, 44]);
  // eslint-disable-next-line no-control-regex
  expect(outputText(outputLines(chunks), text => text.replace(/\x1b\[[0-9;]*m/g, ""))).toBe(
    "one\ntwo\nerr\n… 40 lines omitted\nINFO acme.db: connected");
});
