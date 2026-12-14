import { toJson } from "@bufbuild/protobuf";
import { CoverageResponseSchema, type CoverageResponse } from "../../src/contracts/gen/elide/surfaces/v1/coverage_pb";
import type { InstallCheckpoint } from "../../src/contracts/gen/elide/surfaces/v1/install_pb";
import { emptyInstall, reduceInstall, type InstallRecord } from "../../../code-core/src/install-journal";
import { coldInstall } from "../../../code-core/src/fixtures/installs";
import { batch, checkpoint, decode, json } from "../install-port/reference";
import { reference } from "../coverage-port/reference";
import { encode, decode as coverageJson } from "../coverage-port/corpus";
import type { Work } from "./direct";

function install(records: readonly InstallRecord[], prefix: InstallRecord[] = []): Work {
  const facts = prefix.reduce(reduceInstall, emptyInstall());
  return { model: "install", records: [...records], last: prefix.at(-1), base: { ...facts, attempts: [...facts.attempts] } };
}

function updates(count: number) {
  const starts = Array.from({ length: 128 }, (_, i): InstallRecord => ({
    sessionId: "wide", producerId: "worker", operationId: "op/" + i, attemptId: "try/" + i,
    position: i + 1, sequence: i + 1, atMs: i, payload: { kind: "start", label: "Maven transfer" },
  }));
  return install(starts.slice(0, count).map((r, i) => ({
    ...r, position: 129 + i, sequence: 129 + i, atMs: 128 + i,
    payload: { kind: "progress", value: 1024, total: 4096, unit: "bytes" },
  })), starts);
}

export const workloads: Record<string, Work> = {
  directory: { model: "coverage", request: {
    version: 1, reportId: "report", actions: [{ reportId: "report", path: "src2/" }],
    files: Array.from({ length: 256 }, (_, i) => ({ path: `src${i % 8}/file${i}.ts`, covered: i % 101, total: 100 })),
  } },
  cold: install(coldInstall),
  single: updates(1),
  burst: updates(128),
};

export function wire(work: Work) {
  if (work.model === "coverage") {
    const input = encode(work.request);
    return { input, expected: coverageJson(reference(input)), read: coverageJson };
  }
  const facts = { ...work.base, attempts: new Map(work.base.attempts) };
  const session = work.records[0].sessionId;
  const base = checkpoint(session, work.last, facts);
  const end = checkpoint(session, work.records.at(-1), work.records.reduce(reduceInstall, facts));
  return { input: batch(base, work.records), expected: json(end), read: (bytes: Uint8Array) => json(decode(bytes)) };
}

export function portableJson(work: Work, value: CoverageResponse | InstallCheckpoint) {
  return work.model === "coverage" ? toJson(CoverageResponseSchema, value as CoverageResponse) : json(value as InstallCheckpoint);
}
