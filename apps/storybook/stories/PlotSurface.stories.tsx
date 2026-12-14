import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { PlotSurface } from "./PlotSurface";

const meta = {
  title: "Software Engineering/Surfaces/Plot replay",
  component: PlotSurface,
  args: { onSelect: fn() },
  render: args => <>
    <h1 style={{ textAlign: "center" }}>Build benchmark · recorded frames</h1>
    <PlotSurface {...args} />
  </>,
} satisfies Meta<typeof PlotSurface>;
export default meta;

export const BuildPhases: StoryObj<typeof meta> = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole("radio")).toHaveLength(3);
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-mark="resolve"]')!);
    const resolve = canvas.getByRole("radio", { name: "Resolve imports" });
    await expect(resolve).toBeChecked();
    await expect(args.onSelect).toHaveBeenCalledTimes(1);
    await expect(args.onSelect).toHaveBeenCalledWith("resolve");
    await expect(resolve).toHaveAccessibleDescription("Baseline 20 ms · Candidate 22 ms");
    await userEvent.click(resolve);
    await userEvent.keyboard("{ArrowDown}");
    await expect(canvas.getByRole("radio", { name: "Emit modules" })).toBeChecked();
    await expect(args.onSelect).toHaveBeenCalledTimes(2);
    await userEvent.selectOptions(canvas.getByRole("combobox"), "ar");
    await userEvent.click(canvas.getByRole("checkbox"));
    await expect(canvas.getByRole("radio", { name: "إصدار الوحدات" })).toBeChecked();
    await expect(args.onSelect).toHaveBeenCalledTimes(2);
    await canvasElement.querySelector<HTMLImageElement>("img[data-frame]")!.decode();
  },
};
