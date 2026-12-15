import { useState } from "react";
import { Terminal } from "@elide-dev/components/components/terminal";
import { elideRunCast, elideBuildCast } from "../../../ui/src/stories/fixtures/casts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { DemoDeck } from "../components/website-demos";
import { demos } from "./fixtures/website";

const meta = {
  title: "Website/Demos/DemoDeck",
  component: DemoDeck,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: { label: "Toolchain", items: demos },
} satisfies Meta<typeof DemoDeck>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const run = canvas.getByRole("tab", { name: "Run" });
    await userEvent.click(run);
    await userEvent.keyboard("{ArrowRight}{Enter}");
    await expect(canvas.getByRole("tab", { name: "Build" })).toHaveAttribute("aria-selected", "true");
    await expect(canvas.getAllByRole("tabpanel")).toHaveLength(1);
  },
};

function Recordings() {
  const [active, setActive] = useState("run");
  const run = { cast: elideRunCast, poster: "first", onEnded: () => setActive("build") } as const;
  const build = { cast: elideBuildCast, poster: "first" } as const;
  return (
    <DemoDeck label="Recordings" value={active} onValueChange={setActive} items={[
      { id: "run", label: "Run", content: (
        <Terminal code="$ elide run app.ts" {...(active === "run" && { recording: run })} />
      ) },
      { id: "build", label: "Build", content: (
        <Terminal code="$ elide run build.ts" {...(active === "build" && { recording: build })} />
      ) },
    ]} />
  );
}

/** Play the SQLite recording to select Build when it finishes. */
export const RecordedSequence: Story = { render: () => <Recordings /> };
