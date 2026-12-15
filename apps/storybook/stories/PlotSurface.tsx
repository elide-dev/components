import { useId, useState } from "react";
import { buildPhases } from "../../../packages/code-core/src/fixtures/build-phases";
import { height, hitRegions, labels, width } from "./plot-data";

type Props = {
  image?: (key: string) => string;
  onSelect?: (id: string) => void;
};

export function PlotSurface({ image = key => "./plot/" + key + ".png", onSelect }: Props) {
  const group = useId();
  const [selected, setSelected] = useState(buildPhases[0]!.id);
  const [lang, setLang] = useState<"en" | "ar">("en");
  const [dark, setDark] = useState(false);
  const strings = labels[lang];
  const key = [lang, dark ? "dark" : "light", selected].join("-");
  return <section style={{ maxWidth: width + 2, margin: "auto", font: "16px/1.5 system-ui, sans-serif" }}>
    <div style={{ display: "flex", flexWrap: "wrap", gap: 20, marginBlock: 12 }}>
      <label>Plot language{" "}
        <select value={lang} onChange={e => setLang(e.target.value === "ar" ? "ar" : "en")}>
          <option value="en">English</option><option value="ar">العربية</option>
        </select>
      </label>
      <label><input type="checkbox" checked={dark} onChange={e => setDark(e.target.checked)} /> Dark plot</label>
    </div>
    <div style={{ border: "1px solid #80808066", borderRadius: "0 0 12px 12px" }}>
      <div aria-hidden="true" style={{ position: "relative" }}>
        <img src={image(key)} data-frame={key} width={width} height={height} alt=""
          style={{ display: "block", width: "100%", height: "auto" }} />
        {hitRegions.map(({ id, x, y, w, h }) =>
          <label key={id} htmlFor={group + id} data-mark={id} style={{
            position: "absolute", cursor: "pointer", left: x / width * 100 + "%", top: y / height * 100 + "%",
            width: w / width * 100 + "%", height: h / height * 100 + "%",
          }} />)}
      </div>
      <fieldset lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} style={{ minWidth: 0, margin: 12, padding: 0, border: 0 }}>
        <legend style={{ fontWeight: 600, marginBlockEnd: 6 }}>{strings.title}</legend>
        {buildPhases.map(({ id, baseline, candidate }, i) =>
          <div key={id} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", minHeight: 44 }}>
            <label style={{ flex: "1 1 160px", paddingBlock: 8, cursor: "pointer" }}>
              <input type="radio" id={group + id} name={group} checked={selected === id} aria-describedby={group + id + "-values"}
                onChange={() => { setSelected(id); onSelect?.(id); }} /> {strings.rows[i]}
            </label>
            <span id={group + id + "-values"} style={{ fontVariantNumeric: "tabular-nums" }}>
              {strings.legend[0]} <bdi>{baseline} ms</bdi> · {strings.legend[1]} <bdi>{candidate} ms</bdi>
            </span>
          </div>)}
      </fieldset>
    </div>
  </section>;
}
