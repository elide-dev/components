import { createInstallJournal, type InstallObservation } from "../install-journal.js";

// Synthetic reconstruction of #79. Times are coordinator elapsed milliseconds.
// Source clocks deliberately disagree across producers.
export function syntheticMaven() {
  const journal = createInstallJournal("cold-cache");
  const sequences = new Map<string, number>();
  function emit(atMs: number, operationId: string, payload: InstallObservation["payload"], producerId = "cli") {
    const sequence = (sequences.get(producerId) ?? 0) + 1;
    sequences.set(producerId, sequence);
    journal.append({
      sessionId: "cold-cache", producerId, sequence, operationId, attemptId: operationId + "-1",
      sourceMs: atMs + (producerId === "cli" ? 500 : 0), payload,
    }, atMs);
  }
  emit(0, "install", { kind: "start", label: "Install" });
  emit(4, "maven", { kind: "start", label: "Resolve dependencies", parentId: "install" });
  emit(10, "install", { kind: "cache", state: "cold" });
  emit(20, "guava", { kind: "start", label: "Fetch guava", parentId: "maven" }, "worker");
  emit(22, "gson", { kind: "start", label: "Fetch gson", parentId: "maven" }, "worker");
  emit(30, "guava", { kind: "progress", value: 500_000, total: 3_000_000, unit: "bytes" }, "worker");
  emit(45, "gson", { kind: "progress", value: 100_000, total: 300_000, unit: "bytes" }, "worker");
  emit(50, "maven", { kind: "progress", value: 40, total: 100, unit: "percent" });
  emit(65, "guava", { kind: "progress", value: 1_500_000, total: 3_000_000, unit: "bytes" }, "worker");
  emit(70, "maven", { kind: "progress", value: 60, total: 100, unit: "percent" });
  emit(75, "gson", { kind: "progress", value: 300_000, total: 300_000, unit: "bytes" }, "worker");
  emit(80, "gson", { kind: "finish", outcome: "passed" }, "worker");
  emit(83, "guava", { kind: "progress", value: 3_000_000, total: 3_000_000, unit: "bytes" }, "worker");
  emit(88, "guava", { kind: "finish", outcome: "passed" }, "worker");
  emit(90, "maven", { kind: "transfersComplete" });
  for (const coordinate of ["guava", "gson", "failureaccess"]) {
    emit(95, "maven", { kind: "package", coordinate });
  }
  emit(95, "maven", { kind: "summary", packages: 3 });
  emit(97, "maven", { kind: "finish", outcome: "passed" });
  emit(100, "verify", { kind: "start", label: "Verify checksums", parentId: "install" });
  emit(105, "verify", { kind: "finish", outcome: "passed" });
  emit(110, "install", { kind: "finish", outcome: "passed" });
  return journal.recording();
}
