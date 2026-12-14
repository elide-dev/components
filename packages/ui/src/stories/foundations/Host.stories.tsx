import { createElement } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { defineCopyCommand } from "@elide-dev/elements/copy-command";
import { Button } from "../../components/button";

const meta = {
  title: "Foundations/Isolation/Host styles",
  parameters: {
    inheritHost: true,
    cascadeDisco: {
      defaults: { enabled: true, properties: { direction: { on: true, active: "rtl" } } },
    },
  },
  decorators: [
    Story => (
      <main className="mx-auto grid max-w-xl gap-5 p-6">
        <header>
          <h2 className="text-lg font-semibold">Host styles</h2>
          <p className="text-sm">Use Cascade Disco to change the page direction, font, or spacing.</p>
        </header>
        <Story />
      </main>
    ),
  ],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const InheritedText: Story = {
  render: () => <Button className="justify-self-start">Run tests</Button>,
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole("button", { name: "Run tests" });
    await expect(getComputedStyle(button).direction).toBe(getComputedStyle(canvasElement.ownerDocument.body).direction);
  },
};

export const ShadowBoundary: Story = {
  tags: ["web-component", "shadow-dom"],
  beforeEach: () => { defineCopyCommand(); },
  render: () => (
    <section data-host-probe="">
      <style>{`[data-host-probe] button { display: none !important; }`}</style>
      {createElement("eld-copy-command", { command: "bun run test" })}
    </section>
  ),
  play: async ({ canvasElement }) => {
    const host = canvasElement.querySelector("eld-copy-command")!;
    await host.updateComplete;
    const button = host.shadowRoot!.querySelector("button")!;
    await expect(button).toBeVisible();
    await expect(button).toBeEnabled();
    await expect(host.shadowRoot!.querySelector("code")).toHaveAttribute("dir", "ltr");
  },
};
