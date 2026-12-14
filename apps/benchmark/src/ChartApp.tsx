import React from "react";
import { LineChart } from "@elide-dev/components/components/line-chart";

const categories = Array.from({ length: 120 }, (_, i) => ({ id: String(i), label: "Run " + (i + 1) }));
const data = {
  categories,
  series: ["Compile", "Link", "Package"].map((label, j) => ({
    id: label, label, values: categories.map((_, i) => 100 + (i * (7 + j * 2)) % 53 + j * 35),
  })),
  unit: "ms",
};

export function ChartApp() {
  return (
    <main>
      <LineChart label="Build duration" data={data}
        labels={{ empty: "No observations", reference: "Reference", table: "Show data" }} />
    </main>
  );
}
