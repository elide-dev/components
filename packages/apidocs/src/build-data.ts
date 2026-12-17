import type { Artifact, Attachment, ClassFile, Model, Type } from "./model";
import type { Site } from "./site";

export const NATIVE_PAGE = "build-info/native-image";
export const ARTIFACTS_PAGE = "build-info/jvm-artifacts";
export const ATTACHMENTS_PAGE = "build-info/attachments";

export const BUILD_PAGES = {
  [NATIVE_PAGE]: "Native Image",
  [ARTIFACTS_PAGE]: "JVM artifacts",
  [ATTACHMENTS_PAGE]: "Attachments",
};

export type BuildPage = keyof typeof BUILD_PAGES;

export function buildPages(model: Model): BuildPage[] {
  const build = model.build;
  const pages: BuildPage[] = [];
  if (build?.nativeConfigs?.length || build?.attachments?.some(a => a.kind === "native-image")) pages.push(NATIVE_PAGE);
  if (build?.artifacts?.length) pages.push(ARTIFACTS_PAGE);
  if (build?.attachments?.length) pages.push(ATTACHMENTS_PAGE);
  return pages;
}

export function artifactLabel(artifact: Artifact): string {
  return artifact.format === "classes" ? `${artifact.name} (classes)` : artifact.name;
}

export function classFiles(site: Site, type: Type): { artifact: Artifact; file: ClassFile }[] {
  return (Object.hasOwn(site.model.build?.classes ?? {}, type.id) ? site.model.build!.classes![type.id]! : [])
    .flatMap(file => {
      const artifact = site.model.build?.artifacts?.find(a => a.id === file.artifact);
      return artifact ? [{ artifact, file }] : [];
    });
}

/** The Java release a class file targets: "21" for major version 65, "1.4" for 48. */
export function javaRelease(file: ClassFile): string {
  return file.major === 45 ? "1.0–1.1" : file.major < 49 ? `1.${file.major - 44}` : String(file.major - 44);
}

export function bytecodeLabel(file: ClassFile): string {
  return `Java ${javaRelease(file)} · bytecode ${file.major}.${file.minor}${file.minor === 65535 ? " (preview)" : ""}`;
}

export function attachmentLabel(kind: string): string {
  switch (kind) {
    case "sbom": return "SBOM";
    case "native-image": return "Native Image report";
    case "junit": return "JUnit XML";
    case "coverage": return "Coverage";
    default: return kind.replaceAll("-", " ").replace(/^./, c => c.toUpperCase());
  }
}

export function attachmentPath(attachment: Attachment): string | undefined {
  return /^build-info\/downloads\/attachment-[0-9]+\.zip$/.test(attachment.file) ? attachment.file : undefined;
}

export function reportPreviewPath(attachment: Attachment): string | undefined {
  const path = attachment.preview;
  return attachment.kind === "native-image" && path && /^build-info\/previews\/report-[0-9]+\.html$/.test(path) ? path : undefined;
}
