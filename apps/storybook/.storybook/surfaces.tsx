import * as React from "react";
import { MeterEvidence } from "./meter-evidence";
import { addons, types, useArgs, useChannel, useGlobals, useParameter, useStorybookApi, useStorybookState } from "storybook/manager-api";
import { builds, captureKey, terminalFrame, type Frame, type Columns } from "../../../packages/code-core/src/surfaces";
import { useResolvedTheme } from "../../../packages/ui/src/stories/fixtures/theme";

const panel = "elide/surfaces/panel";
const request = "elide/surfaces/request";
const response = "elide/surfaces/frame";
type Manifest = Record<string, { file: string; rows: number[][] }>;

function Toolbar() {
  const api = useStorybookApi();
  if (!useParameter("surfaces", false)) return null;
  return <button type="button" onClick={() => { api.setSelectedPanel(panel); api.togglePanel(true); }}
    style={{ background: "transparent", border: 0, cursor: "pointer", color: "inherit", fontWeight: 600 }}>
    Surfaces
  </button>;
}

function Comparison() {
  const { storyId } = useStorybookState();
  const [args] = useArgs();
  const [globals] = useGlobals();
  const theme = useResolvedTheme(globals["theme"]);
  const [mode, setMode] = React.useState("Compare");
  const [cols, setCols] = React.useState<Columns>(40);
  const [width, setWidth] = React.useState(480);
  const [manifest, setManifest] = React.useState<Manifest>();
  const [failed, setFailed] = React.useState(false);
  const [data, setData] = React.useState<{ token: string; frame: Frame }>();
  const token = React.useMemo(() => crypto.randomUUID(), [storyId, args["fixture"], theme]);
  const send = useChannel({
    "elide/surfaces/ready": (id: string, fixture: string) => {
      if (storyId === id && fixture === args["fixture"]) send(request, storyId, token, args["fixture"]);
    },
    [response]: (id: string, nonce: string, json: string) => {
      if (storyId === id && token === nonce) setData({ token, frame: JSON.parse(json) });
    },
  }, [token, storyId]);
  React.useEffect(() => {
    send(request, storyId, token, args["fixture"]);
  }, [storyId, token, args["fixture"]]);
  React.useEffect(() => {
    const abort = new AbortController();
    fetch("./surfaces/manifest.json", { signal: abort.signal }).then(res => {
      if (!res.ok) throw new Error();
      return res.json();
    }).then(setManifest).catch(() => { if (!abort.signal.aborted) setFailed(true); });
    return () => abort.abort();
  }, []);
  const frame = data?.token === token ? data.frame : undefined;
  if (!frame || frame.fixture !== args["fixture"]) return <p style={{ padding: 16 }}>Waiting for the current Canvas…</p>;
  const entry = manifest?.[captureKey(frame, theme, width)];
  const terminal = terminalFrame(frame, cols);
  const lines = terminal.screen.lines.map((line, row) => ({
    ...line, row, id: frame.rows[row - 1]?.id ?? `line-${row + 1}`,
  }));
  const dark = theme === "dark";
  const options = ["Compare", "Tern", "TUI"];
  if (frame.fixture === "coverage") options.push("Reference", "Diff");
  const active = options.includes(mode) ? mode : "Compare";
  return <div style={{ padding: 14, display: "grid", gap: 12, fontSize: 13 }}>
    <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
      <strong>{frame.title}</strong>
      <span>Web · live in Canvas</span>
      <span>{theme} · fixture v{builds.revision}</span>
      <select aria-label="Comparison target" value={active} onChange={e => setMode(e.target.value)} style={{ marginLeft: "auto" }}>
        {options.map(item => <option key={item}>{item}</option>)}
      </select>
    </div>
    {active === "Reference" || active === "Diff" ? <MeterEvidence mode={active} frame={frame} /> :
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(340px,100%),1fr))", gap: 16 }}>
      {active !== "TUI" && <section style={{ minWidth: 0 }}>
        <strong>Tern · {builds.tern} · read-only</strong>{" "}
        <select aria-label="Tern width" value={width} onChange={e => setWidth(Number(e.target.value))}>
          <option value={480}>480 × 580</option><option value={320}>320 × 580</option>
        </select>
        {entry ? <figure key={entry.file} style={{ margin: "8px 0", overflow: "auto" }}>
          <img width={width} height={580} src={"./surfaces/" + entry.file} alt={"Recorded Tern · " + frame.title}
            onError={e => { e.currentTarget.alt = "Capture unavailable"; }} />
          <figcaption>Recorded · {entry.rows.length} rows · 1×</figcaption>
        </figure> : <p role="status">{failed ? "Manifest unavailable" : !manifest ? "Loading captures…" :
          "Unavailable · no recording for these inputs"}</p>}
      </section>}
      {active !== "Tern" && <section style={{ minWidth: 0 }}>
        <strong>Cell terminal · simulated</strong>{" "}
        <select aria-label="Terminal dimensions" value={cols} onChange={e => setCols(Number(e.target.value) as Columns)}>
          <option value={40}>40 × 24</option><option value={80}>80 × 24</option><option value={120}>120 × 40</option>
        </select>
        <div style={{ overflow: "auto", marginTop: 8 }}>
          <div style={{ font: "13px/18px monospace", fontVariantLigatures: "none", whiteSpace: "pre",
            width: cols + "ch", height: 18 * terminal.rows, color: dark ? "#e5edf5" : "#18242d", background: dark ? "#101820" : "#f0f4f7" }}>
            {lines.map(({ tokens, row, id }) => <div key={id} style={{ position: "relative", height: 18,
              ...(row === terminal.cursor && { background: "#31557b", color: "white" }) }}>
              {tokens.map(t => <span key={t.column} style={{ position: "absolute", left: t.column + "ch", width: t.columns + "ch" }}>{t.text}</span>)}
              {row === terminal.cursor && <span style={{ position: "absolute", left: 0, width: "1ch", bottom: 0, borderBottom: "2px solid" }} />}
            </div>)}
          </div>
        </div>
      </section>}
    </div>}
    <details><summary>Semantic state and Tern row bounds</summary><pre>{JSON.stringify({ frame, bounds: entry?.rows }, null, 2)}</pre></details>
  </div>;
}

addons.register("elide/surfaces", () => {
  addons.add("elide/surfaces/tool", { type: types.TOOL, title: "Surfaces", render: () => <Toolbar /> });
  addons.add(panel, { type: types.PANEL, title: "Surfaces", paramKey: "surfaces",
    match: ({ viewMode, storyId }) => viewMode === "story" && !!storyId?.startsWith("software-engineering-surfaces--"),
    render: ({ active }) => active ? <OptIn /> : null });
});

function OptIn() {
  return useParameter("surfaces", false) ? <Comparison /> : <p style={{ padding: 16 }}>Open Software Engineering → Surfaces to compare fixtures.</p>;
}
