import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { ApiMember, BuildReportPreview, DocsCatalogSearch } from "./doclet";

it("keeps the full signature and type targets inside the disclosure", async () => {
  const user = userEvent.setup();
  const { container } = render(<ApiMember anchor="read(String)" tokens={[
    { kind: "type", text: "String", href: "./String.html" },
    { kind: "name", text: " read" },
    { kind: "param", text: "(String path)", hiddenInSummary: true },
  ]} annotations={[]} facts={[]} />);
  const summary = container.querySelector("summary")!;
  expect(summary.textContent).toBe("String read");
  expect(summary.querySelector("a")).toBeNull();
  await user.click(summary);
  expect(screen.getByRole("link", { name: "String" })).toHaveAttribute("href", "./String.html");
  expect(screen.getByText("(String path)")).toBeVisible();
});

it("creates an isolated report frame only after expansion", () => {
  const { container } = render(<BuildReportPreview src="./report.html" title="Report" openLabel="Open" previewLabel="Preview" />);
  expect(container.querySelector("iframe")).toBeNull();
  const details = container.querySelector("details")!;
  details.open = true;
  fireEvent(details, new Event("toggle"));
  expect(screen.getByTitle("Report")).toHaveAttribute("sandbox", "allow-scripts");
  expect(screen.getByTitle("Report")).toHaveAttribute("referrerpolicy", "no-referrer");
});

it("finds a guide in another module by summary and clears stale results", async () => {
  const user = userEvent.setup();
  render(<DocsCatalogSearch label="Search" empty="No matches" entries={[
    { module: "sdk", kind: "guide", label: "Setup", summary: "Installation", href: "./sdk/setup.html" },
  ]} />);
  await user.type(screen.getByRole("searchbox"), "install");
  expect(screen.getByRole("link")).toHaveAttribute("href", "./sdk/setup.html");
  await user.type(screen.getByRole("searchbox"), "x");
  expect(screen.getByRole("status")).toHaveTextContent("No matches");
});
