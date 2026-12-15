import { navigationClasses } from "../lib/navigation-styles";
import { createRef } from "react";
import { render, screen, act, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { TableOfContents } from "./table-of-contents";

const items = [
  { id: "overview", label: "Overview" },
  { id: "installation", label: "Installation" },
  { id: "advanced", label: "Advanced usage", depth: 1 },
];

describe("TableOfContents", () => {
  it("renders all items", () => {
    render(<TableOfContents items={items} activeId="overview" />);
    expect(screen.getByText("Overview")).toBeInTheDocument();
    expect(screen.getByText("Installation")).toBeInTheDocument();
    expect(screen.getByText("Advanced usage")).toBeInTheDocument();
  });

  it("marks the controlled activeId as current with primary styling", () => {
    render(<TableOfContents items={items} activeId="installation" />);
    const active = screen.getByRole("link", { name: "Installation" });
    expect(active).toHaveAttribute("aria-current", "location");
    expect(active).toHaveClass(navigationClasses.tocLink);

    const inactive = screen.getByRole("link", { name: "Overview" });
    expect(inactive).not.toHaveAttribute("aria-current");
  });

  it("shares private symbols across link states and scopes rail styles", () => {
    const { rerender } = render(<TableOfContents items={items} variant="mono" activeId="overview" />);
    const link = screen.getByRole("link", { name: "Overview" });
    expect(link).toHaveClass(navigationClasses.tocLink, navigationClasses.tocMono);
    rerender(<TableOfContents items={items} variant="release" activeId="installation" />);
    expect(link).toHaveClass(navigationClasses.tocLink, navigationClasses.tocRail);
    expect(link).not.toHaveClass(navigationClasses.tocMono);
    expect(link).not.toHaveAttribute("aria-current");
  });

  it("updates link labels and handlers without moving focus when the active item is unchanged", async () => {
    const user = userEvent.setup();
    const first = vi.fn();
    const next = vi.fn();
    const { rerender } = render(<TableOfContents items={items} activeId="overview" onSelect={first} />);
    const link = screen.getByRole("link", { name: "Overview" });
    link.focus();
    const renamed = [{ id: "overview", label: "Introduction" }, ...items.slice(1)];
    rerender(<TableOfContents items={renamed} activeId="overview" onSelect={next} />);
    expect(screen.getByRole("link", { name: "Introduction" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(next).toHaveBeenCalledWith("overview");
    expect(first).not.toHaveBeenCalled();
  });

  it("indents nested items further than top-level ones", () => {
    render(<TableOfContents items={items} activeId="overview" />);
    const nested = screen.getByRole("link", { name: "Advanced usage" });
    const top = screen.getByRole("link", { name: "Overview" });
    expect(parseFloat(nested.style.paddingInlineStart)).toBeGreaterThan(
      parseFloat(top.style.paddingInlineStart),
    );
  });

  it("calls onSelect with the item id when clicked", async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<TableOfContents items={items} activeId="overview" onSelect={onSelect} />);
    await user.click(screen.getByRole("link", { name: "Installation" }));
    expect(onSelect).toHaveBeenCalledWith("installation");
  });

  it("renders no active item when no headings are on the page", () => {
    expect(() => render(<TableOfContents items={items} />)).not.toThrow();
    const links = screen.getAllByRole("link");
    expect(links.every((link) => !link.hasAttribute("aria-current"))).toBe(true);
  });
});

describe("TableOfContents — scroll-spy", () => {
  // jsdom has no layout: give each section a settable viewport top.
  const tops: Record<string, number> = {};

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
      this: HTMLElement,
    ) {
      return { top: tops[this.id] ?? 0 } as DOMRect;
    });
    Object.defineProperty(document.documentElement, "scrollHeight", {
      configurable: true,
      value: 10_000,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function scrollTo(next: Record<string, number>) {
    Object.assign(tops, next);
    act(() => {
      // Two scroll events in one frame schedule a single update.
      fireEvent.scroll(window);
      fireEvent.scroll(window);
      expect(vi.getTimerCount()).toBe(1);
      vi.advanceTimersToNextFrame();
    });
  }

  function current() {
    return screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "location")
      .map((link) => link.textContent);
  }

  function renderWithSections() {
    return render(
      <>
        <div id="overview">Overview section</div>
        <div id="installation">Installation section</div>
        <div id="advanced">Advanced section</div>
        <TableOfContents items={items} />
      </>,
    );
  }

  it("highlights the first entry above the first heading", () => {
    Object.assign(tops, { overview: 300, installation: 900, advanced: 1500 });
    renderWithSections();
    expect(current()).toEqual(["Overview"]);
  });

  it("highlights the last heading above the activation line", () => {
    Object.assign(tops, { overview: 300, installation: 900, advanced: 1500 });
    renderWithSections();

    scrollTo({ overview: -500, installation: 50, advanced: 650 });
    expect(current()).toEqual(["Installation"]);

    // Long section: its heading is far above, but it stays current.
    scrollTo({ overview: -3000, installation: -2400, advanced: 4000 });
    expect(current()).toEqual(["Installation"]);

    scrollTo({ overview: -3600, installation: -3000, advanced: 90 });
    expect(current()).toEqual(["Advanced usage"]);
  });

  it("highlights the lowest visible heading at the bottom of the page", () => {
    Object.assign(tops, { overview: 300, installation: 900, advanced: 1500 });
    renderWithSections();
    Object.defineProperty(document.documentElement, "scrollHeight", {
      configurable: true,
      value: window.innerHeight,
    });
    scrollTo({ overview: -200, installation: 40, advanced: 400 });
    expect(current()).toEqual(["Advanced usage"]);
  });

  it("defers measurements offscreen and refreshes once when the navigation returns", () => {
    const observe = vi.fn();
    const disconnect = vi.fn();
    let notify!: IntersectionObserverCallback;
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback: IntersectionObserverCallback) { notify = callback; }
      observe = observe;
      disconnect = disconnect;
    });
    const report = (isIntersecting: boolean) => act(() => {
      notify([{ isIntersecting, intersectionRatio: isIntersecting ? 1 : 0 } as IntersectionObserverEntry], {} as IntersectionObserver);
    });
    const ref = createRef<HTMLElement>();
    Object.assign(tops, { overview: 300, installation: 900, advanced: 1500 });
    const { unmount } = render(<>
      {items.map(item => <section key={item.id} id={item.id} />)}
      <TableOfContents items={items} ref={ref} />
    </>);
    expect(ref.current).toBe(screen.getByRole("navigation"));
    expect(observe).toHaveBeenCalledExactlyOnceWith(ref.current);
    expect(current()).toEqual(["Overview"]);
    const measure = vi.mocked(HTMLElement.prototype.getBoundingClientRect);
    measure.mockClear();
    fireEvent.scroll(window);
    report(false);
    Object.assign(tops, { overview: -400, installation: 0, advanced: 500 });
    fireEvent.scroll(window);
    fireEvent.resize(window);
    expect(vi.getTimerCount()).toBe(0);
    expect(measure).not.toHaveBeenCalled();
    expect(current()).toEqual(["Overview"]);
    report(true);
    expect(vi.getTimerCount()).toBe(1);
    act(() => { vi.advanceTimersToNextFrame(); });
    expect(measure).toHaveBeenCalledTimes(items.length);
    expect(current()).toEqual(["Installation"]);
    report(false);
    Object.assign(tops, { overview: -800, installation: -400, advanced: 30 });
    report(true);
    act(() => { vi.advanceTimersToNextFrame(); });
    expect(current()).toEqual(["Advanced usage"]);
    expect(vi.getTimerCount()).toBe(0);
    unmount();
    expect(disconnect).toHaveBeenCalledOnce();
    expect(ref.current).toBeNull();
  });

  it("drops pending measurements on control changes and unmount", () => {
    const { rerender, unmount } = render(<TableOfContents items={items} />);
    fireEvent.scroll(window);
    expect(vi.getTimerCount()).toBe(1);
    rerender(<TableOfContents items={items} activeId="installation" />);
    expect(vi.getTimerCount()).toBe(0);
    expect(current()).toEqual(["Installation"]);
    rerender(<TableOfContents items={items} />);
    fireEvent.resize(window);
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("does not scroll-spy when activeId is controlled", () => {
    Object.assign(tops, { overview: -100 });
    render(
      <>
        <div id="overview">Overview section</div>
        <div id="installation">Installation section</div>
        <TableOfContents items={items} activeId="overview" />
      </>,
    );
    Object.assign(tops, { overview: -500, installation: -100 });
    fireEvent.scroll(window);
    expect(vi.getTimerCount()).toBe(0);
    expect(current()).toEqual(["Overview"]);
  });
});

