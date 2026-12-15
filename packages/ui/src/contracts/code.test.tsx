import { expect, it, vi } from "vitest";
import type { Cast } from "../lib/asciicast";
import { sceneStateAt } from "../lib/scene";
import { elideRunCast } from "../stories/fixtures/casts";
import { coverageScene, hotspotScene, insightHooksScene, polyglotDebugScene } from "../stories/fixtures/scenes";
import { contractProps, fromComponentJson } from "./index";
import { roundTrip } from "./test-helpers";

it("keeps raw files, tokenized source, range expressions, annotations and runtime insights", () => {
  const bindings = { note: <em>Inspect the type</em>, action: <button>Open</button> };
  const code = "const n = 1;";
  const block = roundTrip("CodeBlock", {
    files: [
      {
        name: "main.ts", code, lang: "ts", highlight: [1],
        lines: [{ number: 1, tokens: [
          { text: "const", style: { color: "var(--keyword)", bold: true, className: "tk-keyword" } },
          { text: " n = 1;" },
        ] }],
        inline: [{ line: 1, start: 6, end: 7, kind: "hover", payload: "const n: 1" }],
        decorations: [{ line: 1, kind: "breakpoint-hit", data: { stopped: true, count: 0 } }],
        insights: {
          coverage: { 1: { hits: 0, branches: { covered: 0, total: 2 } } },
          profile: { total: 10, lines: { 1: { self: 0, total: 5 } } },
          trace: [{ line: 1, stack: [{ name: "start", file: "main.ts", line: 1 }], locals: { n: "1" }, stdout: "" }],
        },
      },
      { name: "other.ts", code: "", lines: [], highlight: "1,3-5" },
    ],
    activeFile: "main.ts", wrap: "toggle", lineLinks: "example-", lineNumbers: true, startLine: 1,
    annotations: [{ line: 1, content: bindings.note }], caption: "Types", actions: bindings.action,
    decorations: [{ line: { start: 1, end: 2 }, kind: "fold", label: "Hide" }],
    statusBar: false, notations: false, chrome: "mac",
  }, bindings);
  expect(block.annotations?.[0]!.content).toBe(bindings.note);
});

it("keeps editor actions local and distinguishes disabled options from defaults", () => {
  const bindings = { edit: vi.fn(), run: vi.fn() };
  const editor = roundTrip("CodeBlock", {
    code: "", filename: "empty.ts", editable: true, wrap: false, lineLinks: false, highlight: [],
    onCodeChange: bindings.edit, onRun: bindings.run,
  }, bindings);
  editor.onCodeChange?.("update()");
  expect(bindings.edit).toHaveBeenCalledWith("update()");
  expect(editor.onRun).toBe(bindings.run);
  roundTrip("CodeBlock", { code: "hello", lineLinks: true, wrap: true });
});

it("restores positioned tokens, status codes, folds and localized line bindings", () => {
  const bindings = { open: vi.fn(), line: (n: number) => "Line " + n, samples: (s: string) => s + " samples" };
  const lines = roundTrip("CodeLines", {
    lines: [{ kind: "command", prompt: "$", cwd: "~", exitCode: 0, tokens: [
      { text: "elide", column: 0, columns: 5, href: "/cli", style: { underline: true } },
      { text: " ", cursor: true, column: 5, columns: 1 },
    ] }],
    variant: "terminal", positioned: true, lineLabel: bindings.line,
    folds: [{ start: 2, end: 3, label: "Show two lines", onExpand: bindings.open }],
    annotations: [{ line: 1, index: 1, href: "#note", label: "See note" }],
    insights: { coverage: {}, trace: [] }, decorationLabels: { "breakpoint-hit": "Stopped" },
    insightLabels: { covered: "Hit", notCovered: "Miss", partiallyCovered: "Partial", samples: bindings.samples },
    links: false, activeLine: 1, remountChangedRows: true,
  }, bindings);
  lines.folds?.[0]!.onExpand();
  expect(bindings.open).toHaveBeenCalledOnce();
});

