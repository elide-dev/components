import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ChangeIndicator } from "./change-indicator";

it("keeps the direction apart from the judgment and reads as one sentence", () => {
  const { container } = render(<ChangeIndicator direction="down" tone="improved" amount="12%" label="Down 12 percent" since="since Dec 24" />);
  expect(container.firstChild).toHaveAttribute("data-direction", "down");
  expect(container.firstChild).toHaveAttribute("data-tone", "improved");
  expect(screen.getByText("Down 12 percent")).toBeInTheDocument();
  expect(screen.getByText("12%")).toHaveAttribute("aria-hidden", "true");
  expect(screen.getByText("↓")).toHaveAttribute("aria-hidden", "true");
  expect(screen.getByText("since Dec 24")).toBeVisible();
});
