import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";
import { Button } from "../components/button";
import { FilterBar } from "../components/filter-bar";
import { NativeSelect } from "../components/native-select";

function Inventory() {
  const [query, setQuery] = useState("");
  const [state, setState] = useState("");
  return (
    <FilterBar label="Search patches" query={query} onQueryChange={setQuery} placeholder="Title or number"
      options={{
        label: "Filters",
        activeCount: state ? 1 : 0,
        controls: (
          <NativeSelect aria-label="Status" value={state} onChange={event => setState(event.currentTarget.value)}>
            <option value="">All statuses</option>
            <option value="open">Open</option>
            <option value="merged">Merged</option>
          </NativeSelect>
        ),
      }}
      actions={<Button variant="outline" onClick={() => { setQuery(""); setState(""); }}>Reset</Button>}
    />
  );
}

const meta = {
  title: "Reports/FilterBar",
  component: FilterBar,
  tags: ["autodocs"],
  render: () => <Inventory />,
} satisfies Meta<typeof FilterBar>;
export default meta;

export const Facets: StoryObj = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const search = canvas.getByRole("searchbox");
    await userEvent.type(search, "runtime");
    await userEvent.click(canvas.getByText("Filters"));
    const status = canvas.getByRole("combobox", { name: "Status" });
    await userEvent.selectOptions(status, "merged");
    await expect(canvas.getByText("1")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Reset" }));
    await expect(search).toHaveValue("");
    await expect(status).toHaveValue("");
  },
};
