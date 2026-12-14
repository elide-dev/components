import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { roundTrip } from "../contracts/test-helpers";
import { session, interrupted } from "../stories/fixtures/operations";
import { SessionReplay } from "./session-replay";
import { renderToStaticMarkup } from "react-dom/server";

it("reconstructs all 24 Maven journal boundaries, including the four records at 95 ms", () => {
  render(<SessionReplay {...roundTrip("SessionReplay", session)} />);
  const previous = screen.getByText("Previous event");
  const next = screen.getByText("Next event");
  const transcript = screen.getByRole("list");
  const states = [];
  for (let count = session.records.length; count >= 0; count--) {
    expect(transcript.children).toHaveLength(count);
    states.push(transcript.textContent);
    if (count >= 16 && count <= 19) expect(screen.getByRole("slider")).toHaveValue("95");
    if (count) fireEvent.click(previous);
  }
  expect(previous).toBeDisabled();
  expect(screen.getByText("No events")).toBeVisible();
  for (const state of states.reverse().slice(1)) {
    fireEvent.click(next);
    expect(transcript.textContent).toBe(state);
  }
  expect(next).toBeDisabled();
});

it("seeks through ties and rolls back results with no future state leaking into the journal", () => {
  render(<SessionReplay {...session} />);
  const slider = screen.getByRole("slider");
  const list = within(screen.getByRole("list"));
  fireEvent.change(slider, { target: { value: "70" } });
  expect(list.getByText("1,500,000 / 3,000,000 bytes · 50%")).toBeVisible();
  expect(list.getByText("60%")).toBeVisible();
  expect(list.getAllByText("No result recorded")).toHaveLength(3);
  fireEvent.change(slider, { target: { value: "90" } });
  expect(list.getAllByText("No result recorded")).toHaveLength(1);
  expect(list.queryByText(/Package ·/)).toBeNull();
  fireEvent.change(slider, { target: { value: "95" } });
  expect(list.getAllByRole("listitem")).toHaveLength(19);
  expect(list.getByText("3 packages resolved")).toBeVisible();
  fireEvent.change(slider, { target: { value: "70" } });
  expect(list.queryByText("Gson received")).toBeNull();
  expect(list.queryByText(/Package ·/)).toBeNull();
});

it("pairs concurrent calls by ID, selects the failure source and rewinds to an independent result", async () => {
  const user = userEvent.setup();
  render(<SessionReplay {...interrupted} />);
  const list = within(screen.getByRole("list"));
  expect(list.getByRole("button", { name: /Resolve guava/ })).toHaveTextContent("→ 04");
  expect(list.getByRole("button", { name: /Resolve gson/ })).toHaveTextContent("→ 03");
  expect(list.getByText("Partial call retry")).toBeVisible();
  await user.click(screen.getByText("First failure"));
  expect(screen.getByText("elide.pkl@7a2e6c · L12")).toBeVisible();
  expect(list.getByRole("button", { name: /Checksum mismatch/ })).toHaveAttribute("aria-pressed", "true");
  expect(list.queryByText("Partial call retry")).toBeNull();
  await user.click(screen.getByText("Previous event"));
  expect(screen.queryByText(/elide.pkl/)).toBeNull();
  expect(list.getByRole("button", { name: /Gson resolved/ })).toHaveAttribute("aria-pressed", "true");
  await user.click(list.getByText("Resolve guava"));
  expect(screen.getByText(/elide.pkl/)).toBeVisible();
  expect(list.queryByText("Gson resolved")).toBeNull();
});

it("offers a static final transcript and treats recording data as inert under reduced motion", () => {
  const execute = vi.fn();
  const recording = { ...session, records: [{ id: "orphan", kind: "result" as const, callId: "late", atMs: 0,
    text: "<script>run()</script>", execute }] };
  const html = renderToStaticMarkup(<SessionReplay {...recording} />);
  expect(html).toContain("&lt;script&gt;");
  expect(html).toContain("Call unavailable");
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  try {
    const { rerender } = render(<SessionReplay {...recording} />);
    expect(screen.getByText("Play")).toBeDisabled();
    expect(screen.getByText("First failure")).toBeDisabled();
    fireEvent.click(screen.getByText("Previous event"));
    fireEvent.click(screen.getByText("Next event"));
    expect(execute).not.toHaveBeenCalled();
    rerender(<SessionReplay {...interrupted} />);
    expect(screen.getByText("6 / 6")).toBeVisible();
    expect(screen.getByText("Play")).toBeVisible();
    rerender(<SessionReplay {...session} records={[]} />);
    expect(screen.getByText("No events")).toBeVisible();
  } finally {
    vi.unstubAllGlobals();
  }
});

it("advances from the final frame on demand, changes speed and freezes on pause", () => {
  vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
  try {
    render(<SessionReplay {...interrupted} />);
    fireEvent.click(screen.getByText("Play"));
    act(() => vi.advanceTimersByTime(160));
    expect(screen.getByRole("slider")).toHaveValue("160");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "2" } });
    act(() => vi.advanceTimersByTime(160));
    fireEvent.click(screen.getByText("Pause"));
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole("slider")).toHaveValue("480");
    expect(screen.getByText("2 / 6")).toBeVisible();
  } finally {
    vi.useRealTimers();
  }
});
