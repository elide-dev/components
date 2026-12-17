import { apiSymbolDetailsClasses as css } from "../lib/styles/api-symbol-details";
import { docletClasses as doc } from "../lib/styles/doclet";
import { declarationTokens } from "../lib/declaration";
import { ApiMemberBody, type ApiSignatureProps } from "./doclet";
import { memo, useId, useRef, useState } from "react";
import { Link2 } from "../lib/icons";
import { useMessages } from "../i18n/context";
import { control, linkStyle } from "../lib/explorer-styles";
import { mergeClassName } from "../lib/utils";

export interface ApiSymbol {
  /** Producer key for one overload. Retain across versions only for a confirmed match. */
  id: string;
  module: string;
  revision: string;
  owner: string;
  kind: string;
  signature: string;
  declaration?: string;
  richSignature?: ApiSignatureProps;
  /** Preserve the producer's exact relative path and overload fragment. */
  href?: string;
  markdownHref?: string;
  annotations?: readonly { name: string; origin?: string }[];
  contracts?: readonly string[];
  callers?: readonly { label: string; href: string }[];
  references?: number;
  deprecated?: boolean;
}

export interface ApiSymbolDetailsProps {
  symbol: ApiSymbol;
  /** Omit for an always-visible declaration. Supply a localized preview action for a compact link. */
  previewLabel?: string;
  className?: string;
}

const linkClass = linkStyle + " " + css.link;
const buttonClass = control + " " + css.msAuto;

/** Both preview and expanded forms refer to the very same versioned overload. */
export function ApiSymbolDetails({ symbol, previewLabel, className }: ApiSymbolDetailsProps) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const anchor = useRef<HTMLAnchorElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const { common } = useMessages();
  const visible = !previewLabel || open || pinned;
  function reveal() { setOpen(true); }
  function dismiss() {
    setOpen(false);
    setPinned(false);
  }
  return (
    // The same frame and body as a documented member, so a symbol reads the same wherever it is shown.
    <div className={mergeClassName(doc.docMember, className)} data-bordered data-plain data-deprecated={symbol.deprecated ? "" : undefined}
      onMouseLeave={event => { if (!event.currentTarget.contains(document.activeElement)) setOpen(false); }}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) dismiss(); }}
      onKeyDown={event => {
        if (previewLabel && visible && event.key === "Escape") {
          event.stopPropagation();
          if (pinned || !anchor.current) trigger.current?.focus();
          else anchor.current.focus();
          dismiss();
        }
      }}>
      {previewLabel && <div className={css.layout}>
        {symbol.href ? (
          <a ref={anchor} href={symbol.href} className={linkClass} onFocus={reveal} onMouseEnter={reveal}><bdi>{symbol.signature}</bdi></a>
        ) : <bdi className={css.bdi}>{symbol.signature}</bdi>}
        <button type="button" className={buttonClass} ref={trigger}
          aria-expanded={visible} aria-controls={id} onClick={() => {
            if (visible) dismiss();
            else setPinned(true);
          }}>{visible ? common.close : previewLabel}</button>
      </div>}
      <div id={id} hidden={!visible}>
        <Declaration symbol={symbol} linked={!previewLabel} />
      </div>
    </div>
  );
}

// Keep the declaration in the document while a preview is collapsed. Opening
// or pinning it only changes the container and trigger.
const Declaration = memo(function Declaration({ symbol, linked }: { symbol: ApiSymbol; linked: boolean }) {
  const { apiSymbol: m } = useMessages();
  const file = symbol.markdownHref?.split("#")[0]!.split("/").at(-1);
  const links = [...(symbol.callers ?? []), ...(symbol.markdownHref && file ? [{ label: file, href: symbol.markdownHref }] : [])];
  return <ApiMemberBody
    tokens={symbol.richSignature?.tokens ?? declarationTokens(symbol.declaration ?? symbol.signature)}
    // Standing alone, the symbol's own page is one of the heading's buttons. In a preview the row above is that link.
    actions={linked && symbol.href && <a className={doc.apiMemberAnchor} href={symbol.href} title={symbol.signature}>
      <Link2 aria-hidden size={12} /><bdi className={doc.srOnly}>{symbol.signature}</bdi>
    </a>}
    annotations={[]}
    facts={[
      // Where it lives and which build this is are one statement, so they share a row.
      { label: m.declaredIn, type: symbol.owner, value: `\`${symbol.module}\` · ${symbol.revision}` },
      ...(symbol.annotations ?? []).map(a => ({ label: m.annotations, name: a.name, ...(a.origin && { type: a.origin }), value: "" })),
      ...(symbol.contracts ?? []).map(text => ({ label: m.contracts, value: text })),
    ]}
    seeAlso={links.length ? { label: m.seeAlso, links } : undefined}
  />;
});
