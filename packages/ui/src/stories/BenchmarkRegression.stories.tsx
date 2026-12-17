import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { BenchmarkRegression, type BenchmarkRegressionProps, type BenchmarkRun } from "../components/benchmark-regression";
import { TrendDetail } from "../components/trend-detail";
import { Disclosure } from "../lib/disclosure";
import { startupTrend } from "./fixtures/trend";
import { releaseFocus } from "./fixtures/focus";

const labels = {
  lower: "↓ better", higher: "↑ better", interval: "Observed range", missing: "Missing samples",
  platform: "Different machines", toolchain: "Different toolchains", overlap: "Ranges overlap",
  uncertain: "Insufficient evidence", samples: "samples", reproduce: "Reproduce comparison",
};

const runs = startupTrend.samples.map(sample => {
  const values = sample.value === null ? [] : [-8, -5, -2, 0, 2, 5, 8].map(d => (sample.value! * 10 + d) / 10);
  return {
    revision: sample.id, platform: "Linux · AMD EPYC 7543", toolchain: "GraalVM 25",
    count: values.length, value: sample.value, values,
    interval: values.length ? [values[0]!, values[values.length - 1]!] as const : undefined,
    samplesHref: values.length ? `#samples-${sample.id}` : undefined,
  };
});

function pair(baseline: BenchmarkRun, candidate: BenchmarkRun): BenchmarkRegressionProps {
  return {
    label: "Median startup", unit: startupTrend.unit, better: "lower", labels, baseline, candidate,
    rangeHref: `#range-${baseline.revision}-${candidate.revision}`,
    command: `bun run bench startup --base ${baseline.revision} --head ${candidate.revision}`,
  };
}

function Evidence({ rangeHref, baseline, candidate, unit }: BenchmarkRegressionProps) {
  return (
    <Disclosure summary="Sample data · Revision range and raw timings" className="mt-3">
      <div id={rangeHref.slice(1)} className="grid gap-2">
        <strong>{baseline.revision} → {candidate.revision}</strong>
        {runs.filter(run => run.revision === baseline.revision || run.revision === candidate.revision).map(run => (
          <p key={run.revision} id={run.samplesHref?.slice(1)} className="font-mono wrap-anywhere target:bg-info-soft">
            {run.revision} · {run.values.length ? `${run.values.join(", ")} ${unit}` : "No samples"}
          </p>
        ))}
      </div>
    </Disclosure>
  );
}

const meta = {
  title: "Software Engineering/Benchmarking/Regression",
  component: BenchmarkRegression,
  args: pair(runs[10]!, runs[11]!),
  decorators: [Story => (
    <div className="mx-auto max-w-2xl rounded-dense border border-border bg-card px-4 py-2.5">
      <Story />
    </div>
  )],
  render: args => <><BenchmarkRegression {...args} /><Evidence {...args} /></>,
} satisfies Meta<typeof BenchmarkRegression>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Startup: Story = {};

function Pinned() {
  const [base, setBase] = useState(runs[10]!);
  const [head, setHead] = useState(runs[11]!);
  const comparison = pair(base, head);
  const button = "min-h-9 cursor-pointer rounded-md border border-border px-2 text-xs font-medium hover:bg-muted disabled:cursor-default disabled:opacity-50";
  return (
    <>
      <TrendDetail {...startupTrend} samples={startupTrend.samples.map(point => ({ ...point, href: undefined }))}
        actions={point => {
          const run = runs.find(item => item.revision === point.id)!;
          return (
            <div className="flex flex-wrap gap-2">
              <button type="button" className={button} disabled={base === run} onClick={() => setBase(run)}>Pin baseline</button>
              <button type="button" className={button} disabled={head === run} onClick={() => setHead(run)}>Pin candidate</button>
            </div>
          );
        }} />
      <BenchmarkRegression {...comparison} className="mt-5 border-t border-border pt-5" />
      <Evidence {...comparison} />
    </>
  );
}

export const PinRuns: Story = {
  render: () => <Pinned />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Regressed by 10%")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Pin candidate" }));
    await expect(canvas.getByText("Improved by 15%")).toBeVisible();
    await expect(canvas.getByRole("link", { name: "build-11…build-14" })).toHaveAttribute("href", "#range-build-11-build-14");
    await expect(canvas.getByText((_, el) => el?.tagName === "CODE" && /--base build-11 --head build-14/.test(el.textContent ?? ""))).toBeVisible();
    releaseFocus();
  },
};

export const Incompatible: Story = {
  args: pair(runs[10]!, { ...runs[11]!, platform: "macOS · Apple M4", toolchain: "GraalVM 24" }),
};

export const Overlap: Story = { args: pair(runs[10]!, runs[9]!) };
export const Missing: Story = { args: pair(runs[10]!, runs[7]!) };
