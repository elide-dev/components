import { apiMethodClasses as css } from "../lib/styles/api-method";
import { useLocale } from "../i18n/locale-context";
import { formatMessage, isolateText } from "../i18n/format";
import { useMessages } from "../i18n/context";
import * as React from "react";
import { mergeClassName } from "../lib/utils";
import { StatusBadge, type ApiStatus } from "./status-badge";
import { declarationTokens } from "../lib/declaration";
import { ApiMemberView, type ApiMemberProps, type ApiSignatureProps } from "./doclet";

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
      {/* Type and its marks are one cell, so a list of parameters keeps three aligned columns. */}
      <span className={css.paramType}><span dir="ltr" className={css.paramRowLabel}>{type}{defaultValue !== undefined && " = " + defaultValue}</span>{badges}</span>
      {description ? (
        <span className={css.paramDescription}>
          {description}
        </span>
      ) : null}
    </div>
  );
});

/**
 * ApiMethod — one function in a compatibility reference page, such as a Node.js
 * or Python standard library API as this runtime provides it. It is the same
 * view as a documented member: the declaration is the heading, types are
 * colored and linked to their upstream reference, and parameters, the return
 * value, notes, deprecation and references share one labeled grid. The support
 * status leads the tags row and the row collapses to the name and its parameters.
 *
 * Pass a plain `signature` and it is read into tokens; pass `tokens` for full
 * control. Pass a shipped `CodeBlock` as `example`.
 */
export interface ApiMethodProps extends Omit<React.HTMLAttributes<HTMLElement>, "id"> {
  signature: string | React.ReactNode;
  /** The declaration as tokens, when the producer has them. Otherwise a plain `signature` is read. */
  tokens?: ApiSignatureProps["tokens"];
  status?: ApiStatus;
  description?: React.ReactNode;
  params?: ParamRowProps[];
  /** What the call gives back. */
  returns?: { type?: string | undefined; description?: React.ReactNode } | undefined;
  typeParameters?: React.ReactNode;
  exceptions?: React.ReactNode;
  example?: React.ReactNode;
  /** Anchor id for TOC/deep-linking; also renders a `#` link next to the signature. */
  anchorId?: string;
  /** The API's language family. Chooses the standard reference its well-known types link to. */
  language?: ApiMemberProps["language"];
  /** Where the function lives, e.g. `fs/promises`. Shown before the name when open; a collapsed row leaves it to the page heading. */
  module?: string;
  notes?: ApiMemberProps["notes"];
  deprecation?: ApiMemberProps["deprecation"];
  /** Shown as supplied, e.g. "Added in v10.0.0". */
  since?: string;
  seeAlso?: ApiMemberProps["seeAlso"];
  source?: ApiMemberProps["source"];
  /** The reference this API follows, e.g. its Node.js or Python documentation page. */
  upstream?: ApiMemberProps["upstream"];
  /** Type name to documentation address, for types the language's standard reference does not cover. */
  typeLinks?: ApiMemberProps["typeLinks"];
  /** Open by default, as a reference page reads top to bottom. */
  defaultOpen?: boolean;
  /** Framed by default. */
  bordered?: boolean;
}

const none: never[] = [];

export const ApiMethod = React.memo(function ApiMethod({
  signature, tokens, status, description, params, returns, typeParameters, exceptions, example, anchorId,
  language, module, notes, deprecation, since, seeAlso, source, upstream, typeLinks, defaultOpen = true, bordered = true,
  className, ...props
}: ApiMethodProps) {
  const m = useMessages();
  const { direction } = useLocale();
  const plain = typeof signature === "string" ? signature : undefined;
  const read = React.useMemo(() => tokens ?? (plain === undefined ? none : declarationTokens(plain, module)), [tokens, plain, module]);
  const facts = React.useMemo(() => [
    ...(params ?? none).map(param => ({
      label: m.apiMethod.parameters, name: param.name, type: param.type, defaultValue: param.defaultValue,
      value: param.description, badges: param.badges,
    })),
    ...(returns ? [{ label: m.apiMethod.returns, type: returns.type, value: returns.description }] : none),
  ], [params, returns, m]);
  return (
    <ApiMemberView {...props} className={className} defaultOpen={defaultOpen} bordered={bordered}
      anchor={anchorId}
      anchorLabel={formatMessage(m.apiMethod.linkTo, { name: plain === undefined ? m.apiMethod.thisMethod : direction === "rtl" ? isolateText(plain) : plain })}
      tokens={read} heading={tokens || plain !== undefined ? undefined : signature}
      tags={status ? <StatusBadge status={status} /> : undefined}
      description={description} annotations={none} facts={facts}
      notes={notes} deprecation={deprecation} since={since} seeAlso={seeAlso} source={source} upstream={upstream}
      language={language} typeLinks={typeLinks}>
      {typeParameters}
      {exceptions}
      {example ? <div className={css.layoutMaxW640px}>{example}</div> : null}
    </ApiMemberView>
  );
});
