// Summarize each suite in the latest build.
type Run = {
  name: string;
  passed: number;
  total: number;
};

const builds: Run[] = [
  { name: "compiler", passed: 24_101, total: 24_108 },
  { name: "runtime", passed: 9_947, total: 9_947 },
];

export function summary(run: Run) {
  const missed = run.total - run.passed;
  if (missed < 0) throw new Error("Invalid run");

  return {
    name: run.name,
    passRate: run.passed / run.total,
    status: missed === 0 ? "passed" : "review",
  };
}

console.table(builds.map(summary));
