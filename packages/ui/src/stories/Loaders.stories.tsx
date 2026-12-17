import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { Button } from "../components/button";
import { FadeIn, Loadable, LoadingBar, type LoadingBarState, ProgressBar, Skeleton, SkeletonText, Spinner } from "../components/loaders";

const meta = {
  title: "Primitives/Loaders",
  component: ProgressBar,
  args: { label: "Build", value: 0.62 },
  parameters: { layout: "padded" },
  render: args => <div className="w-80"><ProgressBar {...args} /></div>,
} satisfies Meta<typeof ProgressBar>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Every loader at rest together: what a page might show while a report loads. */
export const Overview: Story = {
  render: () => (
    <div className="relative grid w-96 gap-4 overflow-hidden rounded-lg border border-border bg-card p-5">
      <LoadingBar state="loading" value={0.4} placement="container" label="Loading report" />
      <span className="inline-flex items-center gap-2 text-sm text-muted-foreground"><Spinner size="sm" label="" /> Loading report</span>
      <ProgressBar label="Tests run" value={0.72} tone="good" />
      <div className="flex items-center gap-3" aria-busy="true">
        <Skeleton shape="circle" width={28} />
        <Skeleton width="50%" />
      </div>
      <SkeletonText lines={2} />
      <Loadable loading={false}><p className="text-sm">312 files, 94.2% of lines covered.</p></Loadable>
    </div>
  ),
};

/** Known progress: the brand gradient fill on a recessed track. */
export const Determinate: Story = {};

/** No value: a short run sweeps across; with reduced motion it holds still and breathes. */
export const Indeterminate: Story = { args: { value: undefined, label: "Resolving dependencies" } };

/** Colour carries outcome: vivid green for good, amber for warnings, neutral for plain progress. */
export const Tones: Story = {
  render: () => (
    <div className="grid w-80 gap-4">
      <ProgressBar label="Brand" value={0.62} />
      <ProgressBar label="Tests passing" value={0.94} tone="good" />
      <ProgressBar label="Quota used" value={0.81} tone="warn" />
      <ProgressBar label="Files scanned" value={0.4} tone="neutral" />
    </div>
  ),
};

export const Sizes: Story = {
  render: () => (
    <div className="grid w-80 gap-4">
      <ProgressBar label="Thin" value={0.5} size="thin" />
      <ProgressBar label="Default" value={0.5} />
      <ProgressBar label="Large" value={0.5} size="lg" valueText="4 of 8 artifacts" />
    </div>
  ),
};

export const Spinners: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-6">
      <Spinner size="sm" />
      <Spinner />
      <Spinner size="lg" tone="brand" label="Loading results" />
      <span className="inline-flex items-center gap-2 text-sm text-muted-foreground"><Spinner size="sm" label="" /> Indexing 1,204 symbols</span>
      <Button disabled><Spinner size="sm" label="" /> Deploying</Button>
    </div>
  ),
};

/** Skeleton shapes compose into the layout that is coming: here, a result card. */
export const Skeletons: Story = {
  render: () => (
    <div className="grid w-96 gap-4 rounded-lg border border-border bg-card p-5" aria-busy="true">
      <div className="flex items-center gap-3">
        <Skeleton shape="circle" width={36} />
        <div className="grid flex-1 gap-2">
          <Skeleton width="45%" />
          <Skeleton width="28%" />
        </div>
        <Skeleton shape="pill" />
      </div>
      <Skeleton shape="block" height="7rem" />
      <SkeletonText lines={3} />
    </div>
  ),
};

function LoadingBarDemo({ initial }: { initial: LoadingBarState }) {
  const [state, setState] = React.useState<LoadingBarState>(initial);
  return (
    <div className="relative grid h-40 w-[32rem] place-items-center overflow-hidden rounded-lg border border-border bg-card">
      <LoadingBar state={state} placement="container" label="Loading page" />
      <div className="flex gap-3">
        <Button variant="outline" onClick={() => setState("loading")}>Start</Button>
        <Button onClick={() => setState("done")}>Finish</Button>
      </div>
    </div>
  );
}

/** The burn: a thin trail with a glowing head that eases towards the end and never claims done until it is. */
export const LoadingBarBurn: Story = {
  name: "Loading bar",
  render: () => <LoadingBarDemo initial="loading" />,
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("progressbar", { name: "Loading page" })).toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Finish" }));
    await expect(canvas.queryByRole("progressbar")).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Start" }));
    await expect(canvas.getByRole("progressbar", { name: "Loading page" })).toBeInTheDocument();
  },
};

export const LoadingBarDeterminate: Story = {
  name: "Loading bar, known progress",
  render: () => (
    <div className="relative h-24 w-[32rem] overflow-hidden rounded-lg border border-border bg-card">
      <LoadingBar state="loading" value={0.7} placement="container" label="Uploading" />
    </div>
  ),
};

/** Open in its own tab and scroll: the burn follows the document's scroll position, by CSS alone. */
export const ScrollBurn: Story = {
  name: "Scroll burn",
  parameters: { layout: "fullscreen" },
  render: () => (
    <>
      <LoadingBar mode="scroll" />
      <article className="mx-auto max-w-[68ch] space-y-6 px-6 py-10">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Project guide</h1>
        {Array.from({ length: 24 }, (_, i) => (
          <p key={i} className="leading-relaxed text-muted-foreground">
            Section {i + 1}. Elide runs JavaScript, TypeScript, Python and JVM languages in one process, sharing objects
            without serialization. Build, test and ship from a single toolchain.
          </p>
        ))}
      </article>
    </>
  ),
};

function TransitionsDemo() {
  const [key, setKey] = React.useState(0);
  return (
    <div className="grid w-80 gap-4">
      <Button variant="outline" onClick={() => setKey(k => k + 1)}>Replay</Button>
      <div key={key} className="grid gap-2">
        {(["fade", "rise", "scale"] as const).map((effect, i) => (
          <FadeIn key={effect} effect={effect} delay={i * 60} className="rounded-md border border-border bg-card px-3 py-2 font-mono text-sm">
            {effect}
          </FadeIn>
        ))}
      </div>
    </div>
  );
}

/** Content arrives with a short transition, by CSS alone; siblings stagger with a delay. */
export const Transitions: Story = { render: () => <TransitionsDemo /> };

function LoadableDemo() {
  const [loading, setLoading] = React.useState(true);
  return (
    <div className="grid w-96 gap-4">
      <Button variant="outline" onClick={() => setLoading(value => !value)}>{loading ? "Load" : "Reload"}</Button>
      <Loadable loading={loading} effect="rise" className="rounded-lg border border-border bg-card p-5">
        <h2 className="font-display text-lg font-semibold">Coverage</h2>
        <p className="mt-1 text-sm text-muted-foreground">94.2% of lines across 312 files.</p>
      </Loadable>
    </div>
  );
}

/** A region shows skeletons and is busy while loading, then its content rises in. */
export const LoadableRegion: Story = {
  name: "Loadable",
  render: () => <LoadableDemo />,
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.queryByRole("heading", { name: "Coverage" })).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Load" }));
    await expect(canvas.getByRole("heading", { name: "Coverage" })).toBeInTheDocument();
  },
};
