import { packageCoordinateClasses as css } from "../lib/styles/package-coordinate";
import { Disclosure } from "../lib/disclosure";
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
    <div className={cn(css.layout, className)}>
      <div className={css.layoutFlexFlexWrap}>
        <code dir="ltr" className={css.code}>{purl}</code>
        <CopyButton value={purl} label={labels.copy} className={css.copyButton} />
      </div>
      <Disclosure summary={<bdi dir="ltr">{coordinate}</bdi>} summaryClassName={css.summary}>
        <dl className={css.dl}>
          {fields.map(key => {
            const value = details[key];
            return (
              <div key={key} className={css.fields}>
                <dt className={css.textMutedForeground}>{labels[key]}</dt>
                <dd className={css.fontMono}>
                  {value?.length ? <bdi dir="ltr">{typeof value === "string" ? value : value.join(", ")}</bdi> : labels.unknown}
                </dd>
              </div>
            );
          })}
        </dl>
        <div className={css.layoutMt3Flex}>
          {links.map(link => <a key={link.href} className={css.link} href={link.href}>{link.label}</a>)}
        </div>
      </Disclosure>
    </div>
  );
}
