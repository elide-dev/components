import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { placeHoverCard } from "../lib/hover-placement";
import { HintLayer } from "./hint-layer";
import { HoverCardLayer, type HoverCardResolver } from "./hover-card-layer";
import { HoverCard, type HoverCardModel } from "./hover-cards";

const models: Record<string, HoverCardModel> = {
  "benchmark:compile": { kind: "generic", id: "compile", title: "Compile", tone: "blue", detail: "Within budget",
    facts: [{ label: "Median", value: "3.1 s" }] },
  "test:t1": {
    kind: "test", id: "t1", name: "resolves a relative import", outcome: "failed", category: "packages/cli/src/resolve.test.ts", line: 42,
    durationMs: 1240, slow: true, attempt: 2, attempts: 3, message: "AssertionError: expected paths to match\n    at resolve.test.ts:42",
    expected: "\"./a.ts\"", actual: "\"./b.ts\"", runner: "vitest", language: "ts",
  },
  "test:t2": { kind: "test", id: "t2", name: "parses flags", outcome: "passed", durationMs: 8 },
  "test-group:src/resolve.test.ts": {
    kind: "test-group", id: "src/resolve.test.ts", name: "src/resolve.test.ts", counts: { passed: 118, failed: 3, errored: 1, skipped: 2 },
    durationMs: 9440, slowest: { name: "resolves a symlink loop", durationMs: 2210 },
  },
  "test-more:src/resolve.test.ts": { kind: "test-more", id: "src/resolve.test.ts", counts: { passed: 70, failed: 2 }, target: "src/resolve.test.ts" },
  "coverage-file:src/compiler/resolve.ts": {
    kind: "coverage-file", id: "src/compiler/resolve.ts", path: "src/compiler/resolve.ts", lines: { covered: 379, total: 500 },
    branches: { covered: 61, total: 84 }, functions: { covered: 31, total: 38 }, gate: 0.8, low: 0.5, missedInReport: 968,
    uncovered: [[40, 41], [57, 57], [88, 97], [120, 131], [140, 141], [150, 150]],
  },
  "coverage-folder:src/compiler": {
    kind: "coverage-folder", id: "src/compiler", path: "src/compiler", lines: { covered: 900, total: 1000 }, gate: 0.8, low: 0.5,
    files: 14, worst: { path: "src/compiler/parse.ts", covered: 41, total: 100 },
  },
  "finding:f1": {
    kind: "finding", id: "f1", severity: "warning", rule: "no-floating-promises", tool: "eslint", status: "new", count: 12,
    message: "Promises must be awaited, end with a call to .catch, or be explicitly marked as ignored.", path: "src/server/listen.ts", line: 88, endLine: 91,
  },
  "task:compile": {
    kind: "task", id: "compile", name: ":packages:cli:compileKotlin", state: "succeeded", durationMs: 12400, waitMs: 3100,
    after: [":base:jar", ":protocol:generate", ":tools:shade"], cache: "miss", artifact: { name: "cli.jar", bytes: 4_200_000 },
  },
};
const resolve: HoverCardResolver = (kind, id) => models[`${kind}:${id}`];

function page(children?: React.ReactNode) {
  return render(<>
    <HoverCardLayer resolve={resolve} />
    <div data-eld-graphic="">
      <button type="button" data-eld-card="test:t1" title="resolve · failed">one</button>
      <button type="button" data-eld-card="test:t2">two</button>
      <button type="button" data-eld-card="test:missing" title="plain hint">none</button>
    </div>
    <button type="button">plain</button>
    {children}
  </>);
}

