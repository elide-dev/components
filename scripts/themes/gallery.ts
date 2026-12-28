import { join } from "node:path";
import { palette, paletteSource, modes, variants } from "./palette";

const root = process.argv[2] ?? "dist/theme-previews";
const samples = [
  ["vscode", "VS Code", "TypeScript diagnostic, selection and workbench"],
  ["ghostty", "Ghostty + Oh My Zsh", "Sample build output and a failed command"],
  ["shell", "Terminal colors", "Every slot as text and as a surface, with 24-bit ramps"],
  ["mermaid", "Mermaid", "Flowchart with status borders and a sequence diagram"],
  ["pi", "Pi", "Offline example session with an edit diff"],
  ["omp", "Oh My Pi", "The same transcript with the Oh My Pi status line"],
  ["claude", "Claude Code", "Onboarding theme picker"],
  ["codex", "Codex CLI", "Syntax theme picker with code and diff highlighting"],
  ["agy", "Antigravity CLI", "Signed-out welcome screen"],
  ["inline", "Inline number", "Exact count on hover in Storybook"],
  ["card", "Number card", "Headline figure and its exact reading in Storybook"],
] as const;

const sections: string[] = [];
const nav: string[] = [];
const available = new Set<string>();
let count = 0;
for (const [key, name, note] of samples) {
  const pairs = [];
  for (const variant of variants) {
    const suffix = variant === "standard" ? "" : "-" + variant;
    const pair = modes.map(mode => Bun.file(join(root, key + "-" + mode + suffix + ".png")));
    if (!pair.every(file => file.size)) continue;
    available.add(variant);
    const buttons = await Promise.all(pair.map(async (file, i) => {
      const mode = modes[i]!;
      const png = Buffer.from(await file.arrayBuffer());
      const alt = [name, variant, mode].join(" · ");
      return `<button data-mode="${mode}"><span>${mode}</span>
        <img width="${png.readUInt32BE(16)}" height="${png.readUInt32BE(20)}" alt="${alt}" src="data:image/png;base64,${png.toString("base64")}"></button>`;
    }));
    count += buttons.length;
    pairs.push(`<div class="pair" data-variant="${variant}">${buttons.join("")}</div>`);
  }
  if (!pairs.length) continue;
  nav.push(`<a href="#${key}">${name}</a>`);
  sections.push(`<section id="${key}"><h2>${name}</h2><p>${note}</p>${pairs.join("")}</section>`);
}
if (!sections.length) throw Error("Capture at least one pair of PNGs before building the gallery");
const options = variants.filter(v => available.has(v)).map(v =>
  `<option value="${v}">${v[0]!.toUpperCase() + v.slice(1)}</option>`).join("");
