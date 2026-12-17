import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { icon } from "./icon";
import { Check } from "./icons";

describe("icon", () => {
  it("draws one decorative span with its glyph", () => {
    const { container } = render(<Check className="size-4" />);
    const span = container.firstElementChild!;
    expect(span.tagName).toBe("SPAN");
    expect(span).toHaveAttribute("aria-hidden", "true");
    expect(span).toHaveAttribute("data-glyph");
    expect(span.childNodes).toHaveLength(0);
    expect(span).toHaveClass("size-4");
  });

  it("stays exposed when it is labelled, as Lucide's icons do", () => {
    const { getByRole } = render(<Check role="img" aria-label="Supported" />);
    expect(getByRole("img", { name: "Supported" })).not.toHaveAttribute("aria-hidden");
  });

  it("sizes its box and thickens a stroke heavier than the font's", () => {
    const { container } = render(<><Check size={11} strokeWidth={2.25} /><Check strokeWidth={1.5} /></>);
    const heavy = container.children[0] as HTMLElement, light = container.children[1] as HTMLElement;
    expect(heavy.style.inlineSize).toBe("11px");
    expect(heavy.style.getPropertyValue("--eld-icon-stroke")).toBe("0.25");
    expect(light.getAttribute("style")).toBeNull();
  });

  it("passes other attributes through, such as a button's icon position", () => {
    const { container } = render(<Check data-icon="inline-end" data-slot="indicator" />);
    expect(container.firstElementChild).toHaveAttribute("data-icon", "inline-end");
    expect(container.firstElementChild).toHaveAttribute("data-slot", "indicator");
  });

  it("stacks a tone glyph for a two-tone icon", () => {
    const Warning = icon("\u{e193}", "Warning", "\u{f0000}");
    const { container } = render(<Warning />);
    expect(container.firstElementChild).toHaveAttribute("data-glyph-tone", "\u{f0000}");
    expect(Warning.displayName).toBe("Warning");
  });
});