const card = () => screen.getByRole("tooltip", { hidden: true });
const hover = (el: Element) => fireEvent.pointerOver(el, { pointerType: "mouse" });
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("HoverCardLayer", () => {
  it("shows host-defined details for a custom target kind", () => {
    page(<button type="button" data-eld-card="benchmark:compile">build</button>);
    hover(screen.getByText("build"));
    wait(150);
    expect(card()).toHaveTextContent("Compile");
    expect(card()).toHaveTextContent("Within budget");
    expect(within(card()).getByRole("term")).toHaveTextContent("Median");
    expect(within(card()).getByRole("definition")).toHaveTextContent("3.1 s");
  });

  it("opens a target's card after a short rest, and closes it shortly after the pointer leaves", () => {
    page();
    const one = screen.getByRole("button", { name: "one" });
    hover(one);
    expect(card()).not.toBeVisible();
    wait(149);
    expect(card()).not.toBeVisible();
    wait(1);
    expect(card()).toBeVisible();
    expect(card()).toHaveTextContent("Failed");
    expect(card()).toHaveTextContent("resolves a relative import");
    hover(screen.getByRole("button", { name: "plain" }));
    wait(79);
    expect(card()).toBeVisible();
    wait(1);
    expect(card()).not.toBeVisible();
  });

  it("moves from one open card to the next at once, and reopens at once just after closing", () => {
    page();
    hover(screen.getByRole("button", { name: "one" }));
    wait(150);
    hover(screen.getByRole("button", { name: "two" }));
    expect(card()).toHaveTextContent("parses flags");
    expect(card()).not.toHaveTextContent("resolves a relative import");
    hover(screen.getByRole("button", { name: "plain" }));
    wait(80);
    expect(card()).not.toBeVisible();
    hover(screen.getByRole("button", { name: "one" }));
    expect(card()).toBeVisible();
  });

  it("opens on keyboard focus at once and closes when focus leaves", () => {
    page();
    const one = screen.getByRole("button", { name: "one" });
    act(() => one.focus());
    expect(card()).toBeVisible();
    expect(card()).toHaveTextContent("resolves a relative import");
    act(() => one.blur());
    expect(card()).not.toBeVisible();
  });

  it("does not open for the focus a mouse press gives, and a press closes an open card", () => {
    page();
    const one = screen.getByRole("button", { name: "one" });
    hover(one);
    wait(150);
    fireEvent.pointerDown(one, { pointerType: "mouse" });
    expect(card()).not.toBeVisible();
    act(() => one.focus());
    hover(one);
    wait(150);
    expect(card()).not.toBeVisible();
  });

  it("opens on a tap, and a tap elsewhere closes it", () => {
    page();
    const one = screen.getByRole("button", { name: "one" });
    fireEvent.pointerDown(one, { pointerType: "touch" });
    fireEvent.pointerLeave(document.documentElement, { pointerType: "touch" });
    expect(card()).toBeVisible();
    fireEvent.pointerDown(document.body, { pointerType: "touch" });
    expect(card()).not.toBeVisible();
  });

  it("shows nothing where the resolver has no model", () => {
    page();
    hover(screen.getByRole("button", { name: "none" }));
    wait(500);
    expect(card()).not.toBeVisible();
    expect(card()).toBeEmptyDOMElement();
    act(() => screen.getByRole("button", { name: "none" }).focus());
    expect(card()).not.toBeVisible();
  });

  it("closes on Escape and stays closed until the pointer goes elsewhere", () => {
    page();
    const one = screen.getByRole("button", { name: "one" });
    hover(one);
    wait(150);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(card()).not.toBeVisible();
    hover(one);
    wait(500);
    expect(card()).not.toBeVisible();
    hover(screen.getByRole("button", { name: "plain" }));
    hover(one);
    wait(150);
    expect(card()).toBeVisible();
  });

  it("closes a pointer's card when the page scrolls, and lets a focused target keep its card", () => {
    page();
    const one = screen.getByRole("button", { name: "one" });
    vi.spyOn(one, "getBoundingClientRect").mockReturnValue(new DOMRect(100, 100, 16, 16));
    hover(one);
    wait(150);
    fireEvent.scroll(window);
    expect(card()).not.toBeVisible();
    act(() => one.focus());
    fireEvent.scroll(window);
    expect(card()).toBeVisible();
  });

  it("describes its target while open, as a tooltip", () => {
    page();
    const one = screen.getByRole("button", { name: "one" });
    one.setAttribute("aria-describedby", "other");
    act(() => one.focus());
    expect(card()).toHaveAttribute("role", "tooltip");
    expect(one).toHaveAttribute("aria-describedby", `other ${card().id}`);
    act(() => one.blur());
    expect(one).toHaveAttribute("aria-describedby", "other");
    expect(card()).toHaveAttribute("hidden");
  });

  it("draws a halo behind an open card that leaves out its target, unless turned off", () => {
    const { unmount } = page();
    const one = screen.getByRole("button", { name: "one" });
    act(() => one.focus());
    const halo = card().querySelector("[data-halo]") as HTMLElement;
    expect(halo).not.toBeNull();
    expect(halo.compareDocumentPosition(card().querySelector("[data-card]")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(card().style.getPropertyValue("--hole-w")).toMatch(/px$/);
    unmount();
    render(<><HoverCardLayer resolve={resolve} halo={false} /><button type="button" data-eld-card="test:t1">bare</button></>);
    act(() => screen.getByRole("button", { name: "bare" }).focus());
    expect(card().querySelector("[data-card]")).not.toBeNull();
    expect(card().querySelector("[data-halo]")).toBeNull();
  });

  it("stands in for a target's plain hint, and leaves hints without a card to HintLayer", () => {
    render(<>
      <HintLayer />
      <HoverCardLayer resolve={resolve} openDelay={0} />
      <button type="button" data-eld-card="test:t1" title="resolve · failed">one</button>
      <button type="button" data-eld-card="test:missing" title="plain hint">none</button>
    </>);
    const [hint, rich] = screen.getAllByRole("tooltip", { hidden: true }) as [HTMLElement, HTMLElement];
    const one = screen.getByRole("button", { name: "one" });
    hover(one);
    expect(rich).toBeVisible();
    expect(hint).not.toBeVisible();
    expect(one).not.toHaveAttribute("title");
    expect(one).toHaveAttribute("aria-describedby", rich.id);
    hover(screen.getByRole("button", { name: "none" }));
    expect(hint).toBeVisible();
    expect(hint).toHaveTextContent("plain hint");
    wait(80);
    expect(rich).not.toBeVisible();
  });

  it("places the card inside the viewport and off its target", () => {
    page();
    const one = screen.getByRole("button", { name: "one" });
    // Hard against the viewport's top right corner: no room above, and centring would leave the viewport.
    const anchor = new DOMRect(window.innerWidth - 20, 4, 16, 16);
    vi.spyOn(one, "getBoundingClientRect").mockReturnValue(anchor);
    vi.spyOn(card(), "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 300, 180));
    act(() => one.focus());
    const left = parseFloat(card().style.left), top = parseFloat(card().style.top);
    expect(card()).toHaveAttribute("data-side", "bottom");
    expect(top).toBeGreaterThanOrEqual(anchor.bottom);
    expect(left).toBeGreaterThanOrEqual(8);
    expect(left + 300).toBeLessThanOrEqual(window.innerWidth - 8);
    expect(top + 180).toBeLessThanOrEqual(window.innerHeight - 8);
  });
});

describe("placeHoverCard", () => {
  const viewport = { width: 1000, height: 700 }, size = { width: 300, height: 160 };
  const overlaps = (place: { left: number; top: number }, anchor: { left: number; top: number; right: number; bottom: number }) =>
    place.left < anchor.right && place.left + size.width > anchor.left && place.top < anchor.bottom && place.top + size.height > anchor.top;

  it("leaves a grid through the nearer edge: above a row in its upper half, below one in its lower half", () => {
    const within = { left: 100, top: 200, right: 900, bottom: 500 };
    const upper = { left: 400, top: 220, right: 416, bottom: 236 }, lower = { left: 400, top: 460, right: 416, bottom: 476 };
    expect(placeHoverCard({ anchor: upper, card: size, viewport, within })).toMatchObject({ side: "top", top: 220 - 6 - 160 });
    expect(placeHoverCard({ anchor: lower, card: size, viewport, within })).toMatchObject({ side: "bottom", top: 476 + 6 });
  });

  it("sets a tile's card beside it, toward the nearer edge of the map", () => {
    const within = { left: 350, top: 100, right: 650, bottom: 500 };
    const west = { left: 360, top: 200, right: 460, bottom: 300 }, east = { left: 500, top: 200, right: 580, bottom: 300 };
    expect(placeHoverCard({ anchor: west, card: size, viewport, within, prefer: "inline" })).toMatchObject({ side: "left", left: 360 - 6 - 300, top: 200 });
    expect(placeHoverCard({ anchor: east, card: size, viewport, within, prefer: "inline" })).toMatchObject({ side: "right", left: 586 });
  });

  it("flips when the preferred side has no room, then changes axis, and never covers the target while a side has room", () => {
    const top = { left: 400, top: 20, right: 416, bottom: 36 };
    expect(placeHoverCard({ anchor: top, card: size, viewport })).toMatchObject({ side: "bottom", clear: true });
    const edge = { left: 10, top: 300, right: 110, bottom: 400 };
    expect(placeHoverCard({ anchor: edge, card: size, viewport, prefer: "inline", within: { left: 0, top: 0, right: 1000, bottom: 700 } })).toMatchObject({ side: "right" });
    // A wide band across a short viewport: nothing fits above or below, so the card goes beside it.
    const band = { left: 380, top: 100, right: 620, bottom: 260 };
    const beside = placeHoverCard({ anchor: band, card: size, viewport: { width: 1000, height: 360 } });
    expect(beside.clear).toBe(true);
    expect(["left", "right"]).toContain(beside.side);
    for (const anchor of [top, edge, band]) {
      for (const prefer of ["block", "inline"] as const) {
        const place = placeHoverCard({ anchor, card: size, viewport, prefer });
        expect(overlaps(place, anchor)).toBe(false);
        expect(place.left).toBeGreaterThanOrEqual(8);
        expect(place.top).toBeGreaterThanOrEqual(8);
        expect(place.left + size.width).toBeLessThanOrEqual(viewport.width - 8);
        expect(place.top + size.height).toBeLessThanOrEqual(viewport.height - 8);
      }
    }
  });

  it("stays in the viewport and says so when no side has room", () => {
    const place = placeHoverCard({ anchor: { left: 20, top: 20, right: 580, bottom: 180 }, card: size, viewport: { width: 600, height: 200 } });
    expect(place.clear).toBe(false);
    expect(place.sheet).toBeUndefined();
    expect(place.left).toBeGreaterThanOrEqual(8);
    expect(place.left + size.width).toBeLessThanOrEqual(592);
    expect(place.top).toBe(8);
  });

  it("is a sheet at the far edge of a narrow viewport when no side has room", () => {
    const viewport = { width: 390, height: 300 };
    const low = placeHoverCard({ anchor: { left: 10, top: 120, right: 380, bottom: 290 }, card: { width: 374, height: 150 }, viewport });
    expect(low).toMatchObject({ sheet: "top", top: 8, left: 8, clear: false });
    const high = placeHoverCard({ anchor: { left: 10, top: 10, right: 380, bottom: 180 }, card: { width: 374, height: 150 }, viewport });
    expect(high).toMatchObject({ sheet: "bottom", top: 142, left: 8 });
  });
});

describe("HoverCard", () => {
  const draw = (key: string) => within(render(<HoverCard model={models[key]!} />).container);

  it("draws a failed test: outcome, name, where, the failure in a line each, and its facts", () => {
    const view = draw("test:t1");
    expect(view.getByText("Failed")).toBeInTheDocument();
    expect(view.getByText("resolve.test.ts")).toBeInTheDocument();
    expect(view.getByText(":42")).toBeInTheDocument();
    expect(view.getByText("AssertionError: expected paths to match")).toBeInTheDocument();
    expect(view.queryByText(/at resolve\.test\.ts/)).not.toBeInTheDocument();
    expect(view.getByText("\"./a.ts\"").textContent).toBe("Expected: \"./a.ts\"");
    expect(view.getByText("Duration").nextElementSibling).toHaveTextContent(/1\.24\s*s · slow/);
    expect(view.getByText("Attempt").nextElementSibling).toHaveTextContent("2 of 3");
    expect(view.getByText("Runner").nextElementSibling).toHaveTextContent("vitest");
    expect(view.getByRole("img", { name: "TypeScript" })).toBeInTheDocument();
    expect(view.getByText("Click to open")).toBeInTheDocument();
  });

  it("draws a test known only by its id as an empty card, and a passed one without a failure", () => {
    const { container } = render(<HoverCard model={{ kind: "test", id: "x", opens: false }} />);
    expect(container.firstElementChild).toBeEmptyDOMElement();
    const view = draw("test:t2");
    expect(view.getByText("Passed")).toBeInTheDocument();
    expect(view.queryByText("Attempt")).not.toBeInTheDocument();
  });

  it("draws a group's counts worst first, its total, duration and slowest test", () => {
    const view = draw("test-group:src/resolve.test.ts");
    expect(view.getAllByRole("listitem").map(item => item.textContent)).toEqual(["!1Errored", "✕3Failed", "–2Skipped", "✓118Passed"]);
    expect(view.getByText("Tests").nextElementSibling).toHaveTextContent("124");
    expect(view.getByText("Slowest").nextElementSibling).toHaveTextContent(/2\.21\s*s · resolves a symlink loop/);
  });

  it("draws the rest of a box: how many are hidden, how many need attention, and where a click goes", () => {
    const view = draw("test-more:src/resolve.test.ts");
    expect(view.getByText("72 more")).toBeInTheDocument();
    expect(view.getByText("2 need attention")).toBeInTheDocument();
    expect(view.getByText("Click to list all of resolve.test.ts")).toBeInTheDocument();
  });

  it("draws a file's coverage in its tile's colour against its gate", () => {
    const view = draw("coverage-file:src/compiler/resolve.ts");
    const card = view.getByText("379 / 500").closest<HTMLElement>("[data-card]")!;
    // The card, the figure and each share carry the treemap's mix for their own value.
    const mix = (el: Element) => (el as HTMLElement).style.getPropertyValue("--eld-coverage-mix");
    expect(mix(card)).not.toBe("");
    expect(mix(view.getByText("75.8").closest(".eld-coverage-mark")!)).toBe(mix(card));
    expect(view.getByText("4.2 pts below 80% target")).toBeInTheDocument();
    expect(view.getByText("Missed lines").nextElementSibling).toHaveTextContent("121 · 12.5% of all missed");
    expect(view.getByText("Uncovered").nextElementSibling).toHaveTextContent("40–41, 57, 88–97, 120–131 +2 more");
    const share = (label: string) => view.getByText(label).nextElementSibling!.querySelector(".eld-coverage-mark")!;
    expect(mix(share("Branches"))).not.toBe(mix(share("Functions")));
    expect(view.getByRole("img", { name: "Lines 75.8%" })).toBeInTheDocument();
  });

  it("draws a folder's coverage with its file count and worst file", () => {
    const view = draw("coverage-folder:src/compiler");
    expect(view.getByText("10.0 pts above 80% target")).toBeInTheDocument();
    expect(view.getByText("Files").nextElementSibling).toHaveTextContent("14");
    expect(view.getByText("Worst file").nextElementSibling).toHaveTextContent(/41\.0\s*% · parse\.ts/);
  });

  it("draws a finding and a build task, and takes translated words", () => {
    const finding = draw("finding:f1");
    expect(finding.getByText("Warning")).toBeInTheDocument();
    expect(finding.getByText("no-floating-promises")).toBeInTheDocument();
    expect(finding.getByText("eslint")).toBeInTheDocument();
    expect(finding.getByText(":88–91")).toBeInTheDocument();
    expect(finding.getByText("State").nextElementSibling).toHaveTextContent("New");
    expect(finding.getByText("Occurrences").nextElementSibling).toHaveTextContent("12");
    const task = draw("task:compile");
    expect(task.getByText("Succeeded")).toBeInTheDocument();
    expect(task.getByText("Waited").nextElementSibling).toHaveTextContent(/3\.10\s*s/);
    expect(task.getByText("After").nextElementSibling).toHaveTextContent(":base:jar, :protocol:generate +1 more");
    expect(task.getByText("Cache").nextElementSibling).toHaveTextContent("miss");
    expect(task.getByText("Output").nextElementSibling).toHaveTextContent(/4\.2\s*MB · cli\.jar/);
    const translated = within(render(<HoverCard model={models["task:compile"]!} labels={{ succeeded: "Erfolgreich", open: "Zum Öffnen klicken" }} />).container);
    expect(translated.getByText("Erfolgreich")).toBeInTheDocument();
    expect(translated.getByText("Zum Öffnen klicken")).toBeInTheDocument();
  });
});
