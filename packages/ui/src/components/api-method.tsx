import { apiMethodClasses as css } from "../lib/styles/api-method";
import { useLocale } from "../i18n/locale-context";
import { formatMessage, isolateText } from "../i18n/format";
import { useMessages } from "../i18n/context";
import * as React from "react";
import { Hash } from "lucide-react";
import { mergeClassName } from "../lib/utils";
import { StatusBadge, type ApiStatus } from "./status-badge";

/**
 * ParamRow — one parameter line inside an `ApiMethod` entry: a fixed-width
 * monospace name, its type, and a free-form description (may contain inline
 * `code`).
 */
export interface ParamRowProps {
  defaultValue?: string;
  badges?: React.ReactNode;
  name: string;
  type: string;
  description?: React.ReactNode;
  className?: string;
}

export const ParamRow = React.memo(function ParamRow({ defaultValue, badges, name, type, description, className }: ParamRowProps) {
  return (
    <div className={mergeClassName(css.paramRowLayout, className)}>
      <code dir="ltr" className={css.code}>{name}</code>
      <span dir="ltr" className={css.paramRowLabel}>{type}{defaultValue !== undefined && " = " + defaultValue}</span>{badges}
      {description ? (
        <span className={css.paramDescription}>
          {description}
        </span>
      ) : null}
    </div>
  );
});

/** Emphasize the function-name portion of a plain-string signature (up to the first `(`). */
function emphasizeSignature(signature: string | React.ReactNode) {
  if (typeof signature !== "string") return signature;
  const parenIndex = signature.indexOf("(");
  if (parenIndex === -1) return signature;
  return (
    <>
      <span className={css.emphasizeSignatureLabel}>{signature.slice(0, parenIndex)}</span>
      {signature.slice(parenIndex)}
    </>
  );
}

const anchorIcon = <Hash aria-hidden className={css.hash} />;

/**
 * ApiMethod — a single method entry in a node:-compatibility reference page
 * (mockup 2b, node:fs): a signature + status + anchor link, a description,
 * typed params (`ParamRow`), and an optional example — pass a shipped
 * `CodeBlock` as `example`.
 */
export interface ApiMethodProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "id"> {
  signature: string | React.ReactNode;
  status?: ApiStatus;
  description?: React.ReactNode;
  params?: ParamRowProps[];
  typeParameters?: React.ReactNode;
  exceptions?: React.ReactNode;
  example?: React.ReactNode;
  /** Anchor id for TOC/deep-linking; also renders a `#` link next to the signature. */
  anchorId?: string;
}

export const ApiMethod = React.memo(function ApiMethod({
  signature,
  status,
  description,
  params,
  typeParameters,
  exceptions,
  example,
  anchorId,
  className,
  ...props
}: ApiMethodProps) {
  const m = useMessages();
  const { direction } = useLocale();
  return (
    <div id={anchorId} className={mergeClassName(css.layout, className)} {...props}>
      <div className={css.layoutMb3Flex}>
        <code dir="ltr" className={css.codeFontMonoText17px}>
          {emphasizeSignature(signature)}
        </code>
        {status ? <StatusBadge status={status} size="sm" /> : null}
        {anchorId ? (
          <a
            href={`#${anchorId}`}
            aria-label={formatMessage(m.apiMethod.linkTo, { name: typeof signature === "string" ? (direction === "rtl" ? isolateText(signature) : signature) : m.apiMethod.thisMethod })}
            className={css.link}
          >
            {anchorIcon}
          </a>
        ) : null}
      </div>
      {description ? (
        <p className={css.description}>
          {description}
        </p>
      ) : null}
      {typeParameters}
      {params && params.length > 0 ? (
        <div className={css.layoutMb4Flex}>
          {params.map((param) => (
            <ParamRow key={param.name} {...param} />
          ))}
        </div>
      ) : null}
      {exceptions}
      {example ? <div className={css.layoutMaxW640px}>{example}</div> : null}
    </div>
  );
});
