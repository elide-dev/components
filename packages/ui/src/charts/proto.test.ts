import fixture from "../stories/fixtures/cache-usage.json";
import { fromBinary, fromJson, toBinary, toJson } from "@bufbuild/protobuf";
import { expect, it, vi } from "vitest";
import { chartSchemas, contractProps, expandProps, fromChartJson, toChartJson, type BarChartPropsJson, type UsageReportPropsJson } from "./proto";
import type { ChartProps } from "../lib/chart";

const props: ChartProps = {
  label: "Cache", labels: { empty: "Empty", reference: "Limit", table: "History" },
  data: { unit: "GiB", categories: [{ id: "day1", label: "Thu" }, { id: "day2", label: "Fri" }],
    series: [{ id: "writes", label: "Writes", tone: "secondary", values: [0, null] }] },
  selectedId: "day2", reference: 0,
};

it("preserves explicit zero, gaps, IDs and callback identity through binary and ProtoJSON", () => {
  const bindings = { inspect: vi.fn() };
  const input = { ...props, onSelect: bindings.inspect };
  const message = contractProps("Chart", input, bindings);
  const schema = chartSchemas.Chart;
  expect(message.onSelect).toBe("inspect");
  expect(message.data?.series[0]!.values.map(v => v.value)).toEqual([0, undefined]);
  const binary = fromBinary(schema, toBinary(schema, message));
  expect(expandProps("Chart", binary, bindings)).toStrictEqual(input);
  expect(expandProps("Chart", fromJson(schema, toJson(schema, binary)), bindings)).toStrictEqual(input);
  expect(() => expandProps("Chart", message)).toThrow("Chart.onSelect");
});

it("reports field paths for unsupported props, misaligned columns, unknown enums and unbound actions", () => {
  expect(() => contractProps("Chart", { ...props, onSelect: vi.fn() })).toThrow("Chart.onSelect");
  const unknown = { ...props, children: 1 };
  expect(() => contractProps("Chart", unknown)).toThrow("Chart.children");
  const wire = contractProps("Chart", props);
  wire.data!.series[0]!.values.pop();
  expect(() => expandProps("Chart", wire)).toThrow("Chart.data.series[0].values");
  wire.data!.series[0]!.tone = 999 as never;
  expect(() => expandProps("Chart", wire)).toThrow("Chart.data.series[0].tone");
});

it("round-trips all trend surfaces including explicit false and missing slots", () => {
  const line = contractProps("LineChart", props);
  expect(expandProps("LineChart", fromBinary(chartSchemas.LineChart, toBinary(chartSchemas.LineChart, line)))).toStrictEqual(props);
  const area = { ...props, mode: "normalized" as const };
  const json = toJson(chartSchemas.AreaChart, contractProps("AreaChart", area));
  expect(expandProps("AreaChart", fromJson(chartSchemas.AreaChart, json))).toStrictEqual(area);
  const spark = { label: "Cold starts", values: [0, null], variant: "bar" as const };
  expect(expandProps("Sparkline", contractProps("Sparkline", spark))).toStrictEqual(spark);
  const trend = {
    label: "Startup", unit: "ms", description: "Run 1 missing", defaultExpanded: false,
    labels: { empty: "Empty", reference: "Budget", run: "Run", time: "Time", missing: "No sample", open: "Open", history: "History", stale: "Old" },
    samples: [{ id: "1", label: "First", value: null, stale: false, at: 0 }],
    actions: () => null,
  };
  const input = trend;
  const bindings = { pin: trend.actions };
  const saved = contractProps("TrendDetail", input, bindings);
  expect(expandProps("TrendDetail", fromBinary(chartSchemas.TrendDetail, toBinary(chartSchemas.TrendDetail, saved)), bindings)).toStrictEqual(input);
});

