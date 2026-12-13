import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { Separator } from "./separator";

describe("Separator", () => {
  it("renders with the separator role", () => {
    render(<Separator />);
    expect(screen.getByRole("separator")).toBeInTheDocument();
  });

  it("defaults to a horizontal orientation", () => {
    render(<Separator />);
    expect(screen.getByRole("separator")).toHaveAttribute("aria-orientation", "horizontal");
  });

  it("reflects a vertical orientation", () => {
    render(<Separator orientation="vertical" />);
    expect(screen.getByRole("separator")).toHaveAttribute("aria-orientation", "vertical");
  });

  it("carries the separator data-slot", () => {
    render(<Separator />);
    expect(screen.getByRole("separator")).toHaveAttribute("data-slot", "separator");
  });

  it("keeps its node, ref, stateful styles and Base UI events on orientation changes", () => {
    const ref = createRef<HTMLDivElement>();
    const { rerender } = render(<Separator ref={ref} />);
    const node = screen.getByRole("separator");
    expect(ref.current).toBe(node);
    expect(node).toHaveAttribute("data-orientation", "horizontal");
    let handled = false;
    rerender(
      <Separator
        ref={ref}
        orientation="vertical"
        style={({ orientation }) => ({ width: orientation === "vertical" ? 2 : 1 })}
        onClick={event => { event.preventBaseUIHandler(); handled = true; }}
      />,
    );
    expect(ref.current).toBe(node);
    expect(node).toHaveAttribute("data-orientation", "vertical");
    expect(node).toHaveStyle({ width: "2px" });
    fireEvent.click(node);
    expect(handled).toBe(true);
  });

  it("lets forwarded DOM attributes override the plain divider defaults", () => {
    render(<Separator role="toolbar" aria-orientation="vertical" data-slot="tools" />);
    const node = screen.getByRole("toolbar");
    expect(node).toHaveAttribute("data-slot", "tools");
    expect(node).toHaveAttribute("aria-orientation", "vertical");
    expect(node).toHaveAttribute("data-orientation", "horizontal");
  });

  it("composes a custom host with orientation and consumer overrides", () => {
    render(<Separator orientation="vertical" className="bg-card" render={<span className="custom" />} />);
    const node = screen.getByRole("separator");
    expect(node.tagName).toBe("SPAN");
    expect(node).toHaveAttribute("aria-orientation", "vertical");
    expect(node).toHaveClass("custom", "bg-card");
    expect(node).not.toHaveClass("bg-border");
  });

  it("merges a consumer className", () => {
    render(<Separator className="my-divider" />);
    expect(screen.getByRole("separator")).toHaveClass("my-divider");
  });
});
