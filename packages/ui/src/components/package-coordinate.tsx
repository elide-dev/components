import { cn } from "../lib/utils";
import { CopyButton } from "./copy-button";

const fields = ["registry", "namespace", "version", "qualifiers", "subpath", "requested", "resolved", "aliases", "integrity"] as const;

export interface PackageCoordinateProps {
  /** Native package manager spelling. */
  coordinate: string;
  /** Already encoded by the producer. Never decoded or reconstructed. */
  purl: string;
  registry?: string;
  namespace?: string;
  version?: string;
  qualifiers?: string;
  subpath?: string;
  requested?: string;
  resolved?: string;
  aliases?: readonly string[];
  integrity?: string;
  links: readonly { label: string; href: string }[];
  labels: Record<typeof fields[number] | "unknown" | "copy", string>;
  className?: string;
}

/** Compact disclosure for a package and the evidence supplied by its resolver. */
export function PackageCoordinate({ coordinate, purl, links, labels, className, ...details }: PackageCoordinateProps) {
  return (
    <div className={cn("grid min-w-0 grid-cols-1 gap-3 text-sm wrap-anywhere", className)}>
      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted p-2">
        <code dir="ltr" className="min-w-0 flex-1 basis-44 text-xs">{purl}</code>
        <CopyButton value={purl} label={labels.copy} className="min-h-9 cursor-pointer border-border bg-card text-foreground hover:bg-muted hover:text-foreground" />
      </div>
      <details>
        <summary className="cursor-pointer py-1 font-mono font-semibold"><bdi dir="ltr">{coordinate}</bdi></summary>
        <dl className="mt-2 divide-y divide-border">
          {fields.map(key => {
            const value = details[key];
            return (
              <div key={key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-3 py-2">
                <dt className="text-muted-foreground">{labels[key]}</dt>
                <dd className="font-mono">
                  {value?.length ? <bdi dir="ltr">{typeof value === "string" ? value : value.join(", ")}</bdi> : labels.unknown}
                </dd>
              </div>
            );
          })}
        </dl>
        <div className="mt-3 flex flex-wrap gap-x-4">
          {links.map(link => <a key={link.href} className="py-2 text-primary-emphasis underline underline-offset-4" href={link.href}>{link.label}</a>)}
        </div>
      </details>
    </div>
  );
}
