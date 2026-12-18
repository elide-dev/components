import { describe, expect, it } from "vitest";
import { fromJson, toBinary, fromBinary, toJson } from "@bufbuild/protobuf";
import { DynamicSurfaceSchema } from "../contracts/gen/elide/components/v1/dynamic_pb";
import { discordButtons, discordMessage, discordModal, parseSurface, surfaceSchema, type Item, type Surface } from ".";

const actions = new Map(["refresh", "pick", "send", "reason", "evidence", "consent"].map(k => [k, "token:" + k]));
const resources = new Map([["docs", "https://example.org/"], ["log", "attachment://run.txt"]]);
const render = (...items: Item[]) => discordMessage({ blocks: [{ card: { accent: 0, items } }] }, { actions, resources });
const choices = { options: [{ label: "Main", value: "main" }, { label: "Beta", value: "beta" }] };

describe("portable surfaces", () => {
  it("round trips a model through protobuf and produces a safe V2 payload", () => {
    const plan: Surface = { message: { blocks: [{ item: { text: "Hello @everyone" } }] } };
    const schema = DynamicSurfaceSchema;
    const json = toJson(schema, fromBinary(schema, toBinary(schema, fromJson(schema, plan))));
    expect(parseSurface(json)).toEqual(plan);
    const zero = { message: { blocks: [{ item: { progress: { label: "Start", percent: 0 } } }] } };
    expect(toJson(schema, fromBinary(schema, toBinary(schema, fromJson(schema, zero))))).toEqual(zero);
    expect(surfaceSchema.$defs["DynamicItem"]?.oneOf).toHaveLength(11);
    expect(discordMessage(plan.message)).toEqual({ flags: 32768, allowed_mentions: { parse: [] },
      components: [{ type: 10, content: "Hello @everyone" }] });
  });

  it("rejects malformed or ambiguous plans before rendering", () => {
    for (const item of [{}, { text: "x", heading: "y" }, { text: 1 }, { text: "  " }, { file: "x", url: "x" },
      { progress: { percent: 1 } }, { actions: { buttons: [] } }, { select: { action: "pick", entity: "USER" } }]) {
      expect(() => parseSurface({ message: { blocks: [{ item }] } })).toThrow();
    }
  });

  it("binds only known actions and resources, preserving classic rows", () => {
    expect(discordButtons([{ label: "Refresh", action: "refresh" }], { actions })).toEqual({
      type: 1, components: [{ type: 2, label: "Refresh", custom_id: "token:refresh", style: 2 }] });
    expect(() => render({ actions: { buttons: [{ action: "send", label: "A" }, { action: "send", label: "B" }] } })).toThrow();
    expect(() => render({ actions: { buttons: [{ action: "unknown", label: "Run" }] } })).toThrow();
    expect(() => render({ gallery: { images: [{ resource: "https://example.org", alt: "a" }] } })).toThrow();
    expect(() => render({ file: "docs" })).toThrow();
  });

  it("lowers sections, tables, media and select rows", () => {
    const result = render({ heading: "Builds" }, { section: { paragraphs: ["Ready"], button: { label: "Open", link: "docs" } } },
      { divider: {} }, { progress: { label: "Tests", percent: 90 } },
      { table: { columns: ["Pool"], rows: [{ cells: ["Linux"] }] } }, { gallery: { images: [{ resource: "docs", alt: "Run" }] } },
      { file: "log" }, { select: { action: "pick", choices } });
    expect(result.components[0]).toMatchObject({ type: 17, accent_color: 0, components: [
      { type: 10, content: "## Builds" }, { type: 9, accessory: { style: 5, url: resources.get("docs") } },
      { type: 14 }, { type: 10, content: expect.stringContaining("90%") }, { type: 10, content: expect.stringContaining("Linux") },
      { type: 12 }, { type: 13 }, { type: 1, components: [{ type: 3, options: choices.options }] }] });
  });

  it("enforces nested budgets and local constraints", () => {
    const row = { actions: { buttons: Array(5).fill({ label: "Docs", link: "docs" }) } };
    expect(() => render(...Array(6).fill(row), { section: { paragraphs: ["a"], thumbnail: { resource: "docs", alt: "a" } } })).not.toThrow();
    expect(() => render(...Array(7).fill(row))).toThrow(/count/);
    expect(() => render({ text: "a".repeat(4000) }, { text: "b" })).toThrow();
    expect(() => render({ progress: { label: "x", percent: 101 } })).toThrow();
    expect(() => render({ table: { columns: ["x"], rows: [{ cells: ["1", "2"] }] } })).toThrow();
    expect(() => render({ select: { action: "pick", choices, maximum: 3 } })).toThrow();
  });

  it("maps labelled modal controls", () => {
    const modal = discordModal({ title: "Release", submit: "send", fields: [
      { label: "Branch", radio: { name: "pick", ...choices } },
      { label: "Why", input: { name: "reason", multiline: true } },
      { label: "Log", optional: true, upload: { name: "evidence" } },
      { label: "Confirm", toggle: { name: "consent" } },
      { label: "Owner", select: { action: "refresh", entity: "DYNAMIC_ENTITY_USER" } },
    ] }, { actions });
    expect(modal.components.map(c => c.component.type)).toEqual([21, 4, 19, 23, 5]);
    expect(modal.components[2]?.component).toMatchObject({ required: false, min_values: 0 });
  });
});

