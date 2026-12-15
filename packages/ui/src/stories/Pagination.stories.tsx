import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";
import { Pagination } from "../components/pagination";

function Pages() {
  const [offset, setOffset] = useState(0);
  return <Pagination label="Records" offset={offset} limit={10} total={14} previous="Previous" next="Next"
    summary={`${offset + 1}–${Math.min(offset + 10, 14)} of 14`} onOffsetChange={setOffset} />;
}

export default {
  title: "Reports/Pagination",
  component: Pagination,
  tags: ["autodocs"],
  render: () => <Pages />,
} satisfies Meta<typeof Pagination>;

export const Inventory: StoryObj = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const next = canvas.getByRole("button", { name: "Next" });
    const previous = canvas.getByRole("button", { name: "Previous" });
    await expect(previous).toBeDisabled();
    await userEvent.click(next);
    await expect(next).toBeDisabled();
    await expect(canvas.getByText("11–14 of 14")).toBeVisible();
    await userEvent.click(previous);
    await expect(previous).toBeDisabled();
  },
};
