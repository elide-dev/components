import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { roundTrip } from "../contracts/test-helpers";
import { serving } from "../stories/fixtures/engineering";
import { BenchmarkRace } from "./benchmark-race";

it("completes twice as many batches at double the rate without autoplay", () => {
  const props = roundTrip("BenchmarkRace", { ...serving, row: { label: "Requests", baseline: 100000, candidate: 200000 }, poster: 3 });
  render(<BenchmarkRace {...props} />);
  expect(screen.getByText("3")).toBeVisible();
  expect(screen.getByText("6")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Playback speed: 1×" }));
  expect(screen.getByRole("slider")).toHaveValue("3");
  expect(screen.getByRole("button", { name: "Play" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Restart" }));
  expect(screen.getByRole("slider")).toHaveValue("0");
  fireEvent.click(screen.getByRole("button", { name: "Pause" }));
  expect(screen.getByRole("button", { name: "Play" })).toBeVisible();
});

it("counts one run per crossing and retains the failed sample's evidence", () => {
  render(<BenchmarkRace {...serving} batchSize={undefined} unit="ms" poster={4} slowdown={2}
    row={{ label: "Build", baseline: 500, candidate: null }} error="Timed out" />);
  expect(screen.getByText("4")).toBeVisible();
  expect(screen.getByRole("listitem")).toHaveTextContent(/500ms→/);
  expect(screen.getByText("Timed out")).toBeVisible();
  expect(screen.getByText(serving.notes)).toBeVisible();
  fireEvent.change(screen.getByRole("slider"), { target: { value: "4.99" } });
  expect(screen.getByText("4")).toBeVisible();
});
