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
  await user.click(screen.getAllByRole("button", { name: "ChartValue" })[0]!);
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

it("isolates malformed JSON to the affected revision and keeps new fields selectable", async () => {
  const user = userEvent.setup();
  const message = schemas.after.messages[0]!;
  const added = { number: 7, name: "precision", type: "double", valueJson: "1e" };
  const after = { revision: "experimental", messages: [{ ...message, fields: [...message.fields, added] }] };
  const { container } = render(<SchemaFieldInspector {...schemas} after={after} />);
  await user.click(screen.getByRole("button", { name: /precision.*Added/ }));
  expect(screen.getByRole("status")).toHaveTextContent("#7 · precision");
  const [original, invalid] = container.querySelectorAll("pre");
  expect(JSON.parse(original!.textContent!)).toMatchObject({ label: "Startup" });
  expect(invalid).toHaveTextContent(schemas.labels.missing);
});

it("keeps a selected message unavailable when it disappears from both revisions", async () => {
  const user = userEvent.setup();
  const empty = { revision: "v1", messages: [] };
  const { rerender, container } = render(<SchemaFieldInspector {...schemas} before={empty} after={empty} />);
  expect(screen.getByRole("status")).toHaveTextContent("Unavailable");
  const after = { revision: "v2", messages: [
    { id: "Flags", example: "Defaults", fields: [{ number: 1, name: "flag", type: "bool" }] },
  ] };
  rerender(<SchemaFieldInspector {...schemas} before={empty} after={after} />);
  await user.click(screen.getByRole("button", { name: /flag.*Added/ }));
  expect(container.querySelector("pre")).toHaveTextContent("{}");
  rerender(<SchemaFieldInspector {...schemas} />);
  expect(screen.getByRole("combobox")).toHaveValue("Flags");
  expect(screen.getByRole("option", { name: "Flags · Unavailable" })).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Field #1 · Unavailable");
});
