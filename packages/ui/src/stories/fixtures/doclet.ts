// Snapshot of https://elide-dev.github.io/doclet/catalog/latest/search.js and
// https://elide-dev.github.io/doclet/elide/api.json. Signature visibility comes
// from rowView for PlanCatalog#find(java.lang.String).
import runtime from "./runtime-kit.json";
import type { ApiMemberProps, DocsCatalogSearchProps } from "../../components/doclet";

const home = "https://elide-dev.github.io/doclet/";
const catalog = home + "catalog/latest/";
const site = home + "elide/";
export const entries: DocsCatalogSearchProps["entries"] = runtime.catalog.map(([label, kind, path, module, owner, summary]) => {
  if (!label || !kind || !path || !module) throw new Error("Incomplete Doclet catalog fixture");
  return { label, kind, href: catalog + path, module, ...(owner && { owner }), ...(summary && { summary }) };
});
export const switcher = {
  label: "Versions and modules",
  versions: [{ label: "Release", href: home + "catalog/release/index.html" }, { label: "Latest", href: catalog }],
  modules: [{ label: "Java", href: catalog + "api/java/index.html" }, { label: "Kotlin", href: catalog + "api/kotlin/index.html" },
    { label: "Handbook", href: catalog + "guides/handbook/index.html" }],
};
export const annotation = { label: "latency-sensitive", origin: "@HotPath", color: "var(--warning-emphasis)" };
export const parameter = { nullness: "non-null (implied)", source: "@NullMarked on package example.runtime" };
export const member: ApiMemberProps = {
  anchor: "find(java.lang.String)",
  tokens: [{ kind: "annotation", text: "@HotPath\n", hiddenInSummary: true, href: site + "example/runtime/HotPath.html" }, ...runtime.tokens],
  annotations: [annotation],
  source: { label: "Source", href: "https://github.com/elide-dev/doclet/blob/main/samples/java/example/runtime/PlanCatalog.java#L41" },
  description: "Looks up the plan associated with a name.",
  facts: [
    { label: "Parameters", name: "name", value: "the catalog key", ...parameter },
    { label: "Returns", value: "the matching plan, or null on a miss", nullness: "nullable" },
  ],
  notes: [
    { kind: "apiNote", title: "API note", text: "Use names() to list the available keys." },
    { kind: "implSpec", title: "Implementation requirements", text: "Lookup does not modify the catalog." },
    { kind: "implNote", title: "Implementation note", text: "Keys are compared using String.equals(Object)." },
  ],
};
const { artifacts, attachments, nativeConfigs } = runtime.build;
export const jar = {
  ...artifacts[0]!, releases: [21], bytecode: "Java 17 · 61.0 / Java 21 · 65.0",
  nativeSources: nativeConfigs.map((c, i) => ({ label: c.name, href: site + "build-info/native-image.html#native-source-" + i })),
};
const metadata = JSON.parse(nativeConfigs[1]!.json!);
export const native = {
  name: nativeConfigs[1]!.name,
  artifact: { label: jar.name, href: site + "build-info/jvm-artifacts.html#artifact-1" },
  entries: [
    { name: metadata.reflection[0].type, category: "Reflection", href: site + "example/runtime/BuildPlan.html",
      details: JSON.stringify(metadata.reflection[0], null, 2) },
    { name: metadata.resources[0].glob, category: "Resources", details: JSON.stringify(metadata.resources[0], null, 2) },
  ],
};
export const report = {
  // Summary tab of the published Native Image report, available before loading the full document.
  title: "Runtime Kit 1.0", subtitle: "Oracle GraalVM 25.3.4.1+1.1 · arm64",
  metrics: [
    { label: "Image size", value: "5.39 MiB" },
    { label: "Build time", value: "14.59 s" },
    { label: "Peak RSS", value: "1.00 GiB" },
    { label: "Code area", value: "2.30 MiB", percentage: 42.6 },
    { label: "Image heap", value: "2.94 MiB", percentage: 54.5 },
    { label: "Other data", value: "162.59 KiB", percentage: 2.9 },
  ],
  src: site + attachments[0]!.preview,
  openLabel: "Open full report", previewLabel: "Preview report",
};
const kinds: Record<string, string> = {
  "native-image": "Native Image build report", sbom: "Software bill of materials", junit: "JUnit results",
  coverage: "JaCoCo coverage", mapping: "Obfuscation mapping", manifest: "JAR manifest",
};
export const files = attachments.map(a => ({
  kind: kinds[a.kind] ?? a.kind, name: a.name + " (ZIP)", file: site + a.file,
  ...(a.summary && { summary: Object.fromEntries(Object.entries(a.summary).map(([key, value]) => [key, String(value)])) }),
  ...(a.preview && { report }),
}));
