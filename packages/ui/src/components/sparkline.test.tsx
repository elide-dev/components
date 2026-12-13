import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Sparkline } from "./sparkline";

it("breaks the line without compressing missing intervals", () => {
  const { container } = render(<Sparkline values={[0, 1, null, 2, 3]} label="Latency rose from 0 to 3 ms" />);
  expect(screen.getByRole("img")).toHaveAccessibleName("Latency rose from 0 to 3 ms");
  expect(container.querySelector("path")).toHaveAttribute("d", "M3,29L31.5,20.333M88.5,11.667L117,3");
  expect(container.querySelector("circle")).toHaveAttribute("cx", "117");
});

it("centers a single zero and shows isolated samples without promoting the last known value", () => {
  const { container, rerender } = render(<Sparkline values={[0]} label="0 ms" />);
  expect(container.querySelector("circle")).toHaveAttribute("cx", "60");
  expect(container.querySelector("circle")).toHaveAttribute("cy", "16");
  rerender(<Sparkline values={[0, null, 1, 1, null]} label="Incomplete" />);
  expect(container.querySelectorAll("circle")).toHaveLength(1);
  expect(container.querySelector("circle")).toHaveAttribute("cx", "3");
});

it("keeps reference and data on the same scale, even with no valid observations", () => {
  const { container, rerender } = render(<Sparkline values={[-5, 0]} reference={5} label="Below target" />);
  expect(container.querySelector("line")).toHaveAttribute("y1", "3");
  expect(container.querySelector("circle")).toHaveAttribute("cy", "16");
  for (const values of [[], [null, NaN, Infinity]]) {
    rerender(<Sparkline values={values} label="Unavailable" />);
    expect(container.querySelector("path, circle, line")).toBeNull();
  }
});
