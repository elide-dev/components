import type { AnalysisFinding, AnalysisFindingsProps } from "../../components/analysis-findings";

export const labels: AnalysisFindingsProps["labels"] = {
  all: "All", new: "New", existing: "Existing", resolved: "Resolved",
  severity: "All severities", error: "Error", warning: "Warning", note: "Note", tool: "All tools",
  sort: "Sort by", priority: "Errors first", file: "File", rule: "Rule",
  missing: "No report received", clean: "Scan complete · No findings", partial: "Partial report",
  empty: "No matching findings", reveal: "Reveal selection", results: "Findings",
};

export const sources: Record<string, string> = {
  "bootstrap.ts": `declare function connect(
  port: string,
): void;

const config = { port: 443 };
connect(
  config.port,
);`,
  "pool.ts": `export function pool(size: number) {
  var limit = Math.min(size, 16);
  var idle = limit;
  return { limit, idle };
}`,
  "cache.ts": `const key = "compiler";
export const cache = new Map();`,
};

export const diagnostics: AnalysisFinding[] = [
  {
    id: "port-type", tool: "tsc", rule: "TS2345", severity: "error", status: "new",
    message: "A numeric port was passed to a string parameter.",
    path: "bootstrap.ts", line: 6, endLine: 8,
    related: [{ path: "bootstrap.ts", line: 2, message: "Parameter declared here" }],
  },
  {
    id: "unused-key", tool: "tsc", rule: "TS6133", severity: "error", status: "existing",
    message: "‘key’ is declared but its value is never read.", path: "cache.ts", line: 1,
  },
  {
    id: "limit", tool: "ESLint", rule: "no-var", severity: "warning", status: "existing",
    message: "Use let or const for ‘limit’.", path: "pool.ts", line: 2,
  },
  {
    id: "idle", tool: "ESLint", rule: "no-var", severity: "warning", status: "existing",
    message: "Use let or const for ‘idle’.", path: "pool.ts", line: 3,
  },
  {
    id: "config", tool: "ESLint", rule: "no-var", severity: "warning", status: "resolved",
    message: "Use let or const for ‘config’.", path: "bootstrap.ts", line: 5,
  },
];

// A second representation of the first build diagnostic. The host owns format conversion.
const sarif = {
  version: "2.1.0",
  runs: [{
    tool: { driver: { name: "tsc" } },
    results: [{
      ruleId: "TS2345", level: "error", baselineState: "new", fingerprints: { observation: "port-type" },
      message: { text: "A numeric port was passed to a string parameter." },
      locations: [{ physicalLocation: { artifactLocation: { uri: "bootstrap.ts" }, region: { startLine: 6, endLine: 8 } } }],
      relatedLocations: [{
        id: 1, message: { text: "Parameter declared here" },
        physicalLocation: { artifactLocation: { uri: "bootstrap.ts" }, region: { startLine: 2 } },
      }],
    }],
  }],
} as const;

export const sarifFindings: AnalysisFinding[] = sarif.runs.flatMap(run => run.results.map(result => {
  const location = result.locations[0].physicalLocation;
  return {
    id: result.fingerprints.observation, tool: run.tool.driver.name, rule: result.ruleId,
    severity: result.level, status: result.baselineState, message: result.message.text,
    path: location.artifactLocation.uri, line: location.region.startLine, endLine: location.region.endLine,
    related: result.relatedLocations.map(({ message, physicalLocation }) => ({
      message: message.text, path: physicalLocation.artifactLocation.uri, line: physicalLocation.region.startLine,
    })),
  };
}));
