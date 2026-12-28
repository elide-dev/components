import { expect, it } from "vitest";
import { CastRenderer, type Cast } from "../lib/asciicast";
import { lineText } from "../lib/code-model";
import { fromComponentJson } from "./index";
import { roundTrip } from "./test-helpers";

it("keeps omitted element properties separate from explicit empty and false values", () => {
  roundTrip("eld-select", {});
  roundTrip("eld-select", { label: "Runtime", value: "", required: false, disabled: false });
  roundTrip("eld-select", { label: "Runtime", value: "jvm", required: true, disabled: true });
  roundTrip("eld-copy-command", {
    command: "elide run main.ts", prompt: "", label: "Copy example", success: "Done", failure: "Copy manually",
  });
});

it("retains distinct plain, pretokenized and empty code element inputs", () => {
  roundTrip("eld-code-block", { source: "const n = 3" });
  roundTrip("eld-code-block", {
    label: "main.ts", lines: [{ number: 1, tokens: [
      { text: "const", style: { className: "tk-keyword", bold: true, italic: false } }, { text: " n = 3" },
    ] }],
  });
  roundTrip("eld-code-block", { source: "", lines: [] });
  roundTrip("eld-terminal", { label: "Run", source: "\x1b[32mready\x1b[0m\r\n" });
  roundTrip("eld-terminal", { lines: [{ tokens: [{ text: "ok" }], kind: "output", exitCode: 0 }] });
});

it("retains named playback controls and reproduces the original recording frame", () => {
  roundTrip("eld-playback", { label: "Demo", source: "", lines: [] });
  const cast: Cast = {
    version: 3, cols: 12, rows: 2, duration: 0.5, title: "Demo",
    markers: [{ time: 0, label: "Command" }],
    events: [{ time: 0, kind: "m", data: "Command" }, { time: 0.5, kind: "o", data: "ready" }],
  };
  const playback = roundTrip("eld-playback", {
    label: "Install", cast, playLabel: "Start", pauseLabel: "Hold", restartLabel: "Replay",
  });
  const renderer = new CastRenderer(playback.cast!);
  expect(lineText(renderer.screen(0).lines[0]!).trim()).toBe("");
  expect(lineText(renderer.screen(0.5).lines[0]!).trim()).toBe("ready");
  expect(() => fromComponentJson("eld-playback", { cast: { version: 4 } })).toThrow("eld-playback.cast.version");
});

it("shares the exact number contracts between React and the numeric elements", () => {
  roundTrip("eld-summary-number", { value: 24101.25, unit: "ms", embedded: true, className: "count" });
  roundTrip("eld-number-card", { label: "Tests", value: null });
  roundTrip("eld-number-card", { label: "Tests", value: 0, exact: false });
});
