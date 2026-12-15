import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { TableOfContents } from "../components/table-of-contents";

const meta = {
  title: "Software Engineering/Docs/TableOfContents",
  id: "composites-tableofcontents",
  component: TableOfContents,
  parameters: { layout: "padded" },
} satisfies Meta<typeof TableOfContents>;

export default meta;
type Story = StoryObj<typeof meta>;

const items = [
  { id: "overview", label: "Overview" },
  { id: "installation", label: "Installation" },
  { id: "quickstart", label: "Quickstart" },
  { id: "configuration", label: "Configuration" },
  { id: "faq", label: "FAQ" },
];

export const Default: Story = {
  args: {
    items,
    // Controlled here so the story renders deterministically without a real
    // scrollable page for IntersectionObserver to spy on.
    activeId: "installation",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const active = canvas.getByRole("link", { name: "Installation" });
    await expect(active.getAttribute("aria-current")).toBe("location");
    const inactive = canvas.getByRole("link", { name: "Overview" });
    await expect(inactive.getAttribute("aria-current")).toBe(null);
  },
};

const methodItems = [
  { id: "readfile", label: "readFile()" },
  { id: "writefile", label: "writeFile()" },
  { id: "mkdir", label: "mkdir()" },
  { id: "rmdir", label: "rmdir()", depth: 1 },
];

export const Mono: Story = {
  args: {
    items: methodItems,
    activeId: "writefile",
    variant: "mono",
    title: "Methods",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const active = canvas.getByRole("link", { name: "writeFile()" });
    await expect(active.getAttribute("aria-current")).toBe("location");
  },
};

const notes = [
  {
    title: "From a failed test to its source",
    summary: "Open a failing assertion at the exact revision that ran. Returning to the report restores your filters, page and place in the list.",
    changes: ["Jump between marked ranges with the keyboard.", "Find untested paths in a map sized by executable lines."],
  },
  {
    title: "Compare benchmark runs",
    summary: "Read baseline and candidate timings on the same scale. Each comparison shows its units and sample count.",
    changes: ["Spot a regression even when both runs are fast.", "See gaps when the runner skipped a sample."],
  },
  {
    title: "Review API changes",
    summary: "Follow a symbol from the release notes to its declaration. Versioned links keep the original signature in view.",
    changes: ["Compare parameter lists between releases.", "Check deprecation notes before upgrading."],
  },
];

const releases = [
  { id: "release-16", label: "Version 1.6", date: { label: "Dec 12, 2026", dateTime: "2026-12-12" } },
  { id: "release-15", label: "Version 1.5", date: { label: "Oct 21, 2026", dateTime: "2026-10-21" } },
  { id: "release-14", label: "Version 1.4", date: { label: "Sep 3, 2026", dateTime: "2026-09-03" } },
];

export const ReleaseTimeline: Story = {
  args: { items: releases, variant: "release", title: "Release archive" },
  render: args => (
    <div className="mx-auto grid max-w-3xl gap-8 sm:grid-cols-[10rem_minmax(0,1fr)]">
      <TableOfContents {...args} className="self-start sm:sticky sm:top-8" />
      <div>
        {releases.map((release, i) => (
          <section key={release.id} id={release.id}
            className="scroll-mt-8 border-b border-border py-8 first:pt-0 last:border-0">
            <div className="flex items-center gap-3 font-mono text-xs">
              <span className="rounded bg-muted px-2 py-1">{release.label}</span>
              <time dateTime={release.date.dateTime} className="text-muted-foreground">{release.date.label}</time>
            </div>
            <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight">{notes[i]!.title}</h2>
            <p className="mt-2 leading-7">{notes[i]!.summary}</p>
            <ul className="mt-4 list-disc space-y-1 ps-5 text-sm leading-6 text-muted-foreground">
              {notes[i]!.changes.map(change => <li key={change}>{change}</li>)}
            </ul>
          </section>
        ))}
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const link = canvas.getByRole("link", { name: /Version 1.5/ });
    await expect(link).toHaveAttribute("href", "#release-15");
    await expect(link).toHaveTextContent("Oct 21, 2026");
    await expect(await canvas.findByRole("link", { current: "location" })).toBeVisible();
  },
};

export const Changelog: Story = {
  args: {
    title: "Changelog",
    variant: "release",
    activeId: "story",
    items: [
      { id: "story", label: "v1.7.0", detail: "Release story" },
      { id: "notes", label: "Release notes", detail: "v1.7.0" },
      { id: "earlier", label: "Earlier releases", detail: "1.6.4 – 1.3" },
    ],
  },
  decorators: [(Story) => <div className="w-48"><Story /></div>],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const link = canvas.getByRole("link", { name: "v1.7.0 Release story" });
    await expect(link).toHaveAttribute("aria-current", "location");
    await expect(link).toHaveAttribute("href", "#story");
  },
};

const examples = [
  "$ bun run build\n\n  14 modules  →  dist/index.js\n   1 entry    →  dist/cli.js",
  '$ bun test resolve.test.ts\n\n  prefers local modules\n  Expected  "./math.ts"\n  Received  "./math.js"',
  '$ git diff -- resolve.ts\n\n- const ext = [".js", ".ts"];\n+ const ext = [".ts", ".js"];\n\n$ bun test resolve.test.ts\n  4 passed, 0 failed',
];

const steps = [
  { id: "tour-build", label: "Build", detail: "Compile the project and inspect the emitted modules." },
  { id: "tour-test", label: "Test", detail: "Select the first failing case and open its assertion." },
  { id: "tour-review", label: "Review", detail: "Review the changed lines and compare the rerun." },
];

export const BoundedTour: Story = {
  args: { items: steps, title: "Project tour", variant: "tour", activationOffset: 80 },
  render: args => (
    <div className="mx-auto grid max-w-3xl gap-8 sm:grid-cols-[10rem_minmax(0,1fr)]">
      <TableOfContents {...args} className="self-start sm:sticky sm:top-8" />
      <div>
        <p className="mb-6 text-sm text-muted-foreground">From source to a verified change</p>
        {steps.map((step, i) => (
          <section key={step.id} id={step.id} className="scroll-mt-8 border-t border-border py-6">
            <span className="font-mono text-xs text-muted-foreground">0{i + 1}</span>
            <h2 className="my-3 font-display text-2xl font-semibold">{step.label}</h2>
            <p>{step.detail}</p>
            <pre className="mt-4 rounded-lg bg-muted p-4 font-mono text-xs leading-6 whitespace-pre-wrap wrap-anywhere">{examples[i]}</pre>
          </section>
        ))}
        <p className="border-t border-border py-6 text-sm text-muted-foreground">End of tour</p>
      </div>
    </div>
  ),
};