it("replays each saved scene with the same call stack, terminal, coverage and profiles", () => {
  for (const scene of [polyglotDebugScene, coverageScene, hotspotScene, insightHooksScene]) {
    const saved = roundTrip("CodeScene", { scene, terminalCommand: "elide run", initialStep: 0 });
    const last = scene.steps.length - 1;
    expect(sceneStateAt(saved.scene, last)).toStrictEqual(sceneStateAt(scene, last));
  }
  roundTrip("CodeScene", { scene: {
    files: [{ name: "a", code: "a\nb" }], pauseOnBreakpoint: false,
    steps: [{ label: "Select and flash", duration: 0.5, actions: [
      { type: "select", file: "a" }, { type: "flash", line: { start: 1, end: 2 } },
    ] }],
  } });
});

it("keeps playback data, typed prompt details, ANSI output and named callbacks", () => {
  const bindings = { marker: vi.fn(), link: (word: string) => "/cli/" + word };
  const cast: Cast = {
    version: 3, cols: 80, rows: 24, duration: 0.25, theme: { palette: ["#000", "#fff"] },
    events: [{ time: 0, kind: "m", data: "start" }, { time: 0.25, kind: "o", data: "\x1b[36mok\n" }],
    markers: [{ time: 0, label: "start" }],
  };
  roundTrip("Terminal", {
    prompt: { symbol: "❯", user: "sam", host: "machine", cwd: "~/src" }, title: "Example", lang: "zsh",
    lines: [{ kind: "command", text: "elide run", exitCode: 0 }, { kind: "output", text: "\x1b[36mok" }],
    subcommands: { elide: ["run", "test"], echo: [] }, commandHref: bindings.link, wrap: "toggle", copy: false,
    recording: { cast, poster: 0, autoplay: "visible", loop: false, speed: 2, controls: true, onMarker: bindings.marker },
  }, bindings);
  roundTrip("Terminal", { code: "elide run", parse: "auto", recording: { cast: elideRunCast, poster: "last" } });
});

it("distinguishes recording locations, inline options, defaults and explicit false", () => {
  const url = new URL("https://example.org/build.cast");
  roundTrip("Terminal", { recording: url });
  roundTrip("Terminal", { recording: "../session.cast" });
  roundTrip("Terminal", { prompt: "$", recording: { src: url, poster: "first", autoplay: false, rows: 7 } });
  roundTrip("Terminal", { recording: { src: "./report.cast", autoplay: true, synthesize: false } });
  roundTrip("Terminal", { recording: { synthesize: { seed: 0, jitter: 0, typingSpeed: 0.25 } }, copy: "commands" });
  roundTrip("Terminal", { code: "", lines: [], recording: { synthesize: true }, copy: "transcript" });
});

it("binds composed panels and title controls without serializing JSX", () => {
  const bindings = { panels: [<pre key="code">Source</pre>, <pre key="run">Result</pre>], button: <button>Copy</button> };
  const labels = ["Source", "Result"];
  const group = roundTrip("CodeGroup", {
    labels, syncKey: "demo", defaultValue: "Result", children: bindings.panels,
  }, bindings);
  expect(group.children).toBe(bindings.panels);
  roundTrip("CodeSample", { layout: "beside", labels, children: bindings.panels }, bindings);
  roundTrip("CodeSurface", { tone: "adaptive", chrome: "none", raised: false, children: "Source" });
  roundTrip("CodeSurfaceBadge", { children: "Kotlin" });
  roundTrip("CodeSurfaceTitleBar", { title: "main.kt", actions: bindings.button, chrome: "linux" }, bindings);
});

it("rejects malformed unions and unsupported decoration objects at the affected prop", () => {
  expect(() => fromComponentJson("CodeBlock", { highlight: {} })).toThrow("CodeBlock.highlight");
  expect(() => fromComponentJson("Terminal", { recording: { location: { url: "invalid" } } })).toThrow("Terminal.recording");
  for (const line of [0, { start: 0, end: 1 }, { start: 3, end: 2 }]) {
    expect(() => contractProps("CodeBlock", { decorations: [{ line, kind: "focus" }] })).toThrow("CodeBlock.decorations[0].line");
  }
  expect(() => contractProps("CodeBlock", {
    inline: [{ line: 1, start: 0, end: 1, kind: "annotation", payload: { nested: true } }],
  })).toThrow("CodeBlock.inline");
});
