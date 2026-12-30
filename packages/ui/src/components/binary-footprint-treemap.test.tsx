import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { roundTrip } from "../contracts/test-helpers";
import { imageSize } from "../stories/fixtures/engineering";
import { BinaryFootprintTreemap } from "./binary-footprint-treemap";

it("reconciles byte areas, ranks the exact rows and traverses package, class and method", async () => {
  const user = userEvent.setup();
  const onSelect = vi.fn();
  render(<BinaryFootprintTreemap {...roundTrip("BinaryFootprintTreemap", { ...imageSize, onSelect }, { onSelect })} />);
  const tile = screen.getByRole("button", { name: "org.example/ 9,216 B" });
  expect(parseFloat(tile.style.width) * parseFloat(tile.style.height) / 10000).toBeCloseTo(9216 / 13313);
  const list = within(screen.getByRole("list"));
  expect(list.getAllByRole("button")[0]).toHaveTextContent("org.example/");
  expect(list.getByText("Unattributed")).toBeVisible();
  expect(list.getByText(/Removed/)).toBeVisible();
  await user.click(tile);
  expect(list.getByText(/Added/)).toBeVisible();
  await user.click(list.getByText("Parser/"));
  expect(list.getByText(/\+2,048 B/)).toBeVisible();
  expect(list.getByText(/-1,024 B/)).toBeVisible();
  await user.click(list.getByText("parse()"));
  expect(onSelect).toHaveBeenCalledExactlyOnceWith("org.example/Parser/parse()");
  await user.click(screen.getByRole("button", { name: "Build 813" }));
  expect(screen.getByText("13,313 B")).toBeVisible();
});

it("does not use disk bytes or zero to fill absent measurements", async () => {
  const user = userEvent.setup();
  render(<BinaryFootprintTreemap {...imageSize} />);
  await user.click(screen.getByText("Compressed"));
  expect(screen.getByText("4,378 B")).toBeVisible();
  await user.click(screen.getByText("Transferred"));
  expect(screen.queryByText("13,313 B")).toBeNull();
  expect(screen.getByRole("button", { name: /java.base.*Unavailable/ })).toBeVisible();
  expect(screen.getByRole("button", { name: /Unattributed.*0 B/ })).toBeVisible();
});

it("follows available metrics across report changes and counts zero as measured", () => {
  const { rerender } = render(<BinaryFootprintTreemap {...imageSize}
    entries={[{ path: "core", current: { disk: 0 }, previous: { transferred: 21 } }]} />);
  expect(screen.getByRole("button", { name: "On disk" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "Transferred" })).toBeVisible();
  expect(screen.queryByText("Compressed")).toBeNull();
  rerender(<BinaryFootprintTreemap {...imageSize} entries={[{ path: "core", current: { compressed: 42 } }]} />);
  expect(screen.queryByRole("button", { pressed: true })).toBeNull();
  expect(screen.getByRole("button", { name: "core 42 B" })).toBeVisible();
});
