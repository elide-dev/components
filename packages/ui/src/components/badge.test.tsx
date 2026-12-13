import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { cn } from "../lib/utils";
import { badgeVariants } from "./badge-variants";
import { Badge } from "./badge";

describe("Badge", () => {
  it("renders its children", () => {
    render(<Badge>Beta</Badge>);
    expect(screen.getByText("Beta")).toBeInTheDocument();
  });

  it("renders a status dot when `dot` is set", () => {
    const { container } = render(<Badge dot>Live</Badge>);
    // The dot is a decorative leading span with bg-current.
    expect(container.querySelector("span > span.bg-current")).toBeInTheDocument();
  });

  it("resolves each size and tone independently of neighboring overrides", () => {
    const { container } = render(
      <>
        <Badge variant="supported" size="sm" />
        <Badge variant="supported" size="sm" className="px-6" />
        <Badge variant="supported" size="sm" />
        <Badge variant="missing" size="md" />
      </>,
    );
    const small = cn(badgeVariants({ variant: "supported", size: "sm" }));
    expect(Array.from(container.children, node => node.className)).toEqual([
      small, cn(small, "px-6"), small, cn(badgeVariants({ variant: "missing", size: "md" })),
    ]);
  });

  it("merges a consumer className", () => {
    render(<Badge className="custom-x">Tag</Badge>);
    expect(screen.getByText("Tag")).toHaveClass("custom-x");
  });
});
