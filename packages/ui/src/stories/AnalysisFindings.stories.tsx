import { useState } from "react";
import { ScanSearch } from "../lib/icons";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { AnalysisFindings, type AnalysisFindingsProps } from "../components/analysis-findings";
import { SourceInspector, type SourceInspection } from "../components/source-inspector";
import { diagnostics, labels, sarifFindings, sources } from "./fixtures/findings";
import { releaseFocus } from "./fixtures/focus";
import { Report } from "./software-engineering/Report";

function Review(props: AnalysisFindingsProps) {
  const [inspection, setInspection] = useState<SourceInspection | null>(null);
  return (
    <Report icon={ScanSearch} title="Static analysis" subtitle="Build 284 · 4a0c5a1 → 8b1cc09">
      <SourceInspector inspection={inspection} id="diagnostic" backLabel="Back to findings"
        onSelect={activeId => setInspection(current => current && { ...current, activeId })}
        onBack={() => setInspection(null)}>
        <AnalysisFindings {...props} onSelect={id => {
          const row = props.findings?.find(item => item.id === id);
          if (!row) return;
          const baseline = row.status === "resolved";
          const code = sources[row.path]!;
          setInspection({
            path: row.path, lang: "ts", revision: baseline ? "4a0c5a1" : "8b1cc09",
            code: baseline ? code.replace("const config", "var config") : code,
            origin: `${row.tool} · ${row.rule} · ${labels[row.status]} · ${row.path}`,
            activeId: row.id,
            marks: [
              { id: row.id, label: row.message, severity: row.severity === "note" ? undefined : row.severity,
                start: row.line, end: row.endLine ?? row.line },
              ...(row.related ?? []).map(location => ({
                id: `${location.path}-${location.line}`, start: location.line, end: location.endLine ?? location.line, label: location.message,
              })),
            ],
          });
        }} />
      </SourceInspector>
    </Report>
  );
}

const meta = {
  title: "Software Engineering/Testing/Analysis findings",
  component: AnalysisFindings,
  args: { findings: diagnostics, labels, onSelect: () => {} },
  render: args => <Review {...args} />,
} satisfies Meta<typeof AnalysisFindings>;
export default meta;
type Story = StoryObj<typeof meta>;

export const BuildDiagnostics: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "New 1" }));
    const result = canvas.getByRole("button", { name: "bootstrap.ts:6–8" });
    result.focus();
    await userEvent.keyboard("{Enter}");
    await expect(canvasElement.querySelector("#diagnostic-L7")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Next" }));
    await expect(canvas.getByText("Parameter declared here")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Back to findings" }));
    await expect(result).toHaveFocus();
    await expect(result).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getAllByRole("listitem")).toHaveLength(1);
    await userEvent.click(canvas.getByRole("button", { name: "All 5" }));
    releaseFocus();
  },
};

export const Sarif: Story = { args: { findings: sarifFindings } };
export const PartialReport: Story = { args: { findings: diagnostics.slice(0, 2), partial: true, total: 34 } };
export const CleanScan: Story = { args: { findings: [] } };
export const MissingReport: Story = { args: { findings: null } };
/** Without empty counts, the sort of a short list or the tool and rule; a dot marks a new finding. */
export const Compact: Story = { args: { density: "compact", status: "mark" } };
