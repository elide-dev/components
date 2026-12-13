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
  expect(meter.lastElementChild?.firstElementChild).toHaveStyle({ width: "84%" });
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
  expect(screen.getByText("0%")).toBeVisible();
  expect(screen.getByText("No executable lines")).toBeVisible();
  expect(screen.getAllByText("Coverage unavailable")).toHaveLength(3);
});

it("formats fractional percentages and screen reader text in the reader's locale", () => {
  render(<I18nProvider locale="de" messages={de}><CoverageMeter label="A" covered={1} total={3} /></I18nProvider>);
  expect(screen.getByRole("meter").getAttribute("aria-valuetext")).toMatch(/1 von 3 Zeilen abgedeckt \(33,33\s%\)/);
});
