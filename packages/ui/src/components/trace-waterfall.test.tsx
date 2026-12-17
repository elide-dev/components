import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { roundTrip } from "../contracts/test-helpers";
import { request } from "../stories/fixtures/engineering";
import { TraceWaterfall } from "./trace-waterfall";

/** The innermost element whose text, spaces normalized, is `text`: a value and its unit span together. */
const composed = (text: string) => (_: string, element: Element | null) => !!element
  && element.textContent?.replace(/\s+/g, " ") === text
  && ![...element.children].some(child => child.textContent?.replace(/\s+/g, " ") === text);


it("preserves the window and selection and never infers log correlation from overlap", async () => {
  const user = userEvent.setup();
  const onSelect = vi.fn();
  const props = roundTrip("TraceWaterfall", { ...request, onSelect }, { onSelect });
  render(<TraceWaterfall {...props} />);
  const row = screen.getByRole("button", { name: /^Read cache/ });
  await user.click(row);
  await user.click(screen.getByText("Zoom to span"));
  await user.click(screen.getByText("Logs (2)"));
  expect(screen.getByText(/Report expired/)).toBeVisible();
  expect(screen.getByText(/No log available/)).toBeVisible();
  expect(screen.queryByText(/Returned 12 rows/)).toBeNull();
  await user.click(screen.getByText("Close (2)"));
  expect(screen.getByText(composed("84 ms"))).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Collapse Read cache" }));
  expect(screen.queryByText("Cache miss")).toBeNull();
  expect(row).toHaveAttribute("aria-pressed", "true");
  expect(onSelect).toHaveBeenCalledExactlyOnceWith("c3");
});

it("distinguishes instant events from open spans even with unsorted input", () => {
  const unfinished = { ...request.spans[2]! };
  delete unfinished.durationMs;
  render(<TraceWaterfall {...request} spans={[
    request.spans[3]!, unfinished,
  ]} />);
  expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("Unfinished");
  expect(screen.getAllByRole("listitem")[1]).toHaveTextContent("Duration 0 ms");
});
