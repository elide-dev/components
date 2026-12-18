import type * as P from "../contracts/gen/elide/components/v1/dynamic_pb";
import { ScalarType, type DescField, type DescMessage } from "@bufbuild/protobuf";
import { DynamicChartSchema, DynamicSurfaceSchema } from "../contracts/gen/elide/components/v1/dynamic_pb";

// ProtoJSON permits absent fields and multiple alternatives at the type level.
// Narrow the authoring API as well as validating incoming plans at runtime.
type One<T, K extends keyof T = keyof T> = {
  [P in K]: Required<Pick<T, P>> & Partial<Record<Exclude<K, P>, never>>
}[K] & Omit<T, K>;

type With<T, U> = Omit<T, keyof U> & U;
export type Button = One<With<P.DynamicButtonJson, { label: string }>, "link" | "action">;
type Choice = With<P.DynamicChoiceJson, { label: string; value: string }>;
type Image = With<P.DynamicImageJson, { resource: string; alt: string }>;
type Group = { name: string; options: Choice[] };
export type Select = One<With<P.DynamicSelectJson, { action: string; choices?: { options: Choice[] } }>, "choices" | "entity">;
export type Chart = With<P.DynamicChartJson, {
  title: string;
  unit: string;
  values: number[];
  style?: Exclude<P.DynamicChartStyleJson, "DYNAMIC_CHART_STYLE_UNSPECIFIED">;
}>;
export type Item = One<With<P.DynamicItemJson, {
  section: One<With<P.DynamicSectionJson, { paragraphs: string[]; button?: Button; thumbnail?: Image }>, "button" | "thumbnail">;
  actions: { buttons: Button[] };
  select: Select;
  gallery: { images: Image[] };
  table: { columns: string[]; rows: { cells: string[] }[] };
  progress: Required<P.DynamicProgressJson>;
  chart: Chart;
}>>;
export type Message = { blocks: One<{ item: Item; card: { accent?: number; items: Item[] } }>[] };
export type Field = One<With<P.DynamicFieldJson, {
  label: string;
  select?: Select;
  input?: With<P.DynamicInputJson, { name: string }>;
  upload?: With<P.DynamicUploadJson, { name: string }>;
  toggle?: With<P.DynamicToggleJson, { name: string }>;
  radio?: Group;
  checks?: Group;
}>,
  "input" | "select" | "upload" | "radio" | "checks" | "toggle">;
export type Form = { title: string; submit: string; fields: Field[] };
export type Surface = One<{ message: Message; form: Form }>;

type Rule = { type: "string"; minLength: 1; maxLength: 4000; pattern: string; enum?: string[] } | { type: "integer"; minimum: 0; maximum: number }
  | { type: "number" } | { type: "boolean" } | { type: "array"; items: Rule; minItems: 1; maxItems: number }
  | { $ref: string };
type Definition = {
  type: "object"; additionalProperties: false; properties: Record<string, Rule>;
  required: string[]; oneOf?: { required: string[] }[];
};

// The v1 tree is acyclic. Keep definitions shared so a model only sees each
// primitive once, even when it occurs in several different layout positions.
function catalog() {
  const definitions: Record<string, Definition> = {};
  function describe(message: DescMessage): Rule {
    if (!Object.hasOwn(definitions, message.name)) {
      const choice = message.oneofs[0];
      const fields = message.fields;
      definitions[message.name] = {
        type: "object", additionalProperties: false,
        properties: Object.fromEntries(fields.map(f => [f.jsonName, rule(f)])),
        required: fields.filter(f => !f.oneof && !f.proto.proto3Optional &&
          !(message === DynamicChartSchema && f.name === "labels")).map(f => f.jsonName),
        ...(choice && { oneOf: choice.fields.map(f => ({ required: [f.jsonName] })) }),
      };
    }
    return { $ref: "#/$defs/" + message.name };
  }
  function rule(field: DescField): Rule {
    let value: Rule;
    if (field.message) value = describe(field.message);
    else if (field.enum) value = { type: "string", minLength: 1, maxLength: 4000, pattern: "\\S", enum: field.enum.values.filter(v => v.number).map(v => v.name) };
    else if (field.scalar === ScalarType.BOOL) value = { type: "boolean" };
    else if (field.scalar === ScalarType.DOUBLE) value = { type: "number" };
    else if (field.scalar === ScalarType.UINT32) value = { type: "integer", minimum: 0, maximum: 0xffffffff };
    else value = { type: "string", minLength: 1, maxLength: 4000, pattern: "\\S" };
    return field.fieldKind === "list" ? { type: "array", items: value, minItems: 1, maxItems: 40 } : value;
  }
  return { ...describe(DynamicSurfaceSchema), $defs: definitions };
}

export const surfaceSchema = catalog();

export function parseSurface(value: unknown): Surface {
  let remaining = 2048;
  function check(rule: Rule, input: unknown, path: string): void {
    if (--remaining < 0) throw new Error("Surface exceeds node budget");
    if ("$ref" in rule) {
      const def = surfaceSchema.$defs[rule.$ref.slice(8)]!;
      if (!input || typeof input !== "object" || Array.isArray(input) ||
          Object.getPrototypeOf(input) !== Object.prototype) throw new Error(path + " must be a JSON object");
      const has = (key: string) => Object.hasOwn(input, key);
      for (const key of def.required) if (!has(key)) throw new Error(path + "." + key + " required");
      if (def.oneOf && def.oneOf.filter(c => has(c.required[0]!)).length !== 1)
        throw new Error(path + " requires one alternative");
      for (const [key, child] of Object.entries(input)) {
        if (!Object.hasOwn(def.properties, key)) throw new Error(path + "." + key + " unknown");
        check(def.properties[key]!, child, path + "." + key);
      }
      return;
    }
    switch (rule.type) {
      case "array":
        if (Array.isArray(input) && input.length && input.length <= rule.maxItems) {
          for (const [i, child] of input.entries()) check(rule.items, child, path + "[" + i + "]");
          return;
        }
        break;
      case "string":
        if (typeof input === "string" && input.length <= 4000 && input.trim() &&
            (!rule.enum || rule.enum.includes(input))) return;
        break;
      case "number":
        if (typeof input === "number" && Number.isFinite(input)) return;
        break;
      case "integer":
        if (typeof input === "number" && Number.isInteger(input) && input >= 0 && input <= rule.maximum) return;
        break;
      case "boolean":
        if (typeof input === "boolean") return;
    }
    throw new Error("Invalid " + path);
  }
  check(surfaceSchema, value, "surface");
  return value as Surface;
}
