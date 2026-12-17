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
  versions: [{ label: "1.0", href: home + "catalog/1.0/index.html" }, { label: "1.1", href: home + "catalog/release/index.html" },
    { label: "Latest", href: catalog }],
  modules: [{ label: "Java", href: catalog + "api/java/index.html" }, { label: "Kotlin", href: catalog + "api/kotlin/index.html" },
    { label: "Handbook", href: catalog + "guides/handbook/index.html" }],
  currentVersion: catalog,
  currentModule: catalog + "api/java/index.html",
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
const tk = (kind: string, text: string, href?: string) => ({ kind, text, ...(href && { href }) });
const sp = tk("punct", " ");
/** A member that uses every part: scope tags, typed and defaulted facts, deprecation and references. */
export const fullMember: ApiMemberProps = {
  ...member,
  anchor: "resolve(java.lang.String,int)",
  annotations: [{ label: "null-marked", origin: "org.jspecify.annotations.NullMarked", color: "var(--signal-improved-ink)" }, ...member.annotations],
  since: "Since 1.0",
  deprecation: { title: "Deprecated for removal", since: "1.4", text: "Use find(String), which reports a miss as null." },
  // The declaration states everything the rows below describe.
  tokens: [
    tk("annotation", "@HotPath", site + "example/runtime/HotPath.html"), sp, tk("keyword", "public"), sp, tk("punct", "<"), tk("typeParam", "P"), sp,
    tk("keyword", "extends"), sp, tk("type", "BuildPlan", site + "example/runtime/BuildPlan.html"), tk("punct", ">"), sp,
    tk("annotation", "@Nullable"), sp, tk("typeParam", "P"), sp, tk("name", "find"), tk("punct", "("),
    tk("type", "String"), sp, tk("param", "name"), tk("punct", ","), sp, tk("keyword", "int"), sp, tk("param", "retries"),
    tk("punct", ")"), sp, tk("keyword", "throws"), sp, tk("type", "IOException"),
  ],
  facts: [
    { label: "Type parameters", name: "<P>", type: "extends BuildPlan", value: "the plan type to return" },
    ...member.facts.filter(fact => fact.label === "Parameters"),
    { label: "Parameters", name: "retries", defaultValue: "3", value: "attempts before giving up" },
    ...member.facts.filter(fact => fact.label !== "Parameters").map(fact => ({ ...fact, type: "P extends BuildPlan" })),
    { label: "Throws", type: "IllegalStateException", marks: ["unchecked"], value: "if the catalog is closed" },
    { label: "Throws", type: "IOException", value: "if the catalog cannot be read" },
  ],
  seeAlso: { label: "See also", links: [
    { label: "PlanCatalog.names()", href: site + "example/runtime/PlanCatalog.html#names()" },
    { label: "BuildPlan", href: site + "example/runtime/BuildPlan.html" },
  ] },
};

/** A declaration that cannot fit one line: annotated parameters, generics with their own commas, and a throws clause. */
export const longMember: ApiMemberProps = {
  ...member,
  anchor: "resolve(java.lang.String,java.util.Map,int,java.time.Duration)",
  annotations: [
    { label: "null-marked", origin: "org.jspecify.annotations.NullMarked", color: "var(--signal-improved-ink)" },
    ...member.annotations,
    { label: "thread-safe", origin: "example.runtime.ThreadSafe", color: "var(--muted-foreground)" },
    { label: "experimental", origin: "example.runtime.Experimental", color: "var(--signal-caution-ink)" },
  ],
  since: "Since 1.3",
  facts: [
    { label: "Type parameters", name: "<P>", type: "extends BuildPlan", value: "the plan type to return" },
    { label: "Parameters", name: "name", value: "the catalog key", ...parameter },
    { label: "Parameters", name: "capabilities", value: "what the plan may use, by name" },
    { label: "Parameters", name: "retries", value: "attempts before giving up" },
    { label: "Parameters", name: "timeout", value: "how long to wait for the catalog" },
    { label: "Returns", type: "P extends BuildPlan", nullness: "nullable", value: "the matching plan, or null on a miss" },
    { label: "Throws", type: "IOException", value: "if the catalog cannot be read" },
  ],
  seeAlso: { label: "See also", links: [
    { label: "PlanCatalog.find(String)", href: site + "example/runtime/PlanCatalog.html#find(java.lang.String)", description: "the lookup without retries or capabilities" },
    { label: "PlanCatalog.names()", href: site + "example/runtime/PlanCatalog.html#names()", description: "lists the keys this accepts" },
    { label: "BuildPlan", href: site + "example/runtime/BuildPlan.html", description: "what a resolved plan carries" },
    { label: "Capability", href: site + "example/runtime/Capability.html" },
  ] },
  tokens: [
    tk("annotation", "@HotPath", site + "example/runtime/HotPath.html"), sp, tk("keyword", "public"), sp, tk("punct", "<"), tk("typeParam", "P"), sp,
    tk("keyword", "extends"), sp, tk("type", "BuildPlan", site + "example/runtime/BuildPlan.html"), tk("punct", ">"), sp,
    tk("annotation", "@Nullable"), sp, tk("typeParam", "P"), sp, tk("name", "resolve"), tk("punct", "("),
    tk("annotation", "@NonNull"), sp, tk("annotation", "@Pattern"), tk("punct", "("), tk("literal", "\"[a-z][a-z0-9-]*\""), tk("punct", ")"), sp, tk("type", "String"), sp, tk("param", "name"), tk("punct", ","), sp,
    tk("type", "Map"), tk("punct", "<"), tk("type", "String"), tk("punct", ","), sp, tk("punct", "?"), sp, tk("keyword", "extends"), sp, tk("type", "Capability"), tk("punct", ">"), sp, tk("param", "capabilities"), tk("punct", ","), sp,
    tk("annotation", "@Min"), tk("punct", "("), tk("literal", "1"), tk("punct", ")"), sp, tk("keyword", "int"), sp, tk("param", "retries"), tk("punct", ","), sp,
    tk("type", "Duration"), sp, tk("param", "timeout"),
    tk("punct", ")"), sp, tk("keyword", "throws"), sp, tk("type", "IOException"),
  ],
};

