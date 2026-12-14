import { fromBinary, toBinary } from "@bufbuild/protobuf";
import { InstallBatchSchema } from "../../src/contracts/gen/elide/surfaces/v1/install_pb";
import { createInstallJournal, type InstallRecord } from "../../../code-core/src/install-journal";
import { coldInstall, warmInstall } from "../../../code-core/src/fixtures/installs";
import { batch, checkpoint, reference } from "./reference";

// Drive admission as well as replay. The port sees only the resulting records.
function diagnosticTrace() {
  const journal = createInstallJournal("diagnostics");
  function send(sequence: number, payload: InstallRecord["payload"], attempt = "a", operation = "op") {
    journal.append({
      sessionId: "diagnostics", producerId: "p", sequence, operationId: operation, attemptId: attempt, payload,
    }, 0);
  }
  send(1, { kind: "start", label: "Resolve" });
  send(3, { kind: "cache", state: "cold" });
  send(2, { kind: "cache", state: "warm" });
  send(3, { kind: "finish", outcome: "passed" });
  send(4, { kind: "dependency", targetId: "shared" });
  send(5, { kind: "inconsistent", unit: "bytes", value: 9, total: 2 });
  send(6, { kind: "progress", unit: "bytes", value: 12 });
  send(7, { kind: "package", coordinate: "example" });
  send(8, { kind: "summary", packages: 0 });
  send(9, { kind: "transfersComplete" });
  send(10, { kind: "finish", outcome: "failed" });
  send(11, { kind: "summary", packages: 42 });
  send(12, { kind: "start", label: "Retry" }, "b");
  send(13, { kind: "start", label: "Duplicate" }, "b");
  send(14, { kind: "finish", outcome: "passed" }, "b", "wrong");
  send(15, { kind: "progress", unit: "percent", value: 0.5, total: 1 }, "b");
  send(16, { kind: "finish", outcome: "passed" }, "b");
  return journal.recording();
}

export const traces = { coldInstall, warmInstall, diagnostics: diagnosticTrace() };

export function sustained() {
  const journal = createInstallJournal("stream", 128);
  const records: InstallRecord[] = [];
  for (let i = 0; i < 8192; i++) {
    const producerId = i % 2 ? "a" : "b";
    const sequence = Math.floor(i / 2) + 1;
    records.push(journal.append({
      sessionId: "stream", producerId, sequence, operationId: producerId, attemptId: producerId + ":1",
      payload: sequence === 1 ? { kind: "start", label: producerId }
        : sequence === 4096 ? { kind: "finish", outcome: "ended" }
        : { kind: "progress", unit: "packages", value: sequence, total: 4096 },
    }, Math.floor(i / 4))!);
  }
  return { records, window: journal.window(), head: journal.viewer().snapshot().facts! };
}

export function invalidBatches() {
  const [first, second] = coldInstall;
  const base = checkpoint(first.sessionId);
  const started = reference([first])[1];
  const bad = (patch: Partial<InstallRecord>) => batch(base, [first, { ...second, ...patch }]);
  const unknown = fromBinary(InstallBatchSchema, batch(base, [first]));
  unknown.records[0].payload = { case: undefined };
  const diagnostic = fromBinary(InstallBatchSchema, batch(base, [first]));
  diagnostic.records[0].diagnostic = "unknown";
  return [
    toBinary(InstallBatchSchema, unknown), toBinary(InstallBatchSchema, diagnostic),
    batch({ ...base, version: 2 }, []),
    batch({ ...base, incomplete: true }, []),
    batch({ ...started, position: 2n, attempts: [...started.attempts, ...started.attempts] }, []),
    batch({ ...started, cache: "unknown" }, []),
    bad({ sessionId: "different" }), bad({ position: 1 }), bad({ position: 3 }),
    bad({ sequence: 0 }), bad({ atMs: first.atMs - 1 }), bad({ atMs: NaN }),
    bad({ payload: { kind: "progress", unit: "tasks", value: 5, total: 1 } }),
    bad({ payload: { kind: "inconsistent", unit: "bytes", value: 1, total: 2 } }),
    bad({ payload: { kind: "summary", packages: 2 ** 53 } }),
    batch(base, Array.from({ length: 257 }, (_, i) => ({ ...first, sequence: i + 1, position: i + 1 }))),
    new Uint8Array([10, 2, 8]), new Uint8Array(1048577),
  ];
}
