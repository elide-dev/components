import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { BenchmarkRegression, type BenchmarkRegressionProps, type BenchmarkRun } from "./benchmark-regression";

// A reading is a number with its unit in a quieter span, so match the whole element's text.
const reading = (text: string) => screen.getByText((_, element) => !!element?.matches("strong, bdi") && element.textContent === text);

const baseline: BenchmarkRun = {
  revision: "abc", count: 30, platform: "linux x64", toolchain: "JDK 25",
  value: 20, interval: [19, 21], samplesHref: "/raw/abc",
};
const candidate: BenchmarkRun = {
  ...baseline, revision: "def", value: 24, interval: [23, 25], samplesHref: "/raw/def",
};
const props: BenchmarkRegressionProps = {
  label: "Startup", unit: "ms", better: "lower", baseline, candidate, command: "bench def", rangeHref: "/abc...def",
  labels: {
    lower: "Lower", higher: "Higher", samples: "samples", interval: "Observed range", reproduce: "Reproduce",
    platform: "Machine mismatch", toolchain: "Toolchain mismatch", missing: "Missing",
    uncertain: "Insufficient evidence", overlap: "Overlap",
  },
};

it("labels the supplied range and only colors separated observations according to better direction", () => {
  const { rerender } = render(<BenchmarkRegression {...props} />);
  expect(screen.getByRole("status")).toHaveTextContent("Regressed by 20%");
  expect(reading("23–25 ms")).toBeVisible();
  expect(reading("24 ms")).toBeVisible();
  rerender(<BenchmarkRegression {...props} better="higher" unit="req/s" />);
  expect(screen.getByRole("status")).toHaveTextContent("Improved by 20%");
});

it.each<[Partial<BenchmarkRun>, string]>([
  [{ value: null }, "Missing"],
  [{ count: 0 }, "Missing"],
  [{ count: 1 }, "Insufficient evidence"],
  [{ interval: [25, 22] }, "Insufficient evidence"],
  [{ interval: undefined }, "Insufficient evidence"],
  [{ interval: [21, 27] }, "Overlap"],
  [{ platform: "linux ARM" }, "Machine mismatch"],
  [{ toolchain: "JDK 24" }, "Toolchain mismatch"],
])("withholds a regression claim for %o", (change, reason) => {
  render(<BenchmarkRegression {...props} candidate={{ ...candidate, ...change }} />);
  expect(screen.getByRole("status")).toHaveTextContent(reason);
  expect(screen.queryByText(/regressed|improved/i)).toBeNull();
});

it("distinguishes a measured zero from unavailable data and handles two empty runs", () => {
  const { rerender } = render(<BenchmarkRegression {...props} baseline={{ ...baseline, value: 0, interval: [0, 0] }} />);
  expect(screen.getByRole("status")).toHaveTextContent("Relative change unavailable");
  expect(reading("0 ms")).toBeVisible();
  const missing = { ...baseline, value: null };
  rerender(<BenchmarkRegression {...props} baseline={missing} candidate={missing} />);
  expect(screen.getByRole("status")).toHaveTextContent("Missing");
  expect(screen.getAllByText("—")).toHaveLength(2);
});

it("keeps baseline evidence and replaces the candidate, command and revision range", () => {
  const { rerender } = render(<BenchmarkRegression {...props} />);
  const next = { ...candidate, revision: "ghi", samplesHref: "/raw/ghi" };
  rerender(<BenchmarkRegression {...props} candidate={next} rangeHref="/abc...ghi" command="bench ghi" />);
  expect(screen.getByRole("link", { name: /Baseline/ })).toHaveAttribute("href", "/raw/abc");
  expect(screen.getByRole("link", { name: /Candidate/ })).toHaveAttribute("href", "/raw/ghi");
  expect(screen.getByRole("link", { name: "abc…ghi" })).toHaveAttribute("href", "/abc...ghi");
  expect(screen.getByText((_, el) => el?.tagName === "CODE" && el.textContent === "bench ghi")).toBeVisible();
  expect(screen.queryByText(/def/)).toBeNull();
});
