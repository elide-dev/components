import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { RunVerdict } from "./run-verdict";

it.each([["failed", "Run failed", "✕"], ["succeeded", "Run succeeded", "✓"], ["canceled", "Run canceled", ""]] as const)(
  "names the %s verdict as a status with a mark of its own shape", (verdict, label, glyph) => {
    render(<RunVerdict verdict={verdict} label={label} />);
    const status = screen.getByRole("status", { name: label });
    expect(status).toHaveTextContent(`${glyph}${label}`);
    expect(status.querySelector("[aria-hidden]")).not.toBeNull();
  });
