import { act, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { roundTrip } from "../test-helpers";
import { MarketingHero, MarketingNav, FeatureSection, Faq } from "./website-layout";
import { DemoDeck, InstallChooser, StatCarousel } from "./website-demos";
import { BenchmarkStripPlot, PassRateMeter } from "./website-evidence";
import { NewsletterSignup, Field, Input } from "./website-forms";
import { ReleaseTimeline } from "./website-editorial";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("keeps React and Lit brand contracts available through the brand dependency", () => {
  roundTrip("ElideLogo", {
    form: "square", format: "webp", variant: "blend", linked: false, decorative: false,
    assetBase: "/assets/", height: 32, title: "Elide",
  });
  roundTrip("ElideMark", { width: "1em", height: "1em" });
  roundTrip("ElideWordmark", { width: 80, height: 20 });
  roundTrip("eld-logo", { accessibleLabel: "", decorative: true });
});

it("renders the host's links, feature anchors and disclosures without script", () => {
  const links = <a href="#docs">Docs</a>;
  const nav = roundTrip("MarketingNav", { brand: "Elide", label: "Navigate", menu: "Menu", links }, { links });
  const content = renderToString(<>
    <MarketingNav {...nav} />
    <MarketingHero heading="Runtime" actions={links} />
    <FeatureSection id="docs" heading="Learn" split>
      <Faq items={[{ question: "Which version?", answer: "Stable" }]} />
    </FeatureSection>
  </>);
  expect(content).toContain('href="#docs"');
  expect(content).toContain('id="docs"');
  expect(content).toContain("<summary>Which version?</summary>");
  expect(content).toContain("Stable");
});

it("retains display dates, machine-readable times and release anchors", () => {
  const releases = [{ id: "stable", version: "v1", dateTime: "2026-01-01", date: "January", content: "Stable" }];
  render(<ReleaseTimeline {...roundTrip("ReleaseTimeline", { releases })} />);
  expect(screen.getByText("January")).toHaveAttribute("datetime", "2026-01-01");
  expect(screen.getByRole("link")).toHaveAttribute("href", "#stable");
});

it("preserves zero, includes the full uncertainty interval and rejects invalid measurements", () => {
  const props = roundTrip("BenchmarkStripPlot", {
    caption: "Latency", unit: "ms", rows: [{ label: "First", value: 0, stddev: 2 }],
  });
  const { container } = render(<BenchmarkStripPlot {...props} />);
  expect(container.querySelector("i")?.style.width).toBe("100%");
  expect(screen.getByText("0 ± 2 ms")).toBeVisible();
  expect(() => renderToString(<BenchmarkStripPlot {...props} rows={[{ label: "x", value: 1, stddev: -1 }]} />)).toThrow(RangeError);
  expect(() => renderToString(<PassRateMeter label="Tests" percent={101} />)).toThrow(RangeError);
  render(<PassRateMeter {...roundTrip("PassRateMeter", { label: "Tests", percent: 0 })} />);
  expect(screen.getByRole("meter")).toHaveAttribute("value", "0");
});

it("supports controlled demos and keeps panel state when switching", () => {
  const onValueChange = vi.fn();
  const input = <input aria-label="Source" />;
  const props = roundTrip("DemoDeck", {
    label: "Demos", items: [{ id: "a", label: "Edit", content: input }, { id: "b", label: "Run", content: "Output" }],
    value: "a", onValueChange,
  }, { input, onValueChange });
  const { rerender } = render(<DemoDeck {...props} />);
  fireEvent.change(screen.getByLabelText("Source"), { target: { value: "updated" } });
  fireEvent.click(screen.getByRole("tab", { name: "Run" }));
  expect(onValueChange).toHaveBeenCalledWith("b");
  expect(screen.getByRole("tabpanel")).toContainElement(screen.getByLabelText("Source"));
  rerender(<DemoDeck {...props} value="b" />);
  expect(screen.getByRole("tabpanel")).toHaveTextContent("Output");
  rerender(<DemoDeck {...props} />);
  expect(screen.getByLabelText("Source")).toHaveValue("updated");
});

it("copies the supplied command, reports method and outcome and never includes the prompt", async () => {
  const onCopyAction = vi.fn();
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  const props = roundTrip("InstallChooser", {
    label: "Install", methods: [{ id: "cli", label: "CLI", command: "elide", prompt: ">" }], onCopyAction,
  }, { onCopyAction });
  render(<InstallChooser {...props} />);
  const button = screen.getByRole("button");
  await act(async () => { fireEvent.click(button); });
  expect(writeText).toHaveBeenCalledWith("elide");
  expect(onCopyAction).toHaveBeenCalledWith("cli", "success", button);
});

it("rotates only when visible, pauses on interaction and honors reduced motion", () => {
  vi.useFakeTimers();
  vi.stubGlobal("IntersectionObserver", undefined);
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  const items = [{ id: "a", label: "First", value: 1 }, { id: "b", label: "Second", value: 2 }];
  const props = roundTrip("StatCarousel", { label: "Facts", items, intervalMs: 5000 });
  const result = render(<StatCarousel {...props} />);
  const advance = () => act(() => { vi.advanceTimersByTime(5000); });
  advance();
  expect(screen.getByText("Second")).toBeVisible();
  fireEvent.mouseEnter(screen.getByRole("group"));
  advance();
  expect(screen.getByText("Second")).toBeVisible();
  fireEvent.mouseLeave(screen.getByRole("group"));
  fireEvent.focus(screen.getByRole("button", { name: "First" }));
  advance();
  expect(screen.getByText("Second")).toBeVisible();
  result.unmount();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  render(<StatCarousel {...props} />);
  advance();
  expect(screen.getByText("First")).toBeVisible();
});

it("associates labels and validation messages and gates duplicate submissions", () => {
  const onSubmit = vi.fn();
  const props = roundTrip("NewsletterSignup", { label: "Email", submit: "Join", onSubmit }, { onSubmit });
  const result = render(<NewsletterSignup {...props} />);
  const input = screen.getByLabelText("Email") as HTMLInputElement;
  fireEvent.change(input, { target: { value: "demo@example.org" } });
  fireEvent.submit(input.form!);
  expect(onSubmit).toHaveBeenCalledWith("demo@example.org");
  result.rerender(<NewsletterSignup {...props} pending status="Sending" />);
  fireEvent.submit(input.form!);
  expect(onSubmit).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("status")).toHaveTextContent("Sending");
  result.rerender(<Field label="Name" id="name" error="Required"><Input id="name" aria-describedby="name-error" /></Field>);
  expect(screen.getByLabelText("Name")).toHaveAccessibleDescription("Required");
});