/** Python: annotations after the name, keyword-only arguments with defaults, raises and a docstring note. */
export const pythonMember: ApiMemberProps = {
  anchor: "kit.catalog.fetch", language: "python", annotations: [], since: "Added in 2.1",
  tokens: [
    tk("keyword", "async"), sp, tk("keyword", "def"), sp, tk("name", "fetch"), tk("punct", "("),
    tk("param", "name"), tk("punct", ":"), sp, tk("type", "str"), tk("punct", ","), sp,
    tk("punct", "*"), tk("punct", ","), sp,
    tk("param", "timeout"), tk("punct", ":"), sp, tk("type", "float"), sp, tk("punct", "="), sp, tk("literal", "30.0"), tk("punct", ","), sp,
    tk("param", "retries"), tk("punct", ":"), sp, tk("type", "int"), sp, tk("punct", "="), sp, tk("literal", "3"),
    tk("punct", ")"), sp, tk("punct", "->"), sp, tk("type", "BuildPlan"), sp, tk("punct", "|"), sp, tk("keyword", "None"),
  ],
  description: "Fetch the plan registered under a name.",
  facts: [
    { label: "Parameters", name: "name", type: "str", value: "The catalog key." },
    { label: "Parameters", name: "timeout", type: "float", defaultValue: "30.0", marks: ["keyword-only"], value: "Seconds to wait for the catalog." },
    { label: "Parameters", name: "retries", type: "int", defaultValue: "3", marks: ["keyword-only"], value: "Attempts before giving up." },
    { label: "Returns", type: "BuildPlan | None", value: "The matching plan, or None on a miss." },
    { label: "Raises", type: "TimeoutError", value: "If the catalog does not answer in time." },
  ],
  notes: [{ kind: "warning", title: "Warning", text: "Cancelling the task leaves the catalog connection open until the timeout." }],
  source: member.source!,
};

/** TypeScript: optional parameters, union types and a promise result. */
export const typescriptMember: ApiMemberProps = {
  anchor: "PlanCatalog.find", language: "typescript", annotations: [],
  tokens: [
    tk("name", "find"), tk("punct", "("),
    tk("param", "name"), tk("punct", ":"), sp, tk("type", "string"), tk("punct", ","), sp,
    tk("param", "options"), tk("punct", "?:"), sp, tk("type", "FindOptions"),
    tk("punct", ")"), tk("punct", ":"), sp, tk("type", "Promise"), tk("punct", "<"), tk("type", "BuildPlan"), sp, tk("punct", "|"), sp, tk("keyword", "undefined"), tk("punct", ">"),
  ],
  description: "Looks up the plan registered under a name.",
  facts: [
    { label: "Parameters", name: "name", type: "string", value: "The catalog key." },
    { label: "Parameters", name: "options", type: "FindOptions", marks: ["optional"], value: "Timeout and retry settings." },
    { label: "Returns", type: "Promise<BuildPlan | undefined>", value: "The matching plan, or undefined on a miss." },
    { label: "Throws", type: "TypeError", value: "If name is empty." },
  ],
  notes: [{ kind: "example", title: "Example", text: "const plan = await catalog.find(\"release\");" }],
  source: member.source!,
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
