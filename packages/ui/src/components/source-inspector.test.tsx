import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { SourceInspector, type SourceInspection } from "./source-inspector";
import { TestGrid } from "./test-grid";

const source: SourceInspection = {
  path: "file.ts", revision: "abc", code: "a\nb\nc", startLine: 20, origin: "Run 7",
  marks: [{ id: "m", start: 20, end: 20, label: "Missed" }, { id: "d", start: 21, end: 22, label: "Diagnostic" }],
  activeId: "m",
};

it("emits a single intent and waits for controlled input before changing ranges", async () => {
  const select = vi.fn();
  const props = { onSelect: select, onBack: vi.fn() };
  const { container, rerender } = render(<SourceInspector inspection={source} {...props} />);
  expect(select).not.toHaveBeenCalled();
  await userEvent.click(screen.getByText("Next"));
  expect(select).toHaveBeenCalledExactlyOnceWith("d");
  expect(screen.getByText("Missed")).toBeVisible();
  rerender(<SourceInspector inspection={{ ...source, activeId: "d" }} {...props} />);
  expect(screen.getByText("Run 7")).toBeVisible();
  expect(container.querySelectorAll('[data-decor="highlight"]')).toHaveLength(2);
  expect(select).toHaveBeenCalledTimes(1);
});

it("does not substitute another snapshot or mark when evidence is missing", () => {
  for (const change of [{ revision: null }, { activeId: "lost" }, { startLine: 24 }, { code: null }]) {
    const { unmount } = render(<SourceInspector inspection={{ ...source, ...change }} onBack={vi.fn()} onSelect={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent("Source unavailable");
    expect(screen.queryByText("Missed")).toBeNull();
    unmount();
  }
});

it("returns to the same filtered page, row and scroll offset", async () => {
  const results = Array.from({ length: 66 }, (_, i) => ({
    label: `Case ${i}`, id: String(i), outcome: i === 0 ? "passed" as const : "failed" as const,
  }));
  function Host() {
    const [open, setOpen] = useState(false);
    return (
      <SourceInspector inspection={open ? source : null} onBack={() => setOpen(false)} onSelect={vi.fn()}>
        <TestGrid label="Run" results={results} onSelect={() => setOpen(true)} />
      </SourceInspector>
    );
  }
  const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const user = userEvent.setup();
  render(<Host />);
  await user.click(screen.getByRole("button", { name: "Failed 65" }));
  await user.click(screen.getByText("Next"));
  const row = screen.getByText("Case 65").closest("button")!;
  vi.stubGlobal("scrollY", 400);
  await user.click(row);
  vi.stubGlobal("scrollY", 0);
  await user.click(screen.getByText("Close"));
  expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ top: 400 }));
  expect(screen.getByText("65–65 / 65")).toBeVisible();
  expect(row).toHaveFocus();
  vi.unstubAllGlobals();
  scroll.mockRestore();
});
