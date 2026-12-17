/** Portable Doclet inputs shared by the UI and custom elements. */
export interface AnnotationBadgeProps { label: string; origin?: string | undefined; color?: string }

export interface NullnessBadgeProps { nullness: string; source?: string | undefined }

export interface SignatureToken { kind: string; text: string; href?: string; hiddenInSummary?: boolean }

export interface ApiSignatureProps { tokens: readonly SignatureToken[]; compact?: boolean }

/** Language families an API reference can describe. "jvm" covers an API usable from both Java and Kotlin. */
export type ApiLanguage = "jvm" | "java" | "kotlin" | "javascript" | "typescript" | "python";

export interface ApiMemberProps {
  anchor: string;
  tokens: readonly SignatureToken[];
  description?: string;
  annotations: readonly AnnotationBadgeProps[];
  facts: readonly {
    label: string; value: string; name?: string; nullness?: string; source?: string | undefined;
    /** Shown where it names the fact, such as an exception or a type parameter's bound. */
    type?: string | undefined;
    defaultValue?: string | undefined;
    /** Short localized marks such as "unchecked". */
    marks?: readonly string[] | undefined;
  }[];
  /** A localized heading such as "Deprecated for removal", with what to use instead. */
  deprecation?: { title: string; text: string; since?: string | undefined } | undefined;
  /** Shown as supplied, e.g. "Since 1.2". */
  since?: string | undefined;
  /** References. When any has a description they are listed as rows, each with why to look. */
  seeAlso?: { label: string; links: readonly (CatalogLink & { description?: string | undefined })[] } | undefined;
  /** Draws the member as a bordered card with the declaration as its header. */
  bordered?: boolean | undefined;
  /** The API's language family, shown as a quiet hint under the actions. */
  language?: ApiLanguage | undefined;
  /** The reference this API follows, such as its Node.js or Python standard library page. */
  upstream?: CatalogLink | undefined;
  /** Type name to documentation address. Well-known types of the language are linked without it. */
  typeLinks?: Readonly<Record<string, string>> | undefined;
  notes?: readonly { title: string; text: string; kind?: string }[] | undefined;
  source?: CatalogLink | undefined;
  defaultOpen?: boolean | undefined;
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

export interface DocsCatalogSwitcherProps {
  /** Names the navigation for assistive technology. */
  label: string;
  versions: readonly CatalogLink[];
  modules: readonly CatalogLink[];
  /** The href of the version being read, marked as current. */
  currentVersion?: string | undefined;
  /** The href of the module being read, marked as current. */
  currentModule?: string | undefined;
}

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

/**
 * Each kind's letter and the syntax color it takes (`--code-syntax-<tone>`). Kinds are colored as code is, never with
 * a signal color: red, amber and green say something happened, and violet says something can be acted on. The letter
 * or mark is the second cue, so two kinds may share a color.
 */
const kinds: Record<string, [string, string]> = {
  class: ["C", "function"], interface: ["I", "type"], object: ["O", "type"], record: ["R", "string"], enum: ["E", "number"],
  annotation: ["@", "param"], exception: ["", "param"],
  method: ["M", "function"], function: ["ƒ", "function"], field: ["F", "type"], property: ["P", "type"],
  guide: ["¶", "comment"], section: ["§", "comment"],
};
// Set apart: a `constructor` key in an object literal is typed as Object's own constructor.
kinds["constructor"] = ["+", "function"];
export function kindGlyph(kind: string) {
  // The first word the table knows: "enum class" is an enum, "sealed abstract class" a class.
  const words = kind.toLowerCase().split(" ");
  const key = words.find(word => Object.hasOwn(kinds, word)) ?? words.at(-1)!;
  const known = Object.hasOwn(kinds, key);
  const [glyph, tone] = known ? kinds[key]! : [kind.slice(0, 1).toUpperCase(), "default"];
  /** `known` is false for a kind the table has no glyph for, whose name should be shown in words. */
  return { key, glyph, tone, known };
}
