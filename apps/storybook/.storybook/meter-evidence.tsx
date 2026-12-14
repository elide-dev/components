import * as React from "react";
import type { Frame } from "../../../packages/code-core/src/surfaces";

export function MeterEvidence({ mode, frame }: { mode: "Reference" | "Diff"; frame: Frame }) {
  const [radius, setRadius] = React.useState(4);
  const row = frame.rows.find(item => item.id === "resolve.ts");
  if (!row || row.value !== "63/75 (84%)" || (frame.selected && frame.selected !== row.id)) {
    return <p>No meter recording for this selection. Select resolve.ts to inspect the recorded comparison.</p>;
  }
  return <section style={{ display: "grid", gap: 12 }}>
    <strong>Recorded meter · {row.id} · {row.value} · 70 × 8 logical pixels</strong>
    {mode === "Reference" ? <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
      <div style={{ overflowX: "auto" }}>
        <img width={352} height={384} src="./meter/meters.png"
          alt="Square meters on the left and rounded meters on the right, over light and dark backgrounds" />
      </div>
      <div style={{ maxWidth: 380, lineHeight: 1.55 }}>
        <strong>Shared reference · tiny-skia 0.12.0</strong>
        <p>Square ends on the left, radius 4 on the right. Each background shows 1×, 1.25×, 2× and 2× with a quarter-pixel logical offset.</p>
        <p>Raster buffers matched on Linux x86-64, emulated ARM64 and Chromium Wasm.</p>
        <p>Both shared pixels and local command replay matched the reference in all 16 final crops in Tern and Chromium.</p>
      </div>
    </div> : <>
      <div>
        <label>Independent drawing · light · 2×{" "}
          <select value={radius} onChange={e => setRadius(Number(e.target.value))}>
            <option value={4}>Rounded ends</option>
            <option value={0}>Square ends</option>
          </select>
        </label>
      </div>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
        {Object.entries({ web: "Chromium 160 · CSS", tern: "Tern 0.9.26 · meter", diff: "Changed pixels" }).map(([id, title]) =>
          <figure key={id} style={{ margin: 0, overflowX: "auto" }}>
            <figcaption style={{ marginBottom: 6 }}>{title}</figcaption>
            <img src={`./meter/${id}-r${radius}.png`} width={280} height={32} alt={title}
              style={{ imageRendering: "pixelated", backgroundColor: "#e5e7eb" }} />
          </figure>)}
      </div>
      <span role="status">{radius ? 76 : 0} of 2,240 pixels differ. Pink marks any channel mismatch. Crops enlarged 2×.</span>
    </>}
  </section>;
}
