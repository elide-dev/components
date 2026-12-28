import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { I18nProvider } from "../i18n/provider";
import de from "../i18n/locales/de";
import { CoverageMeter } from "./coverage-meter";

it("uses line counts as the accessible range and scales the fill by executable lines", () => {
  render(<CoverageMeter label="resolve.ts" covered={63} total={75} />);
  const meter = screen.getByRole("meter", { name: "resolve.ts" });
  expect(meter).toHaveAttribute("aria-valuenow", "63");
  expect(meter).toHaveAttribute("aria-valuemax", "75");
  expect(meter).toHaveAttribute("aria-valuetext", "63 of 75 lines covered (84%)");
  const [covered, missed] = meter.querySelector("[aria-hidden]")!.children;
  expect(covered).toHaveStyle({ width: "84%" });
  expect(missed).toHaveStyle({ width: "16%" });
  expect(meter).toHaveTextContent("resolve.ts1284%");
});

it("distinguishes measured zero, no executable lines and absent or inconsistent counts", () => {
  render(<>
    <CoverageMeter label="A" covered={0} total={50} />
    <CoverageMeter label="B" covered={0} total={0} />
    <CoverageMeter label="C" covered={null} total={null} />
    <CoverageMeter label="D" covered={51} total={50} />
    <CoverageMeter label="E" covered={NaN} total={50} />
  </>);
  expect(screen.getByRole("meter")).toHaveAccessibleName("A");
  expect(screen.getByRole("meter")).toHaveTextContent("A500%");
  expect(screen.getByText("No executable lines")).toBeVisible();
  expect(screen.getAllByText("Coverage unavailable")).toHaveLength(3);
});

it("summarizes missed lines without rounding the meter range or announcement", () => {
  render(<CoverageMeter label="Compiler" covered={24_101} total={48_202} />);
  const meter = screen.getByRole("meter", { name: "Compiler" });
  expect(meter).toHaveAttribute("aria-valuenow", "24101");
  expect(meter).toHaveAttribute("aria-valuemax", "48202");
  expect(meter).toHaveAttribute("aria-valuetext", "24,101 of 48,202 lines covered (50%)");
  expect(meter).toHaveAttribute("tabindex", "0");
  expect(meter.getAttribute("data-eld-hint")).toContain("24,101");
  const count = screen.getByTitle("24,101");
  expect(count).toHaveTextContent("24k");
  expect(count).not.toHaveAttribute("tabindex");
});

it("colors the percentage by tier only when thresholds are supplied", () => {
  const thresholds = { low: 0.5, high: 0.8 };
  // Passing undefined would select a default parameter, so the pair is always given.
  const tier = (covered: number, given: typeof thresholds | undefined) => {
    const { container, unmount } = render(<CoverageMeter label="A" covered={covered} total={100} thresholds={given} />);
    const value = container.querySelector("[data-coverage-tier]")?.getAttribute("data-coverage-tier") ?? null;
    unmount();
    return value;
  };
  expect([49, 50, 79, 80, 100].map(covered => tier(covered, thresholds))).toEqual(["low", "partial", "partial", "met", "met"]);
  expect(tier(10, undefined)).toBeNull();
  // An inverted pair is unusable and colors nothing.
  expect(tier(10, { low: 0.9, high: 0.5 })).toBeNull();
});

it("formats fractional percentages and screen reader text in the reader's locale", () => {
  render(<I18nProvider locale="de" messages={de}><CoverageMeter label="A" covered={1} total={3} /></I18nProvider>);
  expect(screen.getByRole("meter").getAttribute("aria-valuetext")).toMatch(/1 von 3 Zeilen abgedeckt \(33,33\s%\)/);
});
