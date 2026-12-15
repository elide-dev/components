import type { Meta, StoryObj } from "@storybook/react-vite";
import { fromJson } from "@bufbuild/protobuf";
import { chartSchemas, expandProps } from "../charts/proto";
import { chartColor, chartSymbols, type ChartTone } from "../lib/chart";
import { ChartFrame } from "../lib/chart-frame";
import { coverageScale } from "../lib/coverage-color";

// Re-render the same ProtoJSON payload under each palette. Color never enters the message.
const props = expandProps("Chart", fromJson(chartSchemas.Chart, {
  label: "Build duration", labels: { empty: "No builds", table: "Stage timings", reference: "Target" },
  data: {
    unit: "s",
    categories: ["Parse", "Resolve", "Compile", "Link"].map(label => ({ id: label.toLowerCase(), label })),
    series: [
      { id: "before", label: "Baseline", tone: "CHART_TONE_SECONDARY", values: [4, 8, 26, 14].map(value => ({ value })) },
      { id: "after", label: "Candidate", tone: "CHART_TONE_PRIMARY", values: [3, 11, 19, 12].map(value => ({ value })) },
    ],
  },
}));

function Palette({ accessible, grayscale }: { accessible?: boolean; grayscale?: boolean }) {
  const roles: [ChartTone, string][] = [
    ["primary", "Candidate"], ["secondary", "Baseline"], ["tertiary", "Preview"], ["quaternary", "Nightly"],
  ];
  return (
    <div className="mx-auto max-w-2xl space-y-6" style={{ filter: grayscale ? "grayscale(1)" : undefined }}
      data-chart-palette={accessible ? "accessible" : undefined}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {roles.map(([tone, label]) => <div key={tone} className="space-y-1.5 text-sm font-medium">
          <div className="h-3 rounded-sm" style={{ backgroundColor: chartColor(tone, 0) }} />
          {label}
        </div>)}
      </div>
      <ChartFrame {...props} domain={[0, 30]} position="band">
        {({ x, y }) => props.data.categories.map((c, i) => {
          const base = props.data.series[0]!.values[i]!;
          const next = props.data.series[1]!.values[i]!;
          return <div key={c.id} className="absolute inset-y-0 w-12 -translate-x-1/2" style={{ left: x(i) + "%" }}>
            <span className="absolute left-1/2 border-s-2 border-muted-foreground"
              style={{ top: y(Math.max(base, next)) + "%", height: Math.abs(y(base) - y(next)) + "%" }} />
            {[base, next].map((n, j) => <span key={props.data.series[j]!.id} className={"absolute left-1/2 size-3 -translate-x-1/2 -translate-y-1/2 border border-card " + chartSymbols[j]}
              style={{ top: y(n) + "%", backgroundColor: chartColor(props.data.series[j]!.tone, j) }} />)}
          </div>;
        })}
      </ChartFrame>
      <div className="grid grid-cols-1 gap-5 text-sm sm:grid-cols-2">
        <div>
          <h2 className="mb-2 font-semibold">Change in duration</h2>
          <div className="grid grid-cols-3 gap-1 text-xs">
            {(["positive", "neutral", "negative"] as const).map((tone, i) => <div key={tone}>
              <div className="mb-2 h-2 rounded-xs" style={{ backgroundColor: chartColor(tone, i) }} />
              {["− Faster", "Equal", "+ Slower"][i]}
            </div>)}
          </div>
        </div>
        <div>
          <h2 className="mb-2 font-semibold">Line coverage</h2>
          <div className="h-2 rounded-xs" style={{ background: coverageScale }} />
          <div className="mt-2 flex justify-between text-xs"><span>0%</span><span>50%</span><span>100%</span></div>
        </div>
      </div>
    </div>
  );
}

export default { title: "Data visualization/Chart palette", component: Palette } satisfies Meta<typeof Palette>;
type Story = StoryObj<typeof Palette>;
export const Default: Story = {};
export const ColorVision: Story = { args: { accessible: true } };
export const Grayscale: Story = { args: { grayscale: true } };
