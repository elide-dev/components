import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { summarizeNumber } from "../lib/summary-number";
import { BenchmarkComparison } from "./benchmark-comparison";
import { DataTable } from "./data-table";
import { HintLayer } from "./hint-layer";
import { NumberCard } from "./number-card";
import { StatStrip } from "./stat-strip";
import { SummaryNumber } from "./summary-number";

it("keeps machine and spoken readings intact while shortening only the visible number", () => {
  render(<p>Time <SummaryNumber value={24_101.125} unit="ms" /></p>);
  const compact = screen.getByText("24k");
  expect(compact).toHaveAttribute("aria-hidden", "true");
  const value = compact.closest("data")!;
  expect(value).toHaveAttribute("value", "24101.125");
  expect(value).toHaveAttribute("title", "24,101.125\u00a0ms");
  expect(value).toHaveAttribute("tabindex", "0");
  expect(within(value).getByText("24,101.125")).not.toHaveAttribute("aria-hidden");
  expect(within(value).getByText("ms")).toBeInTheDocument();
});

it("uses local magnitudes, grouping, digits and signs", () => {
  expect(summarizeNumber(999.999, "en")).toBeUndefined();
  expect(summarizeNumber(-1_200, "en-GB")).toBe("-1.2k");
  expect(summarizeNumber(999_999, "en")).toBe("1M");
  expect(summarizeNumber(1_000, "ja")).toBeUndefined();
  expect(summarizeNumber(24_101, "ja")).toBe("2.4万");
  expect(summarizeNumber(24_101, "de")).toBeUndefined();
  const locale = "ar-EG";
  render(<I18nProvider locale={locale}><SummaryNumber value={24_101} /></I18nProvider>);
  const number = screen.getByTitle(new Intl.NumberFormat(locale).format(24_101));
  expect(number.firstElementChild?.textContent).toBe(new Intl.NumberFormat(locale, { notation: "compact" }).format(24_101));
});

it("adds no focus stops for missing, small or explicitly exact values", () => {
  const { container, rerender } = render(<NumberCard label="Tests run" value={null} unit="tests" />);
  expect(screen.getByText("Tests run").closest("dt")).toBeTruthy();
  expect(screen.getByText("—").closest("dd")).toBeTruthy();
  expect(screen.queryByText("tests")).toBeNull();
  for (const n of [NaN, Infinity, -Infinity]) {
    rerender(<SummaryNumber value={n} />);
    expect(screen.getByText("—")).toBeVisible();
  }
  rerender(<><SummaryNumber value={0} /><SummaryNumber value={0.00000021} /><SummaryNumber value={24_101} exact /></>);
  for (const text of ["0", "0.00000021", "24,101"]) expect(screen.getByText(text)).toBeVisible();
  expect(container.querySelector("[tabindex],[title],[data-eld-hint]")).toBeNull();
});

it("reveals the full headline on hover, focus and touch, and tracks changes while open", async () => {
  const user = userEvent.setup();
  const card = (value: number) => <><HintLayer /><NumberCard label="Time" unit="ms" value={value} /></>;
  const { rerender } = render(card(24_101));
  const short = screen.getByText("24k");
  const value = short.closest("data")!;
  await user.hover(short);
  expect(screen.getByRole("tooltip")).toHaveTextContent("24,101 ms");
  await user.unhover(short);
  await user.tab();
  expect(value).toHaveFocus();
  expect(value).toHaveAccessibleDescription("24,101\u00a0ms");
  rerender(card(24_102));
  expect(await screen.findByText("24,102 ms", { selector: '[role="tooltip"]' })).toBeVisible();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("tooltip")).toBeNull();
  fireEvent.pointerDown(short, { pointerType: "touch" });
  expect(screen.getByRole("tooltip")).toHaveTextContent("24,102 ms");
  fireEvent.pointerDown(document.body, { pointerType: "touch" });
  expect(screen.queryByRole("tooltip")).toBeNull();
});

it("shares one keyboard stop with an enclosing control and leaves host text intact", () => {
  render(<><HintLayer /><a href="#details"><SummaryNumber value={24_101} embedded /></a>
    <StatStrip stats={[{ label: "Total", value: 24_101 }, { label: "ID", value: "24101" }]} /></>);
  const link = screen.getByRole("link", { name: "24,101" });
  expect(link.querySelector("[tabindex]")).toBeNull();
  act(() => link.focus());
  expect(screen.getByRole("tooltip")).toHaveTextContent("24,101");
  expect(screen.getAllByText("24k")).toHaveLength(2);
  expect(screen.getByText("24101")).toBeVisible();
});

it("sorts numeric cells by the original value even when both display the same text", async () => {
  const user = userEvent.setup();
  render(<DataTable caption="Requests" columns={[{ id: "count", label: "Count", numeric: true, sortable: true }]}
    rows={[{ id: "a", cells: { count: 24_102 } }, { id: "b", cells: { count: 24_101 } }]} empty="No requests" />);
  expect(screen.getAllByText("24k")).toHaveLength(2);
  await user.click(screen.getByRole("button", { name: "Count" }));
  expect(screen.getAllByRole("cell").map(cell => cell.querySelector("data")?.value)).toEqual(["24101", "24102"]);
});

it("preserves small differences between two large benchmark results in either plot", () => {
  const props = { rows: [{ label: "Parse", baseline: 24_100, candidate: 24_101 }], unit: "ms", better: "lower" } as const;
  const { rerender } = render(<BenchmarkComparison {...props} />);
  expect(screen.queryByText("24k")).toBeNull();
  rerender(<BenchmarkComparison {...props} plot="bars" />);
  expect(screen.getByText("24,100")).toBeVisible();
  expect(screen.getByText("24,101")).toBeVisible();
  rerender(<BenchmarkComparison {...props} rows={[{ label: "Parse", baseline: 24_100, candidate: 25_010 }]} />);
  expect(screen.getByText("24k")).toBeVisible();
  expect(screen.getByText("25k")).toBeVisible();
});
