import { it } from "vitest";
import { roundTrip } from "./test-helpers";

it("preserves Doclet signatures, source annotations and release-specific reports", () => {
  const annotation = roundTrip("AnnotationBadge", { label: "Safe", origin: "example.Safe" });
  roundTrip("NullnessBadge", { nullness: "nullable", source: "example.pkg" });
  roundTrip("ApiKindGlyph", { kind: "interface" });
  const signature = roundTrip("ApiSignature", { tokens: [{ text: "find", kind: "name", hiddenInSummary: false }] });
  roundTrip("ApiMember", { anchor: "find()", tokens: signature.tokens, annotations: [annotation], facts: [],
    source: { label: "Source", href: "Example.java#L12" }, defaultOpen: true,
    notes: [{ kind: "apiNote", title: "API note", text: "A note." }] });
  const module = roundTrip("JvmModuleDescriptor", { name: "example", requires: ["java.base"], opens: [] });
  roundTrip("JvmArtifactDetails", { name: "a.jar", format: "jar", modules: [module], releases: [21], multiRelease: false,
    labels: { nativeImage: "Native Image", jpms: "JPMS", multiRelease: "Multi-release JAR" },
    nativeSources: [{ label: "metadata", href: "native.html" }] });
  roundTrip("NativeImageMetadata", { name: "config", properties: { Args: "-H:+ReportExceptionStackTraces" }, entries: [{ category: "JNI", name: "example.Foo" }] });
  const report = roundTrip("BuildReportPreview", { title: "Test", src: "report.html", openLabel: "Open", previewLabel: "Preview",
    subtitle: "GraalVM", metrics: [{ label: "Heap", value: "2.94 MiB", percentage: 54.5 }] });
  roundTrip("BuildAttachments", { attachments: [{ kind: "junit", file: "tests.zip", name: "Tests", summary: { failed: "0" }, report }] });
  roundTrip("DocsCatalogSwitcher", { label: "Jump", modules: [], versions: [{ href: "v2/", label: "2" }] });
  roundTrip("DocsCatalogSearch", { label: "Find", shortcut: true, placeholder: "Find", empty: "No matches",
    entries: [{ module: "core", label: "find()", kind: "method", href: "#find()", owner: "Catalog", details: "String find()" }] });
});

it("uses the same portable props for Doclet elements", () => {
  roundTrip("eld-api-member", { anchor: "open()", tokens: [{ kind: "name", text: "open" }],
    annotations: [], facts: [], notes: [{ title: "Note", text: "Example" }] });
  roundTrip("eld-jvm-module-descriptor", { name: "sample", requires: ["java.base"] });
  roundTrip("eld-docs-catalog-search", { label: "Find", empty: "No matches", entries: [
    { module: "sdk", kind: "guide", label: "Setup", href: "./setup.html" },
  ] });
});
