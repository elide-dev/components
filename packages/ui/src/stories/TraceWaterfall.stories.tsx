import type { Meta, StoryObj } from "@storybook/react-vite";
import { Waypoints } from "../lib/icons";
import { expect, userEvent, within } from "storybook/test";
import { TraceWaterfall } from "../components/trace-waterfall";
import { request } from "./fixtures/engineering";
import { releaseFocus } from "./fixtures/focus";
import { Report } from "./software-engineering/Report";

const meta = {
  title: "Software Engineering/Tracing/Trace waterfall", component: TraceWaterfall, args: request,
  decorators: [Story => <Report icon={Waypoints} title="Trace waterfall" subtitle="Span offsets and durations in milliseconds"><Story /></Report>],
} satisfies Meta<typeof TraceWaterfall>;
export default meta;
type Story = StoryObj<typeof meta>;

export const OpenTelemetry: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const row = canvas.getByRole("button", { name: /^Read cache/ });
    row.focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.click(canvas.getByRole("button", { name: "Zoom to span" }));
    await userEvent.click(canvas.getByRole("button", { name: "Logs (2)" }));
    await expect(canvas.getByText(/Report expired/)).toBeVisible();
    await expect(canvas.queryByText(/Returned 12 rows/)).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Close (2)" }));
    await expect(row).toHaveAttribute("aria-pressed", "true");
    // The value and its unit are separate elements, held together by a hair space.
    await expect(canvas.getByText((_, element) => !!element && element.textContent?.replace(/\s+/g, " ") === "84 ms"
      && ![...element.children].some(child => child.textContent?.replace(/\s+/g, " ") === "84 ms"))).toBeVisible();
    releaseFocus();
  },
};

export const Build: Story = {
  args: { endMs: 500, logs: [], spans: [
    { id: "root", label: "Build", startMs: 0, logIds: [] },
    { id: "compile", parentId: "root", label: "Compile", startMs: 10, durationMs: 360, logIds: [] },
    { id: "test", parentId: "root", label: "Test", startMs: 370, logIds: [] },
    { id: "link", parentId: "root", label: "Link", startMs: 380, logIds: [] },
  ] },
};
