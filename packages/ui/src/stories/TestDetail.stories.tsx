import type { TestCase } from "@elide-dev/code-core/test-report";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { TestDetail } from "../components/test-detail";
import { releaseFocus } from "./fixtures/focus";

/** A failed Kotlin test with an assertion, its trace, and what it wrote to each stream. */
const failed: TestCase = {
  id: "http-idle",
  name: "closes idle connections after the keep-alive timeout",
  file: "packages/http/src/test/kotlin/dev/elide/http/HttpServerTest.kt",
  suite: ["HttpServerTest", "keep-alive"],
  outcome: "failed",
  durationMs: 5_212,
  language: "kotlin",
  failure: {
    type: "AssertionFailedError",
    message: "expected open connections to drop to 0 within 5s",
    expected: "0",
    actual: "3",
    trace: [
      "org.opentest4j.AssertionFailedError: expected open connections to drop to 0 within 5s ==> expected: <0> but was: <3>",
      "\tat dev.elide.http.HttpServerTest.closesIdleConnections(HttpServerTest.kt:88)",
      "\tat java.base/java.lang.reflect.Method.invoke(Method.java:580)",
    ].join("\n"),
    file: "packages/http/src/test/kotlin/dev/elide/http/HttpServerTest.kt",
    line: 88,
  },
  output: [
    { stream: "log", level: "INFO", logger: "elide.http", text: "listening on 127.0.0.1:49152", atMs: 12 },
    { stream: "stdout", text: "opened 3 keep-alive connections\n", atMs: 40 },
    { stream: "stdout", text: "", omitted: 120 },
    { stream: "log", level: "WARN", logger: "elide.http.pool", text: "3 connections still open after 5000 ms", atMs: 5_041 },
    { stream: "stderr", text: "\u001b[31mtimeout waiting for idle close\u001b[39m\n", atMs: 5_205 },
  ],
  outputHref: "#full-log",
};

const meta = {
  title: "Software Engineering/Testing/Test detail",
  component: TestDetail,
  parameters: { layout: "padded" },
  args: { test: failed, runner: "JUnit 5", backHref: "#cases", appPrefixes: ["dev.elide"] },
} satisfies Meta<typeof TestDetail>;

export default meta;
type Story = StoryObj<typeof meta>;

/** One failed case: its result, then its output with a gap left for the full log. */
export const Failed: Story = {
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("heading", { level: 2 })).toHaveTextContent("closes idle connections");
    await expect(canvas.getByText(/120 lines omitted/)).toBeVisible();
    await userEvent.type(canvas.getByRole("searchbox", { name: "Search output" }), "keep-alive");
    await expect(canvas.getByRole("status")).toHaveTextContent("1 matches");
    await expect(canvas.getByText("keep-alive", { selector: "mark" })).toBeVisible();
    await expect(canvas.queryByText("timeout waiting for idle close")).toBeNull();
    releaseFocus();
  },
};

const quiet: TestCase = {
  id: "http-quiet", name: "keeps a connection open while a request streams", file: failed.file,
  suite: ["HttpServerTest", "keep-alive"], outcome: "passed", durationMs: 812, language: "kotlin", output: [],
};

/** A case that printed nothing. */
export const NoOutput: Story = {
  args: { test: quiet },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("No output")).toBeVisible();
  },
};
