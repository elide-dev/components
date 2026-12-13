import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { cn } from "../lib/utils";
import { Button } from "./button";
import { buttonVariants } from "./button-variants";

describe("Button", () => {
  it("matches the full Tailwind merge for every built-in variant and size", () => {
    const { rerender } = render(<Button />);
    const button = screen.getByRole("button");
    for (const variant of ["primary", "gradient", "outline", "ghost", "changelog", undefined, null] as const) {
      for (const size of ["sm", "md", "lg", "icon", "icon-sm", undefined, null] as const) {
        rerender(<Button variant={variant} size={size} />);
        expect(button.className).toBe(cn(buttonVariants({ variant, size })));
      }
    }
  });

  it("keeps overrides separate while alternating between stock styles", () => {
    const { rerender } = render(<Button />);
    const button = screen.getByRole("button");
    for (const variant of ["outline", "primary", "outline", "primary"] as const) {
      const stock = buttonVariants({ variant, size: "lg" });
      const className = "gap-2 border-transparent text-lg";
      rerender(<Button variant={variant} size="lg" className={className} />);
      expect(button.className).toBe(cn(stock, className));
      rerender(<Button variant={variant} size="lg" />);
      expect(button.className).toBe(cn(stock));
    }
  });

  it("applies slot classes last and keeps per-button overrides out of the next render", () => {
    const ref = createRef<HTMLButtonElement>();
    const { rerender } = render(<Button ref={ref} className="px-5 text-lg" render={<button className="px-3" />} />);
    const button = screen.getByRole("button");
    expect(ref.current).toBe(button);
    expect(button).toHaveClass("px-3", "text-lg");
    expect(button).not.toHaveClass("px-5");
    rerender(<Button render={<button />} />);
    expect(button.className).toBe(cn(buttonVariants()));
  });
});
