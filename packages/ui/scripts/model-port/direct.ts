import { activateCoverage, coverageReport } from "../../../code-core/src/coverage";
import { reduceInstall, type InstallRecord, type InstallFacts } from "../../../code-core/src/install-journal";

export type Work =
  | { model: "coverage"; request: {
      version: number; reportId: string;
      files: { path: string; covered: number; total: number }[];
      actions: [{ reportId: string; path: string }];
    } }
  | { model: "install"; base: Omit<InstallFacts, "attempts"> & {
      attempts: [string, NonNullable<ReturnType<InstallFacts["attempts"]["get"]>>][];
    }; last?: InstallRecord; records: InstallRecord[] };

export function prepare(work: Work) {
  if (work.model === "coverage") {
    const { files, actions } = work.request;
    return () => {
      const initial = coverageReport(files);
      const change = activateCoverage(initial, { directory: "", localPath: null }, actions[0].path, false)!;
      return { initial, change, result: coverageReport(files, change.viewer.directory) };
    };
  }
  const base: InstallFacts = { ...work.base, attempts: new Map(work.base.attempts) };
  return () => work.records.reduce(reduceInstall, base);
}
