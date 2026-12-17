import { useState } from "react";
import { GitCompare } from "../lib/icons";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { FailureInspector, type TestObservation } from "../components/failure-inspector";
import { ReleaseComparison, type ReleaseComparisonProps, type SuiteRelease } from "../components/release-comparison";
import { build, digest, labels as inspectorLabels, observe, resultOf, results, suite } from "./fixtures/test262";
import baseline from "./fixtures/test262-baseline.json";
import { releaseFocus } from "./fixtures/focus";

const labels = {
  rate: "Pass rate change", policy: "Skips count toward the total. New issues previously passed and now report failures or errors.",
  points: "percentage points", excluded: "Excluded", compliance: "Met expectations", new: "New issues", fixed: "Fixed",
  persistent: "Persistent", unreported: "Unreported", other: "Other changes", empty: "No cases in this group",
  unavailable: "Release unavailable",
};

async function loadReleases(): Promise<SuiteRelease[]> {
  const current = await results();
  const overrides = new Map(baseline.changes.map(row => [row.id, row]));
  const earlier = current.map(row => {
    const previous = overrides.get(row.id);
    if (!previous) return row;
    const { id, status, message } = previous;
    if (status !== "pass" && status !== "fail" && status !== "skip" && status !== "error") throw new Error(status);
    return resultOf([id, status, message]);
  });
  return [
    { id: baseline.digest, label: baseline.build, excluded: null, results: earlier },
    { id: digest, label: build, excluded: 0, compliance: 1, results: current },
  ];
}

function Review({ releases, real }: { releases: SuiteRelease[]; real?: boolean }) {
  const [pair, setPair] = useState({ baseline: releases[0]!.id, candidate: releases[1]!.id });
  const [open, setOpen] = useState<TestObservation | null>(null);
  const select: ReleaseComparisonProps["onOpen"] = (releaseId, resultId) => {
    const run = releases.find(item => item.id === releaseId)!;
    const result = run.results.find(row => row.id === resultId)!;
    setOpen(real ? observe(result, run.label, run.id) : {
      runId: run.id, runLabel: run.label, result, original: { id: "1", label: "Original" },
    });
  };
  return (
    <section className="mx-auto max-w-3xl rounded-xl border border-border bg-card shadow-xs">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-6">
        <h1 className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight">
          <GitCompare size={18} aria-hidden />{real ? "Test262" : "Sample suite"}
        </h1>
        <span className="font-mono text-xs text-muted-foreground">{real ? `Suite ${suite.slice(0, 12)}` : "Synthetic cases"}</span>
      </header>
      <div className="p-4 sm:p-6">
        <FailureInspector observation={open} labels={{ ...inspectorLabels, back: "Back to comparison" }} onBack={() => setOpen(null)}>
          <ReleaseComparison releases={releases} baselineId={pair.baseline} candidateId={pair.candidate} labels={labels}
            onOpen={select} onChange={(side, id) => setPair({ ...pair, [side]: id })} />
        </FailureInspector>
      </div>
    </section>
  );
}

const meta = {
  title: "Software Engineering/Testing/Release comparison",
  component: ReleaseComparison,
  args: { releases: [], labels, baselineId: "", candidateId: "", onOpen: () => {}, onChange: () => {} },
} satisfies Meta<typeof ReleaseComparison>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Test262: Story = {
  loaders: [async () => ({ releases: await loadReleases() })],
  render: (_, { loaded }) => <Review releases={loaded["releases"]} real />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const group = (name: string) => canvas.getByRole("button", { name });
    await expect(group("Fixed 6")).toBeVisible();
    await expect(group("Other changes 155")).toBeVisible();
    await userEvent.click(group("Persistent 42"));
    const strict = group("Candidate · Failed · default-property-not-set-own.js strict mode");
    strict.focus();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByRole("link", { name: "Line 31" })).toBeVisible();
    await userEvent.click(group("Back to comparison"));
    await expect(strict).toHaveFocus();
    await userEvent.click(group("New issues 52"));
    releaseFocus();
  },
};

const samples: SuiteRelease[] = [
  { id: "1", label: "v1 · e04bcc9", excluded: 1, results: [
    { id: "strict", label: "import.js", detail: "strict", outcome: "failed" },
    { id: "default", label: "import.js", detail: "default", outcome: "passed" },
    { id: "old", label: "module.js", caseId: "module", outcome: "errored" },
  ] },
  { id: "2", label: "v2 · a482c57", excluded: 0, results: [
    { id: "default", label: "import.js", detail: "default", outcome: "failed" },
    { id: "new", label: "namespace.js", caseId: "module", outcome: "passed" },
  ] },
  { id: "3", label: "v3 · 52532a0", excluded: 4, results: [] },
];

export const UnequalSuites: Story = {
  render: () => <Review releases={samples} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Fixed 1" }));
    await expect(canvas.getByText("module.js")).toBeVisible();
    await expect(canvas.getByText("namespace.js")).toBeVisible();
    await userEvent.selectOptions(canvas.getByRole("combobox", { name: "Candidate" }), "3");
    await expect(canvas.getByRole("button", { name: "Unreported 3" })).toBeVisible();
    await userEvent.selectOptions(canvas.getByRole("combobox", { name: "Candidate" }), "2");
    releaseFocus();
  },
};
