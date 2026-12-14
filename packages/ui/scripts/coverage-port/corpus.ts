import assert from "node:assert/strict";
import { fromBinary, fromJson, toBinary, toJson, type JsonValue } from "@bufbuild/protobuf";
import { CoverageRequestSchema, CoverageResponseSchema } from "../../src/contracts/gen/elide/surfaces/v1/coverage_pb";
import cases from "../../../../experiments/coverage-port/cases.json";
import expected from "../../../../experiments/coverage-port/expected.json";
import { compilerFiles } from "../../../code-core/src/fixtures/reports";
import { reference } from "./reference";

export const encode = (input: JsonValue) => toBinary(CoverageRequestSchema, fromJson(CoverageRequestSchema, input));
export const decode = (bytes: Uint8Array) => toJson(CoverageResponseSchema, fromBinary(CoverageResponseSchema, bytes));
export const inputs = Object.entries(cases).map(([name, request]) => ({ name, bytes: encode(request as JsonValue) }));
const file = { path: "max", covered: 0, total: Number.MAX_SAFE_INTEGER };
const base = { reportId: "invalid", version: 1 };
export const invalid = [
  encode({ ...base, version: 2 }), encode({ ...base, reportId: "" }),
  encode({ ...base, files: Array.from({ length: 257 }, (_, i) => ({ path: String(i) })) }),
  encode({ ...base, files: [{ path: "" }] }), encode({ ...base, files: [{ path: "dir/" }] }),
  encode({ ...base, actions: [{ path: "" }] }),
  encode({ ...base, files: [file, file] }),
  encode({ ...base, files: [file, { ...file, path: "another" }] }),
  encode({ ...base, actions: [{ reportId: "invalid" }] }),
  encode({ ...base, actions: Array(33).fill({ reportId: "invalid", path: "" }) }),
  encode({ ...base, directory: "broken" }), new Uint8Array([0x12, 4, 1]), new Uint8Array(65537),
];

export function check(evaluate: (input: Uint8Array) => Uint8Array) {
  assert.deepEqual(cases.compiler.files, compilerFiles);
  const actual = Object.fromEntries(inputs.map(({ name, bytes }) => [name, decode(evaluate(bytes))]));
  assert.deepEqual(actual, expected);
  for (const bytes of invalid) assert.throws(() => evaluate(bytes));
  console.log(`${inputs.length} coverage traces and ${invalid.length} rejection cases passed`);
}

if (import.meta.main) check(reference);
