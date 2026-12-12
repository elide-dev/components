import { Meter } from "@base-ui/react/meter";
import { ChartNoAxesColumn } from "lucide-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { StatStrip } from "../../components/stat-strip";
import { Report } from "./Report";

const files = [
  { file: "parser.ts", hits: 96, lines: 100 },
  { file: "resolve.ts", hits: 63, lines: 75 },
  { file: "cache.ts", hits: 25, lines: 25 },
];

function CoverageReport({ measured }: { measured: boolean }) {
  const total = files.reduce((sum, row) => sum + row.lines, 0);
  const covered = files.reduce((sum, row) => sum + row.hits, 0);
  return (
    <Report icon={ChartNoAxesColumn} title="Line coverage" subtitle="Compiler · Unit tests">
      {measured ? (
        <>
          <StatStrip stats={[
            { label: "Coverage", value: `${100 * covered / total}%`, emphasis: true },
            { label: "Covered lines", value: covered },
            { label: "Missed lines", value: total - covered },
          ]} />
          {files.map(({ file, hits, lines }) => (
            <Meter.Root key={file} value={hits} max={lines} locale="en"
              getAriaValueText={percent => `${hits} of ${lines} lines covered (${percent})`}>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                <Meter.Label className="font-mono">{file}</Meter.Label>
                <span className="tabular-nums">
                  <span className="me-3 text-muted-foreground">{hits} / {lines}</span>
                  <Meter.Value className="font-semibold" />
                </span>
              </div>
              <Meter.Track className="h-2 overflow-hidden rounded-full bg-muted">
                <Meter.Indicator className="h-full rounded-full bg-[var(--primary-emphasis)]" />
              </Meter.Track>
            </Meter.Root>
          ))}
        </>
      ) : <p className="text-sm">No coverage report was uploaded for this run.</p>}
    </Report>
  );
}

const meta = {
  title: "Software Engineering/Coverage/Line report",
  tags: ["experimental"],
  component: CoverageReport,
  args: { measured: true },
} satisfies Meta<typeof CoverageReport>;
export default meta;
type Story = StoryObj<typeof meta>;

export const ByFile: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("92%")).toBeVisible();
    await expect(canvas.getByRole("meter", { name: "resolve.ts" }))
      .toHaveAttribute("aria-valuetext", "63 of 75 lines covered (84%)");
  },
};

export const MissingReport: Story = {
  args: { measured: false },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole("meter")).toBeNull();
  },
};
