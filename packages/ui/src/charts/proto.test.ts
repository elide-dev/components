import { fromBinary, fromJson, toBinary, toJson } from "@bufbuild/protobuf";
import { expect, it, vi } from "vitest";
import { chartSchemas, contractProps, expandProps } from "./proto";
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
  expect(message.data?.series[0].values.map(v => v.value)).toEqual([0, undefined]);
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
  wire.data!.series[0].values.pop();
  expect(() => expandProps("Chart", wire)).toThrow("Chart.data.series[0].values");
  wire.data!.series[0].tone = 999 as never;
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
