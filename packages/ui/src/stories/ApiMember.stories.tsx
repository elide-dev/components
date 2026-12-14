import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { ApiMember } from "../components/doclet";
import { member } from "./fixtures/doclet";

const meta = {
  title: "Software Engineering/Docs/Doclet/ApiMember", component: ApiMember, args: member,
  decorators: [Story => <div className="mx-auto max-w-[44rem]"><Story /></div>],
} satisfies Meta<typeof ApiMember>;
export default meta;
export const Overload: StoryObj<typeof meta> = {
  play: async ({ canvasElement }) => {
    await userEvent.click(canvasElement.querySelector("summary")!);
    await expect(within(canvasElement).getByRole("link", { name: "BuildPlan" })).toBeVisible();
  },
};
export const Collapsed: StoryObj<typeof meta> = {};
