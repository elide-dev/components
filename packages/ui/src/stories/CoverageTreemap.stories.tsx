import { useReportSource } from "./software-engineering/use-report-source";
import { ChartNoAxesColumn } from "../lib/icons";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { CoverageTreemap, type CoverageTreemapProps } from "../components/coverage-treemap";
import { SourceInspector, type SourceInspection } from "../components/source-inspector";
import { compilerFiles, compilerProject } from "./fixtures/coverage";
import { releaseFocus } from "./fixtures/focus";
import { Report } from "./software-engineering/Report";

const excerpts: Record<string, Pick<SourceInspection, "code" | "startLine" | "marks" | "insights">> = {
  "resolve.ts": {
    code: 'if (exists(local)) return local\nreturn resolvePackage(name)', startLine: 40,
    marks: [{ id: "miss", start: 41, end: 41, label: "Uncovered · 0 hits" }],
    insights: { coverage: { 40: { hits: 8 }, 41: { hits: 0 } } },
  },
  "parser.ts": {
    code: "if (!token) return null", startLine: 8,
    marks: [{ id: "miss", start: 8, end: 8, label: "Uncovered · 0 hits" }],
    insights: { coverage: { 8: { hits: 0 } } },
  },
  "cache.ts": {
    code: "return cache.get(key)", startLine: 15,
    marks: [{ id: "hit", start: 15, end: 15, label: "Covered · 3 hits" }],
    insights: { coverage: { 15: { hits: 3 } } },
  },
};

function Explorer(props: CoverageTreemapProps) {
  const sources = new Map(props.files.flatMap(({ path, covered, total }) => {
    const excerpt = Object.hasOwn(excerpts, path) && excerpts[path];
    return excerpt ? [[path, {
      ...excerpt, path, revision: "fixture-v1", lang: "ts",
      origin: `${path} · ${covered} / ${total} lines covered`,
    }] as const] : [];
  }));
  const { inspector, open } = useReportSource("compiler-coverage-v1", sources);
  return (
    <Report icon={ChartNoAxesColumn} title="Line coverage" subtitle="Unit tests · Tile area shows executable lines">
      <SourceInspector {...inspector} id="coverage-source" backLabel="Back to coverage">
        <CoverageTreemap {...props} onSelect={open} />
      </SourceInspector>
    </Report>
  );
}

const meta = {
  title: "Software Engineering/Coverage/Treemap",
  component: CoverageTreemap,
  args: { files: compilerFiles, label: "Compiler" },
} satisfies Meta<typeof CoverageTreemap>;
export default meta;
type Story = StoryObj<typeof meta>;

export const ByFile: Story = {
  render: args => <Explorer {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("· 184 / 200")).toBeVisible();
    for (const name of [/^resolve\.ts 84\.0% · 63 \/ 75 · 12 missed/, "resolve.ts"]) {
      const button = canvas.getByRole("button", { name });
      button.focus();
      await userEvent.keyboard("{Enter}");
      await expect(canvasElement.querySelector("#coverage-source-L41")).toBeVisible();
      await userEvent.click(canvas.getByRole("button", { name: "Back to coverage" }));
      await expect(button).toHaveFocus();
      await expect(button).toHaveAttribute("aria-pressed", "true");
    }
    releaseFocus();
  },
};

