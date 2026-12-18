import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, it } from "vitest";
import { RadioGroup } from "./radio-group";

function Host({ variant }: { variant: "list" | "segmented" }) {
  const [value, setValue] = useState("a");
  return (
    <RadioGroup legend="Letter" description="Pick one" value={value} onValueChange={setValue} variant={variant}
      options={[{ value: "a", label: "A", description: "First" }, { value: "b", label: "B" }, { value: "c", label: "C" }]} />
  );
}

it.each(["list", "segmented"] as const)("is one native radio group named by its legend (%s)", async variant => {
  const user = userEvent.setup();
  render(<Host variant={variant} />);
  const group = screen.getByRole("group", { name: "Letter" });
  expect(group).toHaveAccessibleDescription("Pick one");
  const first = screen.getByRole("radio", { name: "A" });
  expect(first).toBeChecked();
  if (variant === "list") expect(first).toHaveAccessibleDescription("First");
  await user.click(screen.getByRole("radio", { name: "B" }));
  expect(screen.getByRole("radio", { name: "B" })).toBeChecked();
  await user.keyboard("{ArrowDown}");
  expect(screen.getByRole("radio", { name: "C" })).toBeChecked();
});
