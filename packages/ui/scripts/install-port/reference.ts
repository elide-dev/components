import { create, fromBinary, toBinary, toJson, type MessageInitShape } from "@bufbuild/protobuf";
import { emptyInstall, reduceInstall, type InstallFacts, type InstallRecord } from "../../../code-core/src/install-journal";
import {
  InstallBatchSchema, InstallCheckpointSchema, InstallEventSchema, type InstallCheckpoint,
} from "../../src/contracts/gen/elide/surfaces/v1/install_pb";

function payload(p: InstallRecord["payload"]): MessageInitShape<typeof InstallEventSchema>["payload"] {
  switch (p.kind) {
    case "start": return { case: p.kind, value: { label: p.label, parentId: p.parentId } };
    case "progress":
    case "inconsistent": return { case: p.kind, value: { unit: p.unit, value: p.value, total: p.total } };
    case "finish": return { case: p.kind, value: p.outcome };
    case "dependency": return { case: p.kind, value: p.targetId };
    case "cache": return { case: p.kind, value: p.state };
    case "summary": return { case: p.kind, value: BigInt(p.packages) };
    case "package": return { case: "packageCoordinate", value: p.coordinate };
    case "activity":
    case "transfersComplete":
    case "disconnect":
    case "loss":
    case "truncated": return { case: p.kind, value: {} };
  }
}

export function batch(base: InstallCheckpoint, records: readonly InstallRecord[]) {
  return toBinary(InstallBatchSchema, create(InstallBatchSchema, {
    base, records: records.map(r => ({
      ...r, sequence: BigInt(r.sequence), position: BigInt(r.position), payload: payload(r.payload),
    })),
  }));
}

export function checkpoint(sessionId: string, last?: InstallRecord, facts: InstallFacts = emptyInstall()) {
  return create(InstallCheckpointSchema, {
    version: 1, sessionId, position: BigInt(last?.position ?? 0), atMs: last?.atMs ?? 0,
    incomplete: facts.incomplete, cache: facts.cache, dependencies: [...facts.dependencies], packages: [...facts.packages],
    attempts: Array.from(facts.attempts, ([attemptId, a]) => ({
      ...a, attemptId, resolvedPackages: a.resolvedPackages === undefined ? undefined : BigInt(a.resolvedPackages),
    })),
  });
}

export function reference(records: readonly InstallRecord[]) {
  const session = records[0].sessionId;
  let facts = emptyInstall();
  return [checkpoint(session), ...records.map(record => {
    facts = reduceInstall(facts, record);
    return checkpoint(session, record, facts);
  })];
}

export const decode = (bytes: Uint8Array) => fromBinary(InstallCheckpointSchema, bytes);
export const json = (state: InstallCheckpoint) => toJson(InstallCheckpointSchema, state);

export const batchJson = (bytes: Uint8Array) => toJson(InstallBatchSchema, fromBinary(InstallBatchSchema, bytes));
