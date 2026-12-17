import { coverageReport, type CoverageFile as ModelFile } from "@elide-dev/code-core/coverage";
import { compilerFiles, modeCases } from "@elide-dev/code-core/fixtures/reports";
import { testGroups, testPage, testViewer, updateTestViewer, type TestResult as ModelResult } from "@elide-dev/code-core/test-report";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { expect, expectTypeOf, it, vi } from "vitest";
import { CoverageTreemap, type CoverageFile } from "./coverage-treemap";
import { TestGrid, type TestResult } from "./test-grid";

it("hydrates exact coverage in model order and preserves controlled selection", async () => {
  expectTypeOf<CoverageFile>().toEqualTypeOf<ModelFile>();
  const user = userEvent.setup();
  const select = vi.fn();
  const files = [...compilerFiles, { path: "مشروع/ملف.ts", covered: 0, total: 0 }];
  const model = coverageReport(files);
  const props = { label: "Compiler", files, selectedPath: null, onSelect: select };
  const container = document.body.appendChild(document.createElement("div"));
  container.innerHTML = renderToString(<CoverageTreemap {...props} />);
  const original = within(container).getByRole("meter", { name: "resolve.ts" });
  const { rerender } = render(<CoverageTreemap {...props} />, { container, hydrate: true });
  expect(screen.getByRole("meter", { name: "resolve.ts" })).toBe(original);
  // Measured files are ranked rows, in model order; the rest are listed by kind below the list.
  const rows = within(screen.getByRole("list")).getAllByRole("listitem");
  const measured = model.rows.filter(row => row.measurement.kind === "value" && row.measurement.total > 0);
  expect(rows).toHaveLength(measured.length);
  for (const [index, { path, measurement }] of measured.entries()) {
    if (measurement.kind !== "value") continue;
    const row = within(rows[index]!);
    expect(row.getByRole("button", { name: path })).toBeVisible();
    const meter = row.getByRole(measurement.role, { name: path });
    expect(meter).toHaveAttribute("aria-valuenow", String(measurement.covered));
    expect(meter).toHaveAttribute("aria-valuemax", String(measurement.total));
  }
  for (const { path } of model.rows.filter(row => !measured.includes(row))) {
    expect(screen.getByRole("button", { name: path })).toBeVisible();
  }
  const target = screen.getByRole("button", { name: "resolve.ts" });
  await user.click(target);
  expect(select).toHaveBeenCalledExactlyOnceWith("resolve.ts");
  expect(target).toHaveAttribute("aria-pressed", "false");
  rerender(<CoverageTreemap {...props} selectedPath="resolve.ts" />);
  expect(target).toHaveAttribute("aria-pressed", "true");
  expect(select).toHaveBeenCalledTimes(1);
});

it("maps RTL keys to logical movement and selects the same observation as the model", async () => {
  expectTypeOf<TestResult>().toEqualTypeOf<ModelResult>();
  const user = userEvent.setup();
  const select = vi.fn();
  const groups = testGroups(modeCases);
  const viewer = testViewer(groups);
  const page = testPage(groups, viewer);
  const preview = updateTestViewer(viewer, page, { kind: "move", from: "local:strict", to: -1 });
  const grid = <TestGrid label="Modes" results={modeCases} onSelect={select} />;
  const container = document.body.appendChild(document.createElement("div"));
  container.innerHTML = renderToString(grid);
  render(grid, { container, hydrate: true });
  const cells = within(screen.getByRole("toolbar")).getAllByRole("button");
  cells[0]!.style.direction = "rtl";
  cells[0]!.focus();
  await user.keyboard("{ArrowRight}");
  expect(cells[page.visible.findIndex(row => row.id === preview.focus)]).toHaveFocus();
  expect(select).not.toHaveBeenCalled();
  await user.keyboard("{Enter}");
  expect(select).toHaveBeenCalledExactlyOnceWith(preview.focus);
});
