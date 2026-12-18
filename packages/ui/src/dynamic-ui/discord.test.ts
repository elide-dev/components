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
    expect(surfaceSchema.$defs["DynamicItem"]?.oneOf).toHaveLength(10);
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
