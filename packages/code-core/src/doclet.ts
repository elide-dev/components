/** Portable Doclet inputs shared by the UI and custom elements. */
export interface AnnotationBadgeProps { label: string; origin?: string | undefined; color?: string }

export interface NullnessBadgeProps { nullness: string; source?: string | undefined }

export interface SignatureToken { kind: string; text: string; href?: string; hiddenInSummary?: boolean }

export interface ApiSignatureProps { tokens: readonly SignatureToken[]; compact?: boolean }

export interface ApiMemberProps {
  anchor: string;
  tokens: readonly SignatureToken[];
  description?: string;
  annotations: readonly AnnotationBadgeProps[];
  facts: readonly { label: string; value: string; name?: string; nullness?: string; source?: string | undefined }[];
  notes?: readonly { title: string; text: string; kind?: string }[];
  source?: CatalogLink;
  defaultOpen?: boolean;
}

export type JvmModuleDescriptorProps = {
  name: string; version?: string | undefined; release?: number | undefined; open?: boolean | undefined; mainClass?: string | undefined;
} & Partial<Record<"requires" | "exports" | "opens" | "uses" | "provides", readonly string[] | undefined>>;

export interface JvmArtifactDetailsProps {
  name: string; format: string; modules: readonly JvmModuleDescriptorProps[];
  nativeSources?: readonly CatalogLink[];
  labels?: { nativeImage: string; jpms: string; multiRelease: string };
  releases: readonly number[]; multiRelease?: boolean; bytecode?: string;
}

export interface NativeImageMetadataProps {
  name: string;
  artifact?: CatalogLink;
  properties?: Record<string, string>;
  entries: readonly { category: string; name: string; href?: string; details?: string }[];
}

export interface BuildReportPreviewProps {
  title: string;
  src: string;
  previewLabel: string;
  openLabel: string;
  subtitle?: string | undefined;
  /** Entries with a percentage form the segments of a single breakdown. */
  metrics?: readonly { label: string; value: string; percentage?: number }[] | undefined;
}

export interface BuildAttachmentsProps {
  attachments: readonly { kind: string; name: string; file: string; summary?: Record<string, string>; report?: BuildReportPreviewProps }[];
}

export interface CatalogLink { label: string; href: string }

export interface DocsCatalogSwitcherProps { label: string; versions: readonly CatalogLink[]; modules: readonly CatalogLink[] }

export interface DocsCatalogSearchProps {
  label: string;
  empty: string;
  placeholder?: string;
  /** Bind / outside editable fields. Enable for the primary search on a page. */
  shortcut?: boolean;
  entries: readonly {
    module: string; label: string; href: string; kind: string;
    owner?: string; summary?: string; details?: string;
  }[];
}

export interface ApiKindGlyphProps { kind: string }

const kinds: Record<string, [string, string]> = {
  annotation: ["@", "danger"], interface: ["I", "info"], record: ["R", "success"],
  class: ["C", "primary"], exception: ["", "danger"], enum: ["E", "warning"],
  object: ["O", "info"], guide: ["¶", "primary"], method: ["M", "primary"],
};
export function kindGlyph(kind: string) {
  const key = kind.toLowerCase().split(" ").pop()!;
  const [glyph, tone] = Object.hasOwn(kinds, key) ? kinds[key]! : [kind.slice(0, 1).toUpperCase(), "primary"];
  return { key, glyph, tone };
}
