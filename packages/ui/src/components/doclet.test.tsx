import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { ApiMember, BuildAttachments, BuildReportPreview, DocsCatalogSearch } from "./doclet";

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
  await user.click(screen.getByRole("button", { name: "Copy" }));
  expect(await navigator.clipboard.readText()).toBe("String read(String path)");
  expect(screen.getByRole("button", { name: "Copied" })).toBeVisible();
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
  await user.type(screen.getByRole("combobox"), "install");
  expect(screen.getByRole("option")).toHaveAttribute("href", "./sdk/setup.html");
  await user.type(screen.getByRole("combobox"), "x");
  expect(screen.getByRole("status")).toHaveTextContent("No matches");
});

it("ranks declarations before summaries, highlights names and navigates the exact overload", async () => {
  const user = userEvent.setup();
  const { container } = render(<DocsCatalogSearch label="Find" empty="Empty" shortcut entries={[
    { label: "Lookup", kind: "guide", module: "handbook", href: "#intro", summary: "Plan lookup" },
    { label: "BuildPlan", kind: "record", module: "java", href: "#build" },
    { label: "Planner", kind: "class", module: "java", href: "#planner" },
    { label: "find(String)", kind: "method", module: "java", owner: "PlanCatalog", href: "#find(java.lang.String)" },
  ]} />);
  const input = screen.getByRole("combobox");
  await user.keyboard("/plan");
  expect(input).toHaveFocus();
  const rows = screen.getAllByRole("option");
  expect(rows[0]!.querySelector("mark")).toHaveTextContent("Plan");
  expect(rows[0]).toHaveTextContent("Planner");
  expect(rows.at(-1)).toHaveTextContent("Lookup");
  await user.keyboard("{ArrowUp}");
  expect(input).toHaveAttribute("aria-activedescendant", rows.at(-1)!.id);
  await user.keyboard("{ArrowDown}");
  expect(rows[0]).toHaveAttribute("aria-selected", "true");
  await user.keyboard("{Escape}");
  expect(input).not.toHaveFocus();
  expect(input).toHaveValue("");
  await user.type(input, "PlanCatalog.find");
  expect(screen.getAllByRole("option")).toHaveLength(1);
  const link = container.querySelector("a")!;
  let target = "";
  link.addEventListener("click", event => { event.preventDefault(); target = link.hash; });
  await user.keyboard("{Enter}");
  expect(target).toBe("#find(java.lang.String)");
  expect(input).toHaveAttribute("aria-expanded", "false");
});

it("keeps search instances separate and respects the reader's shortcut setting", async () => {
  const user = userEvent.setup();
  const entries = [{ module: "java", label: "PlanCatalog", kind: "class", href: "#plans" }];
  render(<><DocsCatalogSearch label="Primary" empty="Empty" entries={entries} shortcut />
    <DocsCatalogSearch label="Secondary" empty="Empty" entries={entries} /></>);
  const [primary, secondary] = screen.getAllByRole("combobox");
  localStorage.setItem("apidocs-keys", "off");
  try {
    await user.keyboard("/");
    expect(primary).not.toHaveFocus();
  } finally {
    localStorage.removeItem("apidocs-keys");
  }
  await user.type(primary!, "pc");
  expect(screen.getByRole("option")).toHaveTextContent("PlanCatalog");
  await user.click(secondary!);
  expect(primary).toHaveAttribute("aria-expanded", "false");
  await user.keyboard("/");
  expect(secondary).toHaveValue("/");
});

it("shows attachment metrics and the image breakdown before loading the remote report", () => {
  const { container } = render(<BuildAttachments attachments={[{
    kind: "Native Image", name: "report.zip", file: "report.zip", summary: { Tests: "2" },
    report: { title: "Runtime Kit", src: "report.html", openLabel: "Full report", previewLabel: "Preview",
      metrics: [{ label: "Image heap", value: "2.94 MiB", percentage: 54.5 }] },
  }]} />);
  expect(screen.getByRole("link", { name: /report.zip/ })).toHaveAttribute("download");
  expect(screen.getByRole("link", { name: "Full report" })).toHaveAttribute("href", "report.html");
  expect(screen.getByText("Tests").nextElementSibling).toHaveTextContent("2");
  expect(screen.getByText("Image heap").nextElementSibling).toHaveTextContent("2.94 MiB (54.5%)");
  expect(container.querySelector("iframe")).toBeNull();
});
