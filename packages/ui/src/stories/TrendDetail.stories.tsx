import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { TrendDetail } from "../components/trend-detail";
import { releaseFocus } from "./fixtures/focus";
import { startupTrend } from "./fixtures/trend";

const meta = {
  title: "Software Engineering/Benchmarking/Trend detail",
  component: TrendDetail,
  args: startupTrend,
  decorators: [Story => <div className="mx-auto max-w-2xl"><Story /></div>],
} satisfies Meta<typeof TrendDetail>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Startup: Story = {
  render: args => (
    <>
      <TrendDetail {...args} />
      {args.samples.map(sample => (
        <section key={sample.id} id={sample.id} tabIndex={-1}
          className="mt-4 hidden scroll-mt-4 rounded-lg border border-border bg-card p-4 text-sm target:block">
          <h2 className="font-semibold">Build {sample.label} · Runtime startup</h2>
          <p className="mt-1 text-muted-foreground">
            {sample.value === null ? "The runner did not upload a sample." : `Median ${sample.value} ms over 7 cold starts.`}
          </p>
          <p className="mt-2 font-mono text-xs">Linux x86_64 · Sample data</p>
        </section>
      ))}
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const slider = canvas.getByRole("slider");
    slider.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(slider.getAttribute("aria-valuetext")).toContain("18 ms");
    await expect(canvas.getByRole("link", { name: "Open run" })).toHaveAttribute("href", "#build-13");
    await userEvent.click(canvas.getByText("Build history"));
    await expect(canvas.getByRole("link", { name: "#13" })).toHaveAttribute("href", "#build-13");
    await userEvent.click(canvas.getByText("Build history"));
    slider.focus();
    await userEvent.keyboard("{End}");
    releaseFocus();
  },
};

export const Compact: Story = { render: Startup.render!, args: { defaultExpanded: false } };

export const MissingAndStale: Story = {
  args: {
    description: "A single recorded zero between missing builds. The reading is stale.",
    reference: undefined,
    samples: startupTrend.samples.slice(0, 3).map((sample, i) => ({
      ...sample, href: undefined, value: i === 1 ? 0 : null, stale: i === 1,
    })),
  },
};

export const EmptyWindow: Story = {
  args: { description: "No builds in this interval.", samples: [], reference: undefined },
};