describe("portable charts", () => {
  const series = { title: "Queue wait", unit: "seconds", values: [0, 3.5, 7] };
  const bars = { ...series, style: "DYNAMIC_CHART_STYLE_BAR" as const };
  const chartText = (chart: typeof series & { style?: typeof bars.style; labels?: string[] }) => {
    const result = discordMessage({ blocks: [{ item: { chart } }] });
    const row = result.components[0];
    if (row?.type !== 10 || result.components.length !== 1) throw Error("Expected one Text Display");
    return row.content;
  };

  it("round trips a chart through protobuf, including zero and decimal samples", () => {
    const value = { message: { blocks: [{ item: { chart: series } }] } };
    const schema = DynamicSurfaceSchema;
    const json = toJson(schema, fromBinary(schema, toBinary(schema, fromJson(schema, value))));
    expect(parseSurface(json)).toEqual(value);
    expect(surfaceSchema.$defs["DynamicChart"]?.properties["values"]).toMatchObject({
      type: "array", items: { type: "number" },
    });
  });

  it("renders a scaled sparkline with a plain text summary and optional time bounds", () => {
    expect(chartText({ ...series, labels: ["10:00", "10:15", "10:30"] })).toBe(
      "\u0060\u0060\u0060\nQueue wait · seconds\n▁▅█\n10:00 → 10:30\nLast 7 · Min 0 · Max 7\n\u0060\u0060\u0060");
    expect(chartText({ ...series, values: [2, 2, 2] })).toContain("───\nLast 2 · Min 2 · Max 2");
    expect(chartText({ ...series, values: [-Number.MAX_VALUE, 0, Number.MAX_VALUE] })).toContain("▁▅█");
  });

  it("anchors bars at zero and preserves the exact category values", () => {
    const output = chartText({ ...bars, labels: ["Windows", "Arm64", "Linux"] });
    expect(output).toMatch(/Windows +0\nArm64 +█████ +3.5\nLinux +██████████ +7\nScale 0 – 7/);
    expect(chartText({ ...bars, values: [0] })).toMatch(/#1 +0\nAll zero/);
    expect(chartText({ ...bars, values: [1, 80] })).toMatch(/#1 +▏ +1/);
  });

  it("rejects unsafe labels, inconsistent lengths, invalid values and over-budget payloads", () => {
    for (const chart of [
      { ...series, values: [1] }, { ...series, values: [0, Infinity] }, { ...series, values: [NaN, 2] },
      { ...series, labels: ["today"] }, { ...series, title: "exit\u0060\u0060\u0060" },
      { ...series, values: Array(41).fill(1) }, { ...series, unit: "\nplain" },
      { ...bars, values: [-1] }, { ...bars, values: Array(11).fill(0) },
    ]) expect(() => chartText(chart)).toThrow();
    expect(() => render({ text: "a".repeat(3999) }, { chart: series })).toThrow(/message length/);
  });
});