describe("release and tour navigation", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    history.replaceState(null, "", location.pathname);
  });

  it("uses half-open bounds, clears gaps and leaves the tour at its end", () => {
    let y = 0;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const top = [100, 300, 600][items.findIndex(item => item.id === this.id)]! - y;
      return { top, bottom: top + 200 } as DOMRect;
    });
    const { container } = render(<>
      {items.map(item => <section id={item.id} key={item.id} />)}
      <TableOfContents variant="tour" items={items} activationOffset={50} />
    </>);
    for (const [scroll, expected] of [[0, null], [50, "#overview"], [250, "#installation"],
      [450, null], [550, "#advanced"], [750, null]] as const) {
      y = scroll;
      fireEvent.scroll(window);
      act(() => { vi.advanceTimersToNextFrame(); });
      const active = container.querySelectorAll('[aria-current="location"]');
      expect(Array.from(active, a => a.getAttribute("href"))).toEqual(expected ? [expected] : []);
    }
  });

  it("keeps a release description inside the link without treating it as a date", () => {
    const archive = [{ id: "archive", label: "Earlier releases", detail: "1.6 – 1.2" }];
    const { rerender } = render(<TableOfContents variant="release" items={archive} activeId="archive" />);
    const link = screen.getByRole("link", { name: /^Earlier releases\s*1\.6 – 1\.2$/ });
    expect(link).toHaveAttribute("href", "#archive");
    expect(link).toHaveAttribute("aria-current", "location");
    expect(link.querySelector("time")).toBeNull();
    rerender(<TableOfContents items={archive} activeId="archive" />);
    expect(screen.getByRole("link")).toHaveTextContent(/^Earlier releases$/);
  });

  it("renders a dated real link and permits an explicitly empty controlled selection", () => {
    const item = { ...items[0]!, date: { label: "May 1", dateTime: "2026-05-01" } };
    render(<TableOfContents variant="release" activeId={null} items={[item]} />);
    const anchor = screen.getByRole("link");
    expect(anchor).toHaveAttribute("href", "#overview");
    expect(anchor.querySelector("time")).toHaveAttribute("datetime", "2026-05-01");
    expect(anchor).not.toHaveAttribute("aria-current");
  });

  it("follows the requested release when all sections fit on screen", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const top = 32 + items.findIndex(item => item.id === this.id) * 160;
      return { top, bottom: top + 150 } as DOMRect;
    });
    Object.defineProperty(document.documentElement, "scrollHeight", { configurable: true, value: window.innerHeight });
    const body = items.map(item => <section key={item.id} id={item.id} />);
    render(<>{body}<TableOfContents variant="release" items={items} /></>);
    expect(screen.getByRole("link", { current: "location" })).toHaveTextContent("Overview");
    history.replaceState(null, "", "#installation");
    fireEvent(window, new HashChangeEvent("hashchange"));
    act(() => { vi.advanceTimersToNextFrame(); });
    expect(screen.getByRole("link", { current: "location" })).toHaveTextContent("Installation");
  });

  it("reveals an initial deep link once when the target mounts late", () => {
    history.replaceState(null, "", "#installation");
    const reveal = vi.fn();
    const target = document.createElement("section");
    target.id = "installation";
    target.scrollIntoView = reveal;
    document.body.append(target);
    try {
      const { rerender } = render(<TableOfContents items={items} variant="tour" />);
      rerender(<TableOfContents items={[...items]} variant="tour" />);
      expect(reveal).toHaveBeenCalledTimes(1);
    } finally {
      target.remove();
    }
  });
});
