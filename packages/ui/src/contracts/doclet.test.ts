import { it } from "vitest";
import { roundTrip } from "./test-helpers";

it("preserves Doclet signatures, source annotations and release-specific reports", () => {
  const annotation = roundTrip("AnnotationBadge", { label: "Safe", origin: "example.Safe" });
  roundTrip("NullnessBadge", { nullness: "nullable", source: "example.pkg" });
  roundTrip("ApiKindGlyph", { kind: "interface" });
  const signature = roundTrip("ApiSignature", { tokens: [{ text: "find", kind: "name", hiddenInSummary: false }] });
  roundTrip("ApiMember", { anchor: "find()", tokens: signature.tokens, annotations: [annotation], facts: [] });
  const module = roundTrip("JvmModuleDescriptor", { name: "example", requires: ["java.base"], opens: [] });
  roundTrip("JvmArtifactDetails", { name: "a.jar", format: "jar", modules: [module], releases: [21], multiRelease: false });
  roundTrip("NativeImageMetadata", { name: "config", entries: [{ category: "JNI", name: "example.Foo" }] });
  const report = roundTrip("BuildReportPreview", { title: "Test", src: "report.html", openLabel: "Open", previewLabel: "Preview" });
  roundTrip("BuildAttachments", { attachments: [{ kind: "junit", file: "tests.zip", name: "Tests", summary: { failed: "0" }, report }] });
  roundTrip("DocsCatalogSwitcher", { label: "Jump", modules: [], versions: [{ href: "v2/", label: "2" }] });
  roundTrip("DocsCatalogSearch", { label: "Find", entries: [], empty: "No matches" });
});
