import { getOption, ScalarType, type DescEnum, type DescField, type DescMessage } from "@bufbuild/protobuf";
import { null_if_absent, required_prop } from "./gen/elide/components/v1/common_pb";
import { convertCode } from "./code";

export type HostBindings = Readonly<Record<string, unknown>>;

function fail(path: string, reason: string): never {
  throw new TypeError(path + ": " + reason);
}

function record(input: unknown, path: string): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) fail(path, "expected an object");
  return input as Record<string, unknown>;
}

function scalar(type: ScalarType, value: unknown, path: string) {
  const valid = type === ScalarType.STRING ? typeof value === "string"
    : type === ScalarType.BOOL ? typeof value === "boolean"
    : type === ScalarType.UINT32 ? typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
    : type === ScalarType.INT32 ? typeof value === "number" && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
    : type === ScalarType.DOUBLE && Number.isFinite(value);
  if (!valid) fail(path, "invalid scalar");
  return value;
}

function enumValue(type: DescEnum, value: unknown, path: string, encode: boolean) {
  function prop(name: string) {
    if (name === "NULL") return null;
    if (type.name === "TerminalCopy" && name === "DISABLED") return false;
    if (type.name === "TerminalAutoplay" || type.name === "CodeWrap" || type.name === "ModalBehavior") {
      if (name === "OFF" || name === "ON") return name === "ON";
    }
    return name.toLowerCase().replaceAll("_", "-");
  }
  const member = type.values.find(v => encode ? prop(v.localName) === value : v.number === value);
  if (!member?.number) fail(path, "unknown enum value");
  return encode ? member.number : prop(member.localName);
}

// Keep the host in control of which callbacks, elements and other opaque values
// are available. A binding is a single own key, never a path or an expression.
function binding(input: unknown, path: string, encode: boolean, bindings: HostBindings, callback = false) {
  const key = encode ? Object.keys(bindings).find(k => bindings[k] === input) : input;
  if (typeof key !== "string" || !key || !Object.hasOwn(bindings, key)) fail(path, "unresolved host binding");
  const value = bindings[key];
  if (value == null || (callback && typeof value !== "function")) fail(path, "invalid host binding");
  return encode ? key : value;
}

function variant(schema: DescMessage, input: unknown, path: string, encode: boolean, bindings: HostBindings) {
  const group = schema.oneofs[0]!.localName;
  const selected = encode ? undefined : record(record(input, path)[group], path);
  let key = selected?.["case"];
  if (encode && input !== null) {
    if (schema.name === "ScrollThreshold" || schema.name === "CollisionPadding") {
      key = typeof input === "number" ? "pixels" : "edges";
    } else if (schema.name === "FormValue" && Array.isArray(input)) {
      key = "multiple";
    } else if (schema.name === "SelectOptions") {
      key = Object.values(bindings).includes(input) ? "binding" : Array.isArray(input) ? "options" : "labels";
    } else if (schema.name === "ControlValue" && Array.isArray(input)) {
      // An array can also be a single selection key compared by reference.
      key = Object.values(bindings).includes(input) ? "binding" : "list";
    } else {
      key = typeof input === "string" ? "text" : typeof input === "number" ? "number" : typeof input === "boolean" ? "flag" : "binding";
    }
  }
  if (key === undefined && (schema.name === "Slot" || schema.name === "ControlValue")) return encode ? {} : null;
  const field = schema.fields.find(f => f.localName === key);
  if (!field) fail(path, "invalid " + schema.name);
  const item = encode ? input : selected?.["value"];
  const value = key === "binding" ? binding(item, path, encode, bindings)
    : convertItem(field, item, path, encode, bindings);
  return encode ? { [group]: { case: key, value } } : value;
}

function convertItem(field: DescField, value: unknown, path: string, encode: boolean, bindings: HostBindings): unknown {
  if (field.message) return convert(field.message, value, path, encode, bindings);
  if (field.enum) return enumValue(field.enum, value, path, encode);
  return scalar(field.scalar, value, path);
}

