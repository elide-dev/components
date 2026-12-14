import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { roundTrip } from "../contracts/test-helpers";
import { schemas } from "../stories/fixtures/investigation";
import { SchemaFieldInspector } from "./schema-field-inspector";

it("preserves explicit default presence in both the wire payload and example preview", async () => {
  const user = userEvent.setup();
  const { container } = render(<SchemaFieldInspector {...roundTrip("SchemaFieldInspector", schemas)} />);
  await user.click(screen.getByRole("button", { name: /reference/ }));
  expect(screen.getByText("Absent")).toBeVisible();
  expect(screen.getByText(/Explicit/)).toHaveTextContent("Explicit · 0");
  const [before, after] = [...container.querySelectorAll("pre")].map(el => JSON.parse(el.textContent!));
  expect(before).not.toHaveProperty("reference");
  expect(after.reference).toBe(0);
});

it("follows references and compares by field number even across a reorder or deletion", async () => {
  const user = userEvent.setup();
  const { rerender } = render(<SchemaFieldInspector {...schemas} />);
  await user.click(screen.getAllByRole("button", { name: "ChartValue" })[0]);
  expect(screen.getByRole("combobox")).toHaveValue("ChartValue");
  await user.selectOptions(screen.getByRole("combobox"), "SparklineProps");
  await user.click(screen.getByRole("button", { name: /variant/ }));
  expect(screen.getAllByText(/line \/ area \/ bar/)).toHaveLength(2);
  await user.click(screen.getByRole("button", { name: /label.*Changed/ }));
  expect(screen.getByText("label · string[]")).toBeVisible();
  await user.click(screen.getByRole("button", { name: /className.*Removed/ }));
  rerender(<SchemaFieldInspector {...schemas} after={{ ...schemas.after, messages: [...schemas.after.messages].reverse() }} />);
  expect(screen.getByRole("status")).toHaveTextContent("#5 · className");
  expect(screen.getByText("Unavailable")).toBeVisible();
});

it("does not round large integer literals in the serialized example", () => {
  const messages = [{ id: "Sample", example: "Counter", fields: [
    { number: 1, name: "count", type: "integer", valueJson: "9007199254740993" },
    { number: 2, name: "enabled", type: "boolean", valueJson: "false" },
  ] }];
  const { container } = render(<SchemaFieldInspector {...schemas} before={{ revision: "a", messages }} />);
  const json = container.querySelector("pre")!.textContent;
  expect(json).toContain("9007199254740993");
  expect(json).toContain('"enabled": false');
});
