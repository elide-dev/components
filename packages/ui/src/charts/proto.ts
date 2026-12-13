/** Optional wire boundary. Do not re-export from the component entry point. */
import { create, ScalarType, type DescMessage, type MessageShape } from "@bufbuild/protobuf";
import { ChartPropsSchema, ChartValueSchema } from "./gen/elide/components/v1/chart_pb";
import type { ChartProps } from "../lib/chart";
export * from "./gen/elide/components/v1/chart_pb";

import { LineChartPropsSchema, AreaChartPropsSchema, SparklinePropsSchema, TrendDetailPropsSchema } from "./gen/elide/components/v1/trend_pb";
import type { LineChartProps } from "../components/line-chart";
import type { AreaChartProps } from "../components/area-chart";
import type { SparklineProps } from "../components/sparkline";
import type { TrendDetailProps } from "../components/trend-detail";
export * from "./gen/elide/components/v1/trend_pb";

import { BarChartPropsSchema, BenchmarkComparisonPropsSchema, ReleaseComparisonPropsSchema } from "./gen/elide/components/v1/bar_pb";
import type { BarChartProps } from "../components/bar-chart";
import type { BenchmarkComparisonProps } from "../components/benchmark-comparison";
import type { ReleaseComparisonProps } from "../components/release-comparison";
export * from "./gen/elide/components/v1/bar_pb";

import { PieChartPropsSchema } from "./gen/elide/components/v1/pie_pb";
import type { PieChartProps } from "../components/pie-chart";
export * from "./gen/elide/components/v1/pie_pb";

export const chartSchemas = {
  Chart: ChartPropsSchema,
  LineChart: LineChartPropsSchema,
  AreaChart: AreaChartPropsSchema,
  Sparkline: SparklinePropsSchema,
  TrendDetail: TrendDetailPropsSchema,
  BarChart: BarChartPropsSchema,
  BenchmarkComparison: BenchmarkComparisonPropsSchema,
  ReleaseComparison: ReleaseComparisonPropsSchema,
  PieChart: PieChartPropsSchema,
} as const;

interface Props {
  Chart: ChartProps;
  LineChart: LineChartProps;
  AreaChart: AreaChartProps;
  Sparkline: SparklineProps;
  TrendDetail: TrendDetailProps;
  BarChart: BarChartProps;
  BenchmarkComparison: BenchmarkComparisonProps;
  ReleaseComparison: ReleaseComparisonProps;
  PieChart: PieChartProps;
}

type Name = keyof typeof chartSchemas;
type Wire<K extends Name> = MessageShape<(typeof chartSchemas)[K]>;
type Bindings = Record<string, (...args: never[]) => unknown>;

function fail(path: string, reason: string): never {
  throw new TypeError(path + ": " + reason);
}

function validateColumns(input: Record<string, unknown>, path: string) {
  const data = input as unknown as ChartProps["data"];
  for (const key of ["categories", "series"] as const) {
    const ids = new Set<string>();
    data[key].forEach(({ id }, i) => {
      if (!id || ids.has(id)) fail(path + "." + key + "[" + i + "].id", "missing or duplicate ID");
      ids.add(id);
    });
  }
  data.series.forEach(({ values }, i) => {
    if (values.length !== data.categories.length) fail(path + ".series[" + i + "].values", "expected one slot per category");
  });
}

// The descriptor drives both directions. Only chart-specific adaptations (gaps,
// enum spellings, flattened shared props and named host bindings) live here.
function convert(schema: DescMessage, input: unknown, path: string, encode: boolean, bindings: Bindings): unknown {
  if (schema === ChartValueSchema) {
    const value = encode ? input : (input as { value?: number })?.value ?? null;
    if (value !== null && !Number.isFinite(value)) fail(path, "expected a finite number or null");
    return encode ? value === null ? {} : { value } : value;
  }
  if (!input || typeof input !== "object") fail(path, "expected a message");
  const source = input as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  const fields = new Set<string>();
  for (const field of schema.fields) {
    const key = field.localName;
    const at = path + "." + key;
    if (key === "chart" && field.fieldKind === "message") {
      const nested: Record<string, unknown> = {};
      for (const { localName } of field.message.fields) {
        fields.add(localName);
        nested[localName] = source[localName];
      }
      const shared = convert(field.message, encode ? nested : source.chart, at, encode, bindings);
      if (encode) result.chart = shared;
      else Object.assign(result, shared);
      continue;
    }
    fields.add(key);
    const value = source[key];
    if (field.fieldKind === "message") {
      result[key] = convert(field.message, value, at, encode, bindings);
    } else if (field.fieldKind === "list" && field.listKind === "message") {
      if (!Array.isArray(value)) fail(at, "expected an array");
      result[key] = value.map((row, i) => convert(field.message, row, at + "[" + i + "]", encode, bindings));
    } else if (value === undefined && field.proto.proto3Optional) {
      continue;
    } else if (key === "actions" || /^on[A-Z]/.test(key)) {
      const name = encode ? Object.keys(bindings).find(k => bindings[k] === value) : value;
      if (typeof name !== "string" || !Object.hasOwn(bindings, name) || typeof bindings[name] !== "function") {
        fail(at, "unresolved host binding");
      }
      result[key] = encode ? name : bindings[name];
    } else if (field.fieldKind === "enum") {
      const member = field.enum.values.find(v => encode ? v.localName.toLowerCase() === value : v.number === value);
      if (!member?.number) fail(at, "unknown enum value");
      result[key] = encode ? member.number : member.localName.toLowerCase();
    } else if (field.fieldKind === "scalar") {
      const valid = field.scalar === ScalarType.STRING ? typeof value === "string"
        : field.scalar === ScalarType.BOOL ? typeof value === "boolean" : Number.isFinite(value);
      if (!valid) fail(at, "invalid scalar");
      result[key] = value;
    } else fail(at, "unsupported chart field");
  }
  if (encode) {
    for (const key of Object.keys(source)) if (!fields.has(key)) fail(path + "." + key, "unsupported prop");
  }
  if (schema.name === "ChartData") validateColumns(result, path);
  return result;
}

/** Callbacks require an explicit two-way name binding. Never serialize code. */
export function contractProps<K extends Name>(name: K, props: Props[K], bindings: Bindings = {}): Wire<K> {
  const schema = chartSchemas[name];
  const init = convert(schema, props, name, true, bindings);
  return create(schema as DescMessage, init as Record<string, unknown>) as Wire<K>;
}

export function expandProps<K extends Name>(name: K, message: Wire<K>, bindings: Bindings = {}): Props[K] {
  const schema = chartSchemas[name];
  if (message.$typeName !== schema.typeName) fail(name, "wrong message type");
  return convert(schema, message, name, false, bindings) as Props[K];
}