// Each color is written twice: the 24-bit hex every browser reads, then the OKLCH
// source, which a wide-gamut display shows without the sRGB reduction.
const roles = [
  ["foreground", "Text", "Aa"], ["foregroundTertiary", "Quiet text", "Aa"],
  ["improvedInk", "Good", "✓"], ["cautionInk", "Needs a look", "!"], ["errorInk", "Error", "✕"],
  ["blueInk", "Quiet blue", "Aa"], ["tealInk", "Quiet teal", "Aa"], ["action", "Yours to act on", "❯"],
] as const;
const surfaces = [["background", "Background"], ["panel", "Panel"], ["sunk", "Inset"], ["highlight", "Selection"], ["line", "Rule"]] as const;
const swatches = variants.filter(v => available.has(v)).map(variant => {
  const rows = modes.map(mode => {
    const p = palette(mode, variant), src = paletteSource(mode, variant);
    const two = (prop: string, k: keyof typeof p) => `${prop}:${p[k]};${prop}:${src[k]}`;
    const inks = roles.map(([k, label, mark]) => `<li><i style="${two("color", k)}">${mark}</i><span>${label}</span>
      <code>${p[k]}</code><u style="background:linear-gradient(to right,${p.background},${p[k]});background:linear-gradient(to right in oklab,${src.background},${src[k]})"></u></li>`).join("");
    const chips = surfaces.map(([k, label]) => `<li><i class="chip" style="${two("background", k)};border-color:${p.line}"></i><span>${label}</span><code>${p[k]}</code></li>`).join("");
    return `<div data-mode="${mode}" style="${two("background", "background")};${two("color", "foreground")};border-color:${p.line}">
      <b>${mode}</b><ul>${inks}</ul><ul class="surfaces">${chips}</ul></div>`;
  });
  return `<div class="pair swatches" data-variant="${variant}">${rows.join("")}</div>`;
}).join("");
const vars = (mode: typeof modes[number]) => {
  const hex = palette(mode), src = paletteSource(mode) as Record<string, string>;
  return Object.entries(hex).map(([k, v]) => `--${k}:${v};--${k}:${src[k]}`).join(";");
};
// The page is read offline, so it carries its two faces.
const face = async (family: string, pkg: string) => {
  const file = Bun.file(`packages/tokens/node_modules/@fontsource-variable/${pkg}/files/${pkg}-latin-wght-normal.woff2`);
  return `@font-face{font-family:"${family}";font-weight:100 900;font-display:block;src:url(data:font/woff2;base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}) format("woff2-variations")}`;
};
const faces = (await Promise.all([face("Inter Variable", "inter"), face("JetBrains Mono Variable", "jetbrains-mono")])).join("");
const html = `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Elide · Control room previews</title>
<style>${faces}
:root{${vars("light")};color-scheme:light;--shot-light:${palette("light").background};--shot-dark:${palette("dark").background};--ink-light:${palette("light").foreground};--ink-dark:${palette("dark").foreground}}
@media(prefers-color-scheme:dark){:root{${vars("dark")};color-scheme:dark}}
*{box-sizing:border-box}
body{margin:0;background:var(--background);color:var(--foreground);font:15px/1.45 "Inter Variable",Inter,system-ui,sans-serif;font-feature-settings:"tnum"}
code{font:13px "JetBrains Mono Variable","JetBrains Mono",monospace;color:inherit;opacity:.72}
header,footer{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
header{position:sticky;top:0;z-index:1;padding:14px 3vw;background:var(--panel);border-bottom:1px solid var(--line)}
header b{font-size:18px;letter-spacing:-.4px} header span{color:var(--foregroundTertiary);margin-left:12px}
nav{display:flex;gap:6px 18px;flex-wrap:wrap;padding:20px 0 8px}
a{color:var(--foregroundSecondary);text-underline-offset:4px;text-decoration-color:var(--line)}
a:hover{color:var(--action);text-decoration-color:currentColor}
main{width:94%;max-width:2150px;margin:auto;padding-bottom:5vh}
section{scroll-margin-top:85px;padding:28px 0 36px;border-bottom:1px solid var(--line)}
h2{font-size:23px;letter-spacing:-.5px;margin:0} p{margin:3px 0 14px;color:var(--foregroundSecondary)}
button,select{font:inherit;color:inherit;cursor:pointer;border:1px solid var(--line);background:var(--panel);border-radius:6px;padding:6px 12px}
button[aria-pressed=true]{background:var(--highlight);border-color:var(--foregroundTertiary)}
button:hover,select:hover{border-color:var(--action)}:focus-visible{outline:3px solid var(--action);outline-offset:2px}
.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;align-items:start}
.pair button{text-align:left;text-transform:capitalize;cursor:zoom-in;overflow:hidden;padding:0}
.pair button span{display:block;padding:7px 12px;font-size:13px;font-weight:600;border-bottom:1px solid var(--line)}
[hidden]{display:none!important}
.swatches{margin-top:20px}
.swatches>div{border:1px solid;border-radius:6px;padding:16px 18px}
.swatches b{text-transform:capitalize;font-size:13px}
.swatches ul{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:6px}
.swatches li{display:grid;grid-template-columns:22px 9.5em 5.5em minmax(0,1fr);align-items:center;gap:10px}
.swatches i{font:600 15px "JetBrains Mono Variable",monospace;font-style:normal;text-align:center}
.swatches u{height:10px;border-radius:2px}
.swatches .surfaces{grid-template-columns:repeat(auto-fill,minmax(15em,1fr));margin-top:14px}
.swatches .surfaces li{grid-template-columns:22px 6em auto;justify-content:start}
.swatches .chip{width:22px;height:22px;border:1px solid;border-radius:4px}
/* A capture is shown at its own size or smaller, never enlarged. */
img{display:block;max-width:100%;height:auto}
.pair button[data-mode=light]{background:var(--shot-light);color:var(--ink-light)}.pair button[data-mode=dark]{background:var(--shot-dark);color:var(--ink-dark)}
main:not([data-show=both]) .pair{grid-template-columns:minmax(0,1fr);max-width:1450px}
main[data-show=dark] [data-mode=light],main[data-show=light] [data-mode=dark]{display:none}
dialog{background:var(--panel);color:inherit;border:none;border-radius:8px;max-width:98vw;max-height:98vh;padding:10px}
dialog::backdrop{background:rgba(10,15,15,.85)}
dialog img{height:auto;width:auto;max-width:94vw;max-height:83vh;cursor:zoom-in}
dialog img.actual{max-width:none;max-height:none;cursor:zoom-out}
dialog article{overflow:auto;max-height:83vh;max-width:94vw}
footer{padding:0 0 10px}
@media(max-width:740px){.pair{grid-template-columns:1fr}section{scroll-margin-top:165px}header span{display:none}}
</style>
<header><div><b>Elide · Control room</b><span>${count} captures</span></div>
<label>Color vision <select>${options}</select></label>
<div id="modes"><button value="both" aria-pressed="true">Side by side</button> <button value="light">Light</button> <button value="dark">Dark</button></div></header>
<main data-show="both">${swatches}<nav>${nav.join("")}</nav>${sections.join("")}</main>
<dialog aria-labelledby="caption"><footer><b id="caption"></b><div><button id="back">← Previous</button> <button id="next">Next →</button> <button id="close">Close</button></div></footer><article><img alt=""></article></dialog>
<script>
const viewer=document.querySelector("dialog"), photo=viewer.querySelector("img");
const picker=document.querySelector("select");
let index=0, all=[];
function filter() {
 for(const pair of document.querySelectorAll("[data-variant]")) pair.hidden=pair.dataset.variant!==picker.value;
 for(const section of document.querySelectorAll("section")) {
   section.hidden=!section.querySelector(".pair:not([hidden])");
   document.querySelector('nav a[href="#'+section.id+'"]').hidden=section.hidden;
 }
 all=[...document.querySelectorAll(".pair button")].filter(button=>button.getClientRects().length);
 all.forEach((button,i)=>button.onclick=()=>show(i));
}
picker.onchange=filter;
filter();
function show(i) {
 index=(i+all.length)%all.length;
 const img=all[index].querySelector("img");
 photo.src=img.src; photo.alt=img.alt; photo.className="";
 document.querySelector("#caption").textContent=img.alt+"  ·  "+(index+1)+" / "+all.length;
 if(!viewer.open) viewer.showModal();
}
document.querySelector("#close").onclick=()=>viewer.close();
document.querySelector("#back").onclick=()=>show(index-1);
document.querySelector("#next").onclick=()=>show(index+1);
photo.onclick=()=>photo.classList.toggle("actual");
viewer.onkeydown=e=>{if(e.key==="ArrowRight")show(index+1);if(e.key==="ArrowLeft")show(index-1)};
for(const button of document.querySelectorAll("#modes button")) button.onclick=()=>{
 for(const b of button.parentElement.children) b.setAttribute("aria-pressed",String(b===button));
 document.querySelector("main").dataset.show=button.value;
 filter();
};
</script></html>`;
await Bun.write(join(root, "index.html"), html);