it("keeps balance, direction and exact case identities across bar surfaces", () => {
  const bar = { ...props, mode: "diverging" as const, orientation: "horizontal" as const };
  const json = toJson(chartSchemas.BarChart, contractProps("BarChart", bar));
  expect(expandProps("BarChart", fromJson(chartSchemas.BarChart, json))).toStrictEqual(bar);
  const pair = { unit: "ms", better: "lower" as const, narrowValues: "always" as const,
    plot: "bars" as const, change: "factor" as const, scale: "row" as const, rows: [{ label: "Cold", baseline: 0, candidate: null }] };
  expect(expandProps("BenchmarkComparison", contractProps("BenchmarkComparison", pair))).toStrictEqual(pair);
  const bindings = { change: vi.fn(), open: vi.fn() };
  const input = {
    baselineId: "a", candidateId: "b", onChange: bindings.change, onOpen: bindings.open,
    releases: [{ id: "a", label: "Old", excluded: null, results: [] },
      { id: "b", label: "New", excluded: 0, results: [{ id: "x", label: "x", outcome: "errored" as const, caseId: "x/strict" }] }],
    labels: { new: "New", fixed: "Fixed", persistent: "Still", unreported: "Absent", other: "Other", rate: "Rate",
      policy: "All", points: "pp", excluded: "Excluded", compliance: "Expected", empty: "Empty", unavailable: "Missing" },
  };
  const schema = chartSchemas.ReleaseComparison;
  const bytes = toBinary(schema, contractProps("ReleaseComparison", input, bindings));
  expect(expandProps("ReleaseComparison", fromBinary(schema, bytes), bindings)).toStrictEqual(input);
});

it("retains incomplete totals and the selected donut slice across both formats", () => {
  const input = {
    label: "Reads", unit: "GETs", variant: "donut" as const, selectedId: "hit",
    labels: { empty: "No reads", incomplete: "Partial", total: "All" },
    slices: [{ id: "hit", label: "Hit", tone: "primary" as const, value: 0 },
      { id: "miss", label: "Miss", value: null }],
  };
  const schema = chartSchemas.PieChart;
  const bytes = toBinary(schema, contractProps("PieChart", input));
  const wire = fromJson(schema, toJson(schema, fromBinary(schema, bytes)));
  expect(expandProps("PieChart", wire)).toStrictEqual(input);
});

it("uses the same generated records for typed JSON, JSON text and binary", () => {
  const input: UsageReportPropsJson = fixture;
  const decoded = fromChartJson("UsageReport", input);
  expect(decoded.labels.chart).toStrictEqual(fixture.labels.chart);
  expect(toChartJson("UsageReport", decoded)).toStrictEqual(input);
  expect(fromChartJson("UsageReport", JSON.stringify(input))).toStrictEqual(decoded);
  const message = contractProps("UsageReport", decoded);
  const schema = chartSchemas.UsageReport;
  expect(expandProps("UsageReport", fromBinary(schema, toBinary(schema, message)))).toStrictEqual(decoded);
  const bars: BarChartPropsJson = toChartJson("BarChart", { ...props, mode: "stacked" });
  expect(bars.mode).toBe("BAR_MODE_STACKED");
  expect(bars.chart?.data?.series?.[0]!.values).toEqual([{ value: 0 }, {}]);
  expect(fromChartJson("BarChart", bars)).toStrictEqual({ ...props, mode: "stacked" });
});

it("rejects unknown JSON fields, enum typos and ambiguous selections", () => {
  expect(() => fromChartJson("BarChart", '{"bars":42}')).toThrow(/bars/);
  expect(() => fromChartJson("BarChart", '{"mode":"stackd"}')).toThrow(/stackd/);
  const slice = { id: "same", label: "Group", value: { value: 0 } };
  expect(() => fromChartJson("PieChart", { slices: [slice, slice] })).toThrow("PieChart.slices[1].id");
});

it("rejects invalid UTC keys and overlapping billing windows before rendering", () => {
  const day = fixture.periods[0]!;
  expect(() => fromChartJson("UsageReport", { ...fixture, periods: [day, day] })).toThrow("periods[1]");
  expect(() => fromChartJson("UsageReport", { ...fixture, periods: [{ ...day, first: "2026-02-30" }] })).toThrow("periods[0]");
});