function convertField(field: DescField, input: unknown, path: string, encode: boolean, bindings: HostBindings) {
  if (field.fieldKind === "list") {
    if (!Array.isArray(input)) fail(path, "expected an array");
    return input.map((item, i) => convertItem(field, item, path + "[" + i + "]", encode, bindings));
  }
  if (field.fieldKind === "map") {
    return Object.fromEntries(Object.entries(record(input, path)).map(([key, item]) => {
      const at = path + "[" + key + "]";
      if (field.mapKey === ScalarType.UINT32 && (!/^(0|[1-9]\d*)$/.test(key) || Number(key) > 0xffffffff)) fail(at, "invalid map key");
      return [key, convertItem(field, item, at, encode, bindings)];
    }));
  }
  return convertItem(field, input, path, encode, bindings);
}

// Proto3 optional preserves explicit false, zero and empty strings. Wrapper
// messages also preserve the difference between omitted and empty collections.
export function convert(schema: DescMessage, input: unknown, path: string, encode: boolean, bindings: HostBindings): unknown {
  switch (schema.name) {
    case "HostBinding":
    case "HostReference": {
      const key = encode ? input : record(input, path)["name"];
      const value = binding(key, path, encode, bindings, schema.name === "HostBinding");
      return encode ? { name: value } : value;
    }
    case "ChartValue":
    case "NullableString": {
      const value = encode ? input : (input as {value?: unknown})?.value ?? null;
      if (value !== null) scalar(schema.name === "NullableString" ? ScalarType.STRING : ScalarType.DOUBLE, value, path);
      return encode ? value === null ? {} : { value } : value;
    }
    case "Slot":
    case "ControlValue":
    case "SelectOptions":
    case "FormValue":
    case "CollisionPadding":
    case "ScrollThreshold":
    case "TextOrNumber":
      return variant(schema, input, path, encode, bindings);
    case "BenchmarkInterval":
      if (encode) {
        if (!Array.isArray(input) || input.length !== 2) fail(path, "expected [low, high]");
        input = { low: input[0], high: input[1] };
      }
      break;
  }
  if (schema.oneofs.length) {
    return convertCode(schema, input, path, encode, (field, value, at) => convertItem(field, value, at, encode, bindings));
  }
  if (schema.fields.length === 1 && schema.fields[0]!.name === "items" && /(?:List|Map)$/.test(schema.name)) {
    const items = convertField(schema.fields[0]!, encode ? input : record(input, path)["items"], path, encode, bindings);
    return encode ? { items } : items;
  }

  const source = record(input, path);
  if (encode) {
    for (const key of Object.keys(source)) {
      if (!Object.hasOwn(schema.field, key)) fail(path + "." + key, "unsupported prop");
    }
  }
  const result: Record<string, unknown> = {};
  for (const field of schema.fields) {
    const key = field.localName;
    const at = path + "." + key;
    const value = source[key];
    // The original wire field has implicit presence. Its empty default means no request.
    if (schema.name === "DependencyEdge" && key === "requested" && (encode ? value === undefined : value === "")) continue;
    if (field.fieldKind === "message") {
      if (getOption(field, null_if_absent) && (encode ? value === null : value === undefined)) {
        if (!encode) result[key] = null;
        continue;
      }
      if (value === undefined && field.message.name !== "ChartValue") {
        if (getOption(field, required_prop) || getOption(field, null_if_absent)) fail(at, "missing required prop");
        continue;
      }
    } else if (value === undefined && field.proto.proto3Optional) {
      continue;
    }
    result[key] = convertField(field, value, at, encode, bindings);
  }
  if (schema.name === "CollisionAvoidance") {
    const options = encode ? source : result;
    if (options["side"] === "shift" && options["align"] === "flip") fail(path + ".align", "cannot flip when shifting sides");
  }
  if (schema.name === "Cast" && ![1, 2, 3].includes(Number(result["version"]))) {
    fail(path + ".version", "unsupported asciicast version");
  }
  if (schema.name === "CardGridProps" && result["columns"] !== undefined && ![1, 2, 3].includes(Number(result["columns"]))) {
    fail(path + ".columns", "expected one, two or three columns");
  }
  if (!encode && schema.name === "BenchmarkInterval") return [result["low"], result["high"]];
  return result;
}
