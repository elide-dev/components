import { useCallback, useEffect, useState } from "react";
import { addons } from "storybook/preview-api";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { fixtures, installFrame, recordings, reportFrame, type Fixture, type Frame, type reports } from "../../../packages/code-core/src/surfaces";
import { compilerFiles, compilerCases, modeCases } from "../../../packages/code-core/src/fixtures/reports";
import { CoverageTreemap } from "../../../packages/ui/src/components/coverage-treemap";
import { CoverageMeter } from "../../../packages/ui/src/components/coverage-meter";
import { SourceInspector } from "../../../packages/ui/src/components/source-inspector";
import { OutcomeBadge } from "../../../packages/ui/src/components/test-grid";
import { InstallRecording } from "../../../packages/ui/src/stories/software-engineering/InstallRecording";
import { useReportSource } from "../../../packages/ui/src/stories/software-engineering/use-report-source";
import { control } from "../../../packages/ui/src/lib/explorer-styles";

// The preview owns interactions. The manager requests a fresh snapshot whenever
// a panel mounts, the story changes or Controls replaces the fixture.
function useBridge(id: string, fixture: Fixture) {
  const [frame, setFrame] = useState<Frame>();
  const [nonce, setNonce] = useState("");
  useEffect(() => {
    const channel = addons.getChannel();
    const request = (story: string, token: string, name: string) => {
      if (story === id && name === fixture) setNonce(token);
    };
    channel.on("elide/surfaces/request", request);
    channel.emit("elide/surfaces/ready", id, fixture);
    return () => channel.off("elide/surfaces/request", request);
  }, [id, fixture]);
  useEffect(() => {
    if (frame && nonce) addons.getChannel().emit("elide/surfaces/frame", id, nonce, JSON.stringify(frame));
  }, [frame, nonce, id]);
  return setFrame;
}

function Report({ fixture, publish }: { fixture: typeof reports[number]; publish: (frame: Frame) => void }) {
  const [selected, select] = useState<string>();
  const [failed, filter] = useState(false);
  const coverage = fixture === "coverage";
  const cases = fixture === "testing" ? compilerCases : modeCases;
  const available = coverage ? ["resolve.ts"] : cases.filter(row => row.outcome === "failed").map(row => row.id);
  const sources = new Map(available.map(id => [id, {
    path: coverage ? "resolve.ts" : "resolve.test.ts", revision: "fixture-v1", lang: "ts",
    origin: id, startLine: coverage ? 41 : 31,
    code: coverage ? "return resolvePackage(name);" : 'expect(path).toBe("./math.ts");',
    marks: [{ id: "target", start: coverage ? 41 : 31, end: coverage ? 41 : 31, label: coverage ? "Uncovered" : "Failure" }],
  }]));
  const { inspector, open } = useReportSource(fixture, sources);
  const inspecting = !!inspector.inspection;
  useEffect(() => publish(reportFrame(fixture, selected, inspecting, failed)), [fixture, selected, inspecting, failed, publish]);
  if (fixture === "missing") return <CoverageMeter label="Compiler" covered={null} total={null} />;
  const visible = failed ? cases.filter(row => row.outcome === "failed") : cases;
  return <SourceInspector {...inspector} backLabel="Back to report">
    <div className="grid gap-4">
      {coverage ? <CoverageTreemap label="Compiler" files={compilerFiles} selectedPath={selected ?? null} onSelect={select} />
        : <>
          <button className={control} aria-pressed={failed} onClick={() => {
            if (!failed && selected && !sources.has(selected)) select(undefined);
            filter(!failed);
          }}>{failed ? "Show all" : "Failures only"}</button>
          {visible.map(row => <button type="button" className={control} key={row.id}
            aria-pressed={selected === row.id} onClick={() => select(row.id)}>
            {/* The soft badge fill needs a stable base over hovered and selected rows. */}
            <span className="inline-flex rounded bg-card"><OutcomeBadge outcome={row.outcome} /></span>{" "}
            {row.label} · {row.detail}
          </button>)}
        </>}
      <button type="button" className={control} disabled={!selected || !sources.has(selected)}
        onClick={() => selected && open(selected)}>Open source</button>
    </div>
  </SourceInspector>;
}

function Comparison({ id, fixture }: { id: string; fixture: Fixture }) {
  const publish = useBridge(id, fixture);
  const onFrame = useCallback((position: number, elapsed: number) => {
    if (fixture === "maven" || fixture === "cold" || fixture === "warm") publish(installFrame(fixture, position, elapsed));
  }, [fixture, publish]);
  return <section className="mx-auto grid max-w-2xl gap-5">
    <h1 className="text-lg font-semibold">Surface comparison · {fixture}</h1>
    {fixture === "maven" || fixture === "cold" || fixture === "warm"
      ? <InstallRecording records={recordings[fixture]} onFrame={onFrame} />
      : <Report fixture={fixture} publish={publish} />}
  </section>;
}

const meta = {
  title: "Software Engineering/Surfaces",
  parameters: { surfaces: true },
  args: { fixture: "coverage" },
  argTypes: { fixture: { options: fixtures, control: "select" } },
  render: ({ fixture }, context) => fixtures.includes(fixture)
    ? <Comparison key={context.id + fixture} id={context.id} fixture={fixture} /> : <p>Unavailable fixture</p>,
} satisfies Meta<{ fixture: Fixture }>;
export default meta;
type Story = StoryObj<{ fixture: Fixture }>;

export const Coverage: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("184 / 200 (92%)")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "resolve.ts" }));
    const open = canvas.getByRole("button", { name: "Open source" });
    await userEvent.click(open);
    await expect(canvas.getByText("fixture-v1")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Back to report" }));
    await expect(open).toHaveFocus();
  },
};
export const Tests: Story = {
  args: { fixture: "testing" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Failures only" }));
    const failure = canvas.getByRole("button", { name: /prefers local modules/ });
    await userEvent.click(failure);
    await userEvent.click(canvas.getByRole("button", { name: "Open source" }));
    await userEvent.click(canvas.getByRole("button", { name: "Back to report" }));
    await expect(failure).toHaveAttribute("aria-pressed", "true");
  },
};
export const Install: Story = { args: { fixture: "maven" } };
