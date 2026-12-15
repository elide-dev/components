import { badgeClasses as css } from "../lib/styles/badge";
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
    expect(container.querySelector(`span > span.${css.dot}`)).toBeInTheDocument();
  });

  it("matches the full Tailwind merge for every built-in variant and size", () => {
    const { container, rerender } = render(<Badge />);
    for (const variant of ["neutral", "primary", "supported", "partial", "missing", undefined, null] as const) {
      for (const size of ["sm", "md", undefined, null] as const) {
        rerender(<Badge variant={variant} size={size} />);
        expect(container.firstElementChild?.className).toBe(cn(badgeVariants({ variant, size })));
      }
    }
  });

  it("resolves each size and tone independently of neighboring overrides", () => {
    const { container } = render(
      <>
        <Badge variant="supported" size="sm" />
        <Badge variant="supported" size="sm" className="px-4" />
        <Badge variant="supported" size="sm" />
        <Badge variant="missing" size="md" />
      </>,
    );
    const small = cn(badgeVariants({ variant: "supported", size: "sm" }));
    expect(Array.from(container.children, node => node.className)).toEqual([
      small, cn(small, "px-4"), small, cn(badgeVariants({ variant: "missing", size: "md" })),
    ]);
  });

  it("merges a consumer className", () => {
    render(<Badge className="custom-x">Tag</Badge>);
    expect(screen.getByText("Tag")).toHaveClass("custom-x");
  });
});
