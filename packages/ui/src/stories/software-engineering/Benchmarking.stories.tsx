import { Timer } from "lucide-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { Report } from "./Report";

const timings = [
  { task: "Parse sources", baseline: 40, candidate: 30 },
  { task: "Resolve imports", baseline: 20, candidate: 22 },
  { task: "Emit modules", baseline: 15, candidate: 15 },
];
const max = Math.max(...timings.flatMap(row => [row.baseline, row.candidate]));

function Comparison() {
  return (
    <Report icon={Timer} title="Build benchmark" subtitle="Median of 30 runs · Lower is better">
      {timings.map(({ task, baseline, candidate }) => {
        const delta = Math.round(100 * (candidate - baseline) / baseline);
        const tone = delta > 0 ? "text-[var(--danger-emphasis)]" : delta < 0 ? "text-[var(--success-emphasis)]" : "";
        return (
          <figure key={task} className="space-y-2">
            <figcaption className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
              {task}
              <span className={tone}>
                {delta === 0 ? "Unchanged" : `${Math.abs(delta)}% ${delta > 0 ? "slower" : "faster"}`}
              </span>
            </figcaption>
            {(["Baseline", "Candidate"] as const).map(label => {
              const before = label === "Baseline";
              const ms = before ? baseline : candidate;
              return (
                <div key={label} className="flex items-center gap-3 text-xs">
                  <span className="w-16 text-muted-foreground">{label}</span>
                  <div aria-hidden className="grow">
                    <div className={`h-2.5 rounded-sm ${before ? "bg-muted-foreground" : "bg-[var(--primary-emphasis)]"}`}
                      style={{ width: `${100 * ms / max}%` }} />
                  </div>
                  <span className="font-mono">{ms} ms</span>
                </div>
              );
            })}
          </figure>
        );
      })}
    </Report>
  );
}

export default {
  title: "Software Engineering/Benchmarking/Comparison",
  tags: ["experimental"],
  component: Comparison,
} satisfies Meta<typeof Comparison>;

export const BuildPhases: StoryObj<typeof Comparison> = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const label of ["25% faster", "10% slower", "Unchanged"]) {
      await expect(canvas.getByText(label)).toBeVisible();
    }
  },
};
