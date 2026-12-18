import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MessagesProvider } from "../i18n";
import { FadeIn, Loadable, LoadingBar, ProgressBar, Skeleton, SkeletonText, Spinner } from "./loaders";

describe("LoadingBar", () => {
  it("is a progressbar only while loading, with a value when one is known", () => {
    const { container, rerender } = render(<LoadingBar />);
    const bar = container.querySelector("[data-slot='loading-bar']")!;
    expect(bar).toHaveAttribute("aria-hidden", "true");
    expect(bar).toHaveAttribute("data-state", "idle");

    rerender(<LoadingBar state="loading" />);
    const busy = screen.getByRole("progressbar", { name: "Loading" });
    expect(busy).not.toHaveAttribute("aria-valuenow");
    expect(busy).not.toHaveAttribute("data-value");

    rerender(<LoadingBar state="loading" value={0.42} label="Loading page" />);
    const known = screen.getByRole("progressbar", { name: "Loading page" });
    expect(known).toHaveAttribute("aria-valuenow", "42");
    expect(known.style.getPropertyValue("--eld-burn-value")).toBe("0.42");

    rerender(<LoadingBar state="done" />);
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(bar).toHaveAttribute("data-state", "done");
  });

  it("is decorative in scroll mode, whatever the state", () => {
    const { container } = render(<LoadingBar mode="scroll" state="loading" placement="container" />);
    const bar = container.querySelector("[data-slot='loading-bar']")!;
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(bar).toHaveAttribute("data-mode", "scroll");
    expect(bar).not.toHaveAttribute("data-state");
    expect(bar).toHaveAttribute("data-placement", "container");
  });
});

describe("Spinner", () => {
  it("announces what is loading, localized, and can defer to the control around it", () => {
    const { rerender } = render(
      <MessagesProvider messages={{ loaders: { loading: "Wird geladen" } }}>
        <Spinner />
      </MessagesProvider>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Wird geladen");
    rerender(<Spinner label="" size="sm" />);
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("ProgressBar", () => {
  it("reports a clamped percentage of max, with words when given", () => {
    const { rerender } = render(<ProgressBar value={3} max={8} valueText="3 of 8 files" label="Upload" tone="good" />);
    const bar = screen.getByRole("progressbar", { name: "Upload" });
    expect(bar).toHaveAttribute("aria-valuenow", "38");
    expect(bar).toHaveAttribute("aria-valuetext", "3 of 8 files");
    expect(bar).toHaveAttribute("data-tone", "good");
    rerender(<ProgressBar value={12} max={8} />);
    expect(screen.getByRole("progressbar", { name: "Progress" })).toHaveAttribute("aria-valuenow", "100");
  });

  it("is indeterminate without a value", () => {
    render(<ProgressBar label="Resolving" />);
    const bar = screen.getByRole("progressbar", { name: "Resolving" });
    expect(bar).not.toHaveAttribute("aria-valuenow");
    expect(bar).not.toHaveAttribute("aria-valuemax");
  });
});

describe("Skeletons", () => {
  it("are hidden from assistive technology and take sizes", () => {
    const { container } = render(
      <>
        <Skeleton shape="circle" width={32} />
        <Skeleton shape="block" width="100%" height="8rem" />
        <SkeletonText lines={4} />
      </>,
    );
    const [circle, block] = container.querySelectorAll<HTMLElement>("[data-slot='skeleton']");
    expect(circle!.style.getPropertyValue("--eld-skeleton-size")).toBe("32px");
    expect(block!.style.inlineSize).toBe("100%");
    expect(block!.style.blockSize).toBe("8rem");
    expect(container.querySelector("[data-slot='skeleton-text']")!.children).toHaveLength(4);
    for (const shape of container.querySelectorAll("[data-slot^='skeleton']")) expect(shape.closest("[aria-hidden='true']")).not.toBeNull();
  });
});

describe("Loadable and FadeIn", () => {
  it("marks the region busy with a fallback, then shows its content", () => {
    const { container, rerender } = render(<Loadable loading><p>Report</p></Loadable>);
    const region = container.querySelector("[data-slot='loadable']")!;
    expect(region).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText("Report")).toBeNull();
    expect(region.querySelector("[data-slot='skeleton-text']")).not.toBeNull();

    rerender(<Loadable loading={false} effect="rise"><p>Report</p></Loadable>);
    expect(region).not.toHaveAttribute("aria-busy");
    expect(screen.getByText("Report").closest("[data-slot='fade-in']")).toHaveAttribute("data-effect", "rise");
  });

  it("staggers with a delay", () => {
    render(<FadeIn delay={80}>Row</FadeIn>);
    expect(screen.getByText("Row").style.getPropertyValue("--eld-fade-delay")).toBe("80ms");
  });
});
