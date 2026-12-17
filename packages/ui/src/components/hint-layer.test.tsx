import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { HintLayer } from "./hint-layer";

function page() {
  return render(<>
    <HintLayer />
    <div data-eld-graphic=""><button type="button" title="src/a.ts · passed">a</button></div>
    <button type="button">plain</button>
  </>);
}

it("opens a title as a card on hover and on focus, without the browser's own tooltip", () => {
  page();
  const cell = screen.getByRole("button", { name: "a" });
  fireEvent.pointerOver(cell, { pointerType: "mouse" });
  const card = screen.getByRole("tooltip");
  expect(card).toBeVisible();
  expect(card).toHaveTextContent("src/a.ts · passed");
  expect(cell).not.toHaveAttribute("title");
  expect(cell).toHaveAttribute("aria-describedby", card.id);
  fireEvent.pointerOver(screen.getByRole("button", { name: "plain" }), { pointerType: "mouse" });
  expect(card).not.toBeVisible();
  expect(cell).not.toHaveAttribute("aria-describedby");
  act(() => cell.focus());
  expect(card).toBeVisible();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(card).not.toBeVisible();
});

it("opens on a tap, and a second tap elsewhere closes it", () => {
  page();
  const cell = screen.getByRole("button", { name: "a" });
  fireEvent.pointerDown(cell, { pointerType: "touch" });
  fireEvent.pointerLeave(document.documentElement, { pointerType: "touch" });
  expect(screen.getByRole("tooltip")).toBeVisible();
  fireEvent.pointerDown(document.body, { pointerType: "touch" });
  expect(screen.getByRole("tooltip", { hidden: true })).not.toBeVisible();
});

it("shows the hint of a truncated part when the control around it takes focus", () => {
  render(<><HintLayer /><a href="#x"><span title="The whole message">The whole…</span></a></>);
  act(() => screen.getByRole("link").focus());
  expect(screen.getByRole("tooltip")).toHaveTextContent("The whole message");
});
