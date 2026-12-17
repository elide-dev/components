import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { roundTrip } from "../contracts/test-helpers";
import { find } from "../stories/fixtures/navigation";
import { ApiSymbolDetails } from "./api-symbol-details";

it("shows the same exact overload by hover, keyboard and tap, with separate link destinations", async () => {
  const user = userEvent.setup();
  render(<ApiSymbolDetails {...roundTrip("ApiSymbolDetails", { symbol: find, previewLabel: "Preview" })} />);
  const link = screen.getByRole("link", { name: "find(String)" });
  expect(link).toHaveAttribute("href", find.href);
  const origin = screen.getByText("example.runtime.HotPath");
  expect(origin).not.toBeVisible();
  await user.hover(link);
  expect(origin).toBeVisible();
  await user.unhover(link);
  expect(origin).not.toBeVisible();
  await user.tab();
  expect(origin).toBeVisible();
  expect(screen.getByRole("link", { name: "runtime-kit.md" })).toHaveAttribute("href", find.markdownHref);
  await user.keyboard("{Escape}");
  expect(origin).not.toBeVisible();
  expect(link).toHaveFocus();
  await user.click(screen.getByRole("button", { name: "Preview" }));
  expect(origin).toBeVisible();
  await user.keyboard("{Escape}");
  expect(screen.getByRole("button", { name: "Preview" })).toHaveFocus();
});

it("renders a usable signature without a link or metadata", () => {
  render(<ApiSymbolDetails symbol={{ id: "1", module: "m", revision: "r", owner: "C", signature: "f(int)", kind: "method" }} />);
  // The declaration is drawn token by token, so its text is read from the heading as a whole.
  const code = document.querySelector("header code")!;
  expect(code).toBeVisible();
  expect(code).toHaveTextContent("f(int)");
  expect(screen.queryByRole("link")).toBeNull();
});
