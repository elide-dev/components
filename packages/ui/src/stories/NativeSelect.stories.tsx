import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { NativeSelect } from "../components/native-select";

const meta = {
  title: "Primitives/NativeSelect",
  component: NativeSelect,
  tags: ["autodocs"],
  parameters: {
    docs: { description: { component: "Use native options for form submission, reset, and mobile pickers. Pair the control with a label and a form field name." } },
  },
  render: args => (
    <form>
      <label htmlFor="runtime">Runtime</label>{" "}
      <NativeSelect {...args} name="runtime" id="runtime" defaultValue="bun">
        <option value="bun">Bun</option>
        <option value="node">Node.js</option>
        <option value="deno" disabled>Deno</option>
      </NativeSelect>{" "}
      <button type="reset">Reset</button>
    </form>
  ),
} satisfies Meta<typeof NativeSelect>;
export default meta;

export const Form: StoryObj<typeof meta> = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const select = canvas.getByRole("combobox", { name: "Runtime" }) as HTMLSelectElement;
    await userEvent.selectOptions(select, "node");
    await expect(new FormData(select.form!).get("runtime")).toBe("node");
    await userEvent.click(canvas.getByRole("button", { name: "Reset" }));
    await expect(select).toHaveValue("bun");
  },
};
