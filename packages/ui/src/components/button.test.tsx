import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { cn } from "../lib/utils";
import { Button } from "./button";
import { buttonVariants } from "./button-variants";

describe("Button", () => {
  it("keeps default, explicit and null variants separate when reusing classes", () => {
    const { rerender } = render(<Button />);
    const button = screen.getByRole("button");
    for (const variant of ["outline", "primary", undefined, null] as const) {
      for (const size of ["lg", "icon", undefined, null] as const) {
        rerender(<Button variant={variant} size={size} />);
        expect(button.className).toBe(cn(buttonVariants({ variant, size })));
      }
    }
  });

  it("applies slot classes last and keeps per-button overrides out of the next render", () => {
    const ref = createRef<HTMLButtonElement>();
    const { rerender } = render(<Button ref={ref} className="px-5 text-lg" render={<button className="px-8" />} />);
    const button = screen.getByRole("button");
    expect(ref.current).toBe(button);
    expect(button).toHaveClass("px-8", "text-lg");
    expect(button).not.toHaveClass("px-5");
    rerender(<Button render={<button />} />);
    expect(button.className).toBe(cn(buttonVariants()));
  });
});
