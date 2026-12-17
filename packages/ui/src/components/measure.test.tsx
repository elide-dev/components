import { render, screen } from "@testing-library/react"
import { expect, it } from "vitest"
import { BenchmarkComparison } from "./benchmark-comparison"
import { splitMeasure } from "../lib/measure-parts"
import { Measure } from "./measure"
import { Sparkline } from "./sparkline"

it("holds a unit close to its value, quieter, and keeps a space for copying", () => {
  const { container } = render(<Measure text="14 ms" />)
  const unit = container.querySelector("span span")!
  expect(unit.textContent).toBe(" ms")
  expect(container.textContent).toBe("14 ms")
  expect(container.textContent!.replace(/\s/g, " ")).toBe("14 ms")
})

it("splits formatted strings it understands and leaves the rest whole", () => {
  expect(splitMeasure("1.20 s").map(part => part.type)).toEqual(["integer", "literal", "unit"])
  expect(splitMeasure("5s").map(part => part.type)).toEqual(["integer", "unit"])
  expect(splitMeasure("shard 2")).toEqual([{ type: "literal", value: "shard 2" }])
})

it("follows the locale's order from formatter parts", () => {
  const parts = new Intl.NumberFormat("en", { style: "unit", unit: "millisecond" }).formatToParts(1234)
  const { container } = render(<Measure parts={parts} />)
  expect(container.textContent).toBe("1,234 ms")
})

it("says there is nothing to show instead of drawing an empty chart", () => {
  render(<BenchmarkComparison rows={[]} unit="ms" better="lower" />)
  expect(screen.getByRole("status")).toHaveTextContent("No data")
  render(<Sparkline values={[null, null]} label="Startup" />)
  expect(screen.getByRole("img", { name: "Startup" })).toHaveTextContent("—")
})
