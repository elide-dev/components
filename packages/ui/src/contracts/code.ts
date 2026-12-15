// Only the code model's unions and coverage tuples need a shape adapter.
// Nested props use the same descriptor checks and host bindings as every other component.
import type { DescField, DescMessage } from "@bufbuild/protobuf";

type Visit = (field: DescField, input: unknown, path: string) => unknown;

function invalid(path: string, reason: string): never {
  throw new TypeError(path + ": " + reason);
}

function record(input: unknown, path: string): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) invalid(path, "expected an object");
  return input as Record<string, unknown>;
}

// A scene records additions as [covered, total] pairs. A rendered CodeInsights
// snapshot uses named fields for these same counts.
function sceneBranches(action: Record<string, unknown>, path: string, encode: boolean) {
  if (action["branches"] === undefined) return action;
  const entries = Object.entries(record(action["branches"], path + ".branches")).map(([line, pair]) => {
    const at = path + ".branches[" + line + "]";
    if (encode) {
      if (!Array.isArray(pair) || pair.length !== 2) invalid(at, "expected [covered, total]");
      return [line, { covered: pair[0], total: pair[1] }];
    }
    const { covered, total } = record(pair, at);
    return [line, [covered, total]];
  });
  return { ...action, branches: Object.fromEntries(entries) };
}

function choose(name: string, input: unknown, path: string): [string, unknown] {
  switch (name) {
    case "CodeTarget": return [typeof input === "number" ? "line" : "range", input];
    case "CodeHighlight": return [typeof input === "string" ? "ranges" : "lines", input];
    case "CodeLineLinks": return [typeof input === "string" ? "prefix" : "enabled", input];
    case "CodeDatum": return [typeof input === "number" ? "number" : typeof input === "boolean" ? "flag" : "text", input];
    case "TerminalPromptValue": return [typeof input === "string" ? "glyph" : "prompt", input];
    case "TerminalSynthesis": return [typeof input === "boolean" ? "enabled" : "options", input];
    case "TerminalPoster": return [typeof input === "number" ? "seconds" : "frame", input];
    case "TerminalCast": return [typeof input === "string" ? "source" : "parsed", input];
    case "TerminalLocation": return input instanceof URL ? ["url", input.href] : ["path", input];
    case "TerminalRecording": return [typeof input === "string" || input instanceof URL ? "location" : "options", input];
    case "SceneAction": {
      const { type, ...action } = record(input, path);
      if (typeof type !== "string") invalid(path + ".type", "expected a scene action");
      return [type, type === "coverage" ? sceneBranches(action, path, true) : action];
    }
    default: return invalid(path, "unsupported code union");
  }
}

export function convertCode(schema: DescMessage, input: unknown, path: string, encode: boolean, visit: Visit): unknown {
  let key: unknown;
  let value: unknown;
  if (encode) {
    [key, value] = choose(schema.name, input, path);
  } else {
    const choice = record(record(input, path)["choice"], path);
    key = choice["case"];
    value = choice["value"];
  }
  const field = schema.fields.find(f => f.localName === key);
  if (!field) invalid(path, "expected a valid " + schema.name + " variant");
  value = visit(field, value, path);
  if (schema.name === "CodeTarget") {
    if (key === "line" && value === 0) invalid(path, "expected a positive line number");
    if (key === "range") {
      const { start, end } = record(value, path);
      if (start === 0 || Number(end) < Number(start)) invalid(path, "expected an inclusive 1-based line range");
    }
  }
  if (encode) return { choice: { case: key, value } };
  if (schema.name === "SceneAction") {
    const action = record(value, path);
    return { type: key, ...(key === "coverage" ? sceneBranches(action, path, false) : action) };
  }
  if (schema.name === "TerminalLocation" && key === "url") {
    if (typeof value !== "string" || !URL.canParse(value)) invalid(path, "invalid recording URL");
    return new URL(value);
  }
  return value;
}