/** Red through amber to green, from the theme's coverage colors. */
export const CoverageRange: Story = {
  render: args => (
    <Report icon={ChartNoAxesColumn} title="Line coverage" subtitle="Tile area shows executable lines · Files ranked by missed lines">
      <CoverageTreemap {...args} />
    </Report>
  ),
  args: { files: [
    ...compilerFiles,
    { path: "emitter.ts", covered: 30, total: 60 },
    { path: "watch.ts", covered: 0, total: 48 },
    { path: "worker.ts", covered: 10, total: 40 },
    { path: "types.d.ts", covered: 0, total: 0 },
    { path: "generated.ts", covered: null, total: null },
  ] },
  play: async ({ canvasElement }) => {
    // Check the rendered colors in either theme, independent of CSS color syntax.
    const canvas = within(canvasElement);
    const context = document.createElement("canvas").getContext("2d")!;
    const pixel = (name: RegExp) => {
      const tile = canvas.getByRole("button", { name });
      context.fillStyle = getComputedStyle(tile).backgroundColor;
      context.fillRect(0, 0, 1, 1);
      return context.getImageData(0, 0, 1, 1).data;
    };
    const samples = [/^watch\.ts /, /^worker\.ts /, /^emitter\.ts /, /^resolve\.ts /, /^parser\.ts /, /^cache\.ts /].map(pixel);
    const [none, full] = [samples[0], samples[5]];
    if (!none || !full) throw new Error("Missing color samples");
    // No coverage is red; complete coverage is green.
    await expect(none[0]!).toBeGreaterThan(none[1]!);
    await expect(full[1]!).toBeGreaterThan(full[0]!);
    // The scale keeps going above the 80% gate, so 90% and 100% read apart, even under red-green settings.
    await expect(new Set(samples.map(String)).size).toBe(samples.length);
  },
};

export const Directories: Story = {
  args: { files: [
    ...compilerFiles.map(file => ({ ...file, path: "src/" + file.path })),
    { path: "worker/pool.ts", covered: 8, total: 90 },
    { path: "worker/init.ts", covered: 0, total: 1 },
    { path: "types.d.ts", covered: 0, total: 0 },
    { path: "generated.ts", covered: null, total: null },
  ] },
};

/**
 * A release gate at 80%: the header reports pass or fail, the legend marks the gate, and
 * percentages round down so a file just short of it never reads as passing.
 */
export const ReleaseGate: Story = {
  args: { files: compilerProject, thresholds: { low: 0.5, high: 0.8 } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/target 80/)).toBeVisible();
    await expect(canvas.getByRole("button", { name: /^[0-9.]+% src\/ / })).toBeVisible();
  },
};

/** Hover or focus a tile for its counts, rank, share of missed lines and what covering it would do. */
export const Hovercard: Story = {
  args: { files: compilerProject, thresholds: { low: 0.5, high: 0.8 } },
  play: async ({ canvas }) => {
    const tile = canvas.getByRole("button", { name: /^worker\/pool\.ts / });
    await expect(tile).toHaveAccessibleName("worker/pool.ts 8.8% · 8 / 90 · 82 missed · #1 of 14");
    tile.focus();
    await expect(await canvas.findByText("26.8% of missed lines · 86.8% if covered")).toBeVisible();
  },
};

/** Folders show only as the wider gaps; files keep their labels. */
export const FilesOnly: Story = {
  args: { files: compilerProject, labels: "files" },
};

/** Boxes alone, for a compact panel. Names and figures stay in each tile's accessible name and card. */
export const BoxesOnly: Story = {
  args: { files: compilerProject, labels: "none" },
};

/** With labels left to auto, a small map draws boxes alone. */
export const Small: Story = {
  args: { files: compilerProject },
  render: args => <div className="w-72"><CoverageTreemap {...args} /></div>,
  play: async ({ canvas }) => {
    // The map measures itself after the first paint.
    await waitFor(() => expect(canvas.queryByRole("button", { name: /^[0-9.]+% src\/ / })).toBeNull());
    await expect(canvas.getByRole("button", { name: /^worker\/pool\.ts / })).toBeEmptyDOMElement();
  },
};

/** Tile area by missed lines: the untested files are the largest boxes. */
export const SizedByMissed: Story = {
  args: { files: compilerProject, size: "missed" },
};

/** Red-green color vision: vermilion, amber and blue, never passing through green. */
export const RedGreenColorVision: Story = {
  args: { files: compilerProject, thresholds: { low: 0.5, high: 0.8 } },
  render: args => <div data-eld-color-vision="deuteranopia"><CoverageTreemap {...args} /></div>,
};

/** Beneath a summary: files below the target listed, the rest behind their count, and a percentage only on tiles below it. */
export const Compact: Story = {
  args: { files: compilerProject, thresholds: { low: 0.5, high: 0.8 }, density: "compact", summarized: true, tileValues: "below", hoverDetail: false },
};
