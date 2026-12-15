import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { InstallInstructions, type InstallRecipe } from "./install-instructions";

const recipes: InstallRecipe[] = ["npm", "pnpm", "bun"].map(manager => ({
  manager,
  prerequisites: `Requires ${manager}`,
  lockfile: `Commit ${manager}.lock`,
  steps: [
    { label: "Install", command: `${manager} add '{{name}}@{{version}}'` },
    { label: "Import", command: "import '{{name}}';", prompt: "" },
    { label: "Verify", command: `${manager} run check -- 'with spaces'` },
  ],
  removal: { label: "Remove", command: `${manager} remove '{{name}}'` },
}));
const props = { name: "@example/math", version: "1.2.3", directory: "apps/docs project", recipes };

it("copies exact commands for the chosen manager, excluding the prompt and directory", async () => {
  const user = userEvent.setup();
  render(<InstallInstructions {...props} />);
  for (const manager of ["pnpm", "bun", "npm"]) {
    await user.click(screen.getByRole("tab", { name: manager }));
    const panel = within(screen.getByRole("tabpanel", { name: manager }));
    expect(screen.getByText("apps/docs project")).toBeVisible();
    expect(panel.getByText(`Requires ${manager}`)).toBeVisible();
    expect(panel.getByText(`Commit ${manager}.lock`)).toBeVisible();
    expect(panel.getAllByRole("listitem")).toHaveLength(3);
    expect(panel.getByText("Remove").closest("details")).not.toHaveAttribute("open");
    await user.click(panel.getByText("Remove"));
    expect(panel.getByRole("group", { name: "Remove" })).toBeVisible();
    for (const [label, expected] of [
      ["Install", `${manager} add '@example/math@1.2.3'`],
      ["Import", "import '@example/math';"],
      ["Verify", `${manager} run check -- 'with spaces'`],
      ["Remove", `${manager} remove '@example/math'`],
    ] as const) {
      await user.click(within(panel.getByRole("group", { name: label })).getByRole("button"));
      expect(await navigator.clipboard.readText()).toBe(expected);
    }
  }
});

it("isolates unrelated projects and drops unsupported options on recipe changes", async () => {
  const { rerender } = render(<><InstallInstructions {...props} /><InstallInstructions {...props} /></>);
  await userEvent.click(screen.getAllByRole("tab", { name: "bun" })[0]!);
  expect(screen.getAllByRole("tab", { selected: true }).map(t => t.textContent)).toEqual(["bun", "npm"]);
  rerender(<><InstallInstructions {...props} recipes={recipes.slice(0, 1)} /></>);
  expect(screen.getByRole("tab", { selected: true })).toHaveTextContent("npm");
  expect(screen.queryByText("bun")).toBeNull();
});

it("renders install through removal without JavaScript", () => {
  const html = renderToStaticMarkup(<InstallInstructions {...props} />);
  const root = document.createElement("div");
  root.innerHTML = html;
  const first = root.querySelector('[role="tabpanel"]:not([hidden])');
  expect(first?.textContent).toContain("npm add '@example/math@1.2.3'");
  expect(first?.textContent).toContain("npm remove '@example/math'");
});
