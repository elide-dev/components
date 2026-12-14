import { create, fromBinary, toBinary } from "@bufbuild/protobuf";
import { CoverageRequestSchema, CoverageResponseSchema } from "../../src/contracts/gen/elide/surfaces/v1/coverage_pb";
import { batch, checkpoint, decode } from "../install-port/reference";
import { loadModel } from "../../../../experiments/model-port/wasm.mjs";
import type { Work } from "./direct";

export async function prepare(work: Work, binary: Uint8Array) {
  const evaluate = await loadModel(binary, work.model === "install");
  const run = (input: Uint8Array) => {
    const output = evaluate(input);
    if (!output) throw new Error("Rejected benchmark input");
    return output;
  };
  if (work.model === "coverage") {
    return { memoryBytes: evaluate.memoryBytes, run: () => {
      const bytes = toBinary(CoverageRequestSchema, create(CoverageRequestSchema, work.request));
      return fromBinary(CoverageResponseSchema, run(bytes));
    } };
  }
  const base = checkpoint(work.records[0].sessionId, work.last, {
    ...work.base, attempts: new Map(work.base.attempts),
  });
  return { memoryBytes: evaluate.memoryBytes, run: () => decode(run(batch(base, work.records))) };
}
