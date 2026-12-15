import { apiSymbolDetailsClasses as css } from "../lib/styles/api-symbol-details";
import { ApiSignature, AnnotationBadge, type ApiSignatureProps } from "./doclet";
import { memo, useId, useRef, useState } from "react";
import { useMessages } from "../i18n/context";
import { control, linkStyle, panel } from "../lib/explorer-styles";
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
    <div className={mergeClassName(panel, className)}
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
      <div className={css.layout}>
        {symbol.href ? (
          <a ref={anchor} href={symbol.href} className={linkClass}
            onFocus={previewLabel ? reveal : undefined} onMouseEnter={previewLabel ? reveal : undefined}><bdi>{symbol.signature}</bdi></a>
        ) : <bdi className={css.bdi}>{symbol.signature}</bdi>}
        {previewLabel && <button type="button" className={buttonClass} ref={trigger}
          aria-expanded={visible} aria-controls={id} onClick={() => {
            if (visible) dismiss();
            else setPinned(true);
          }}>{visible ? common.close : previewLabel}</button>}
      </div>
      <div id={id} hidden={!visible}>
        <Declaration symbol={symbol} />
      </div>
    </div>
  );
}

// Keep the declaration in the document while a preview is collapsed. Opening
// or pinning it only changes the container and trigger.
const Declaration = memo(function Declaration({ symbol }: { symbol: ApiSymbol }) {
  return (
    <div className={css.layoutGridGap2}>
      <p className={css.textMutedForeground}><bdi>{symbol.module}</bdi> · <bdi>{symbol.revision}</bdi> · <bdi>{symbol.owner}</bdi></p>
      <code dir="ltr" className={css.code}>{symbol.richSignature ? <ApiSignature {...symbol.richSignature} /> : symbol.declaration ?? symbol.signature}</code>
      {symbol.annotations?.map(annotation => <p key={JSON.stringify(annotation)}>
        <AnnotationBadge label={annotation.name} origin={annotation.origin} />{annotation.origin && <> · <bdi>{annotation.origin}</bdi></>}
      </p>)}
      {symbol.contracts?.map(text => <p key={text}>{text}</p>)}
      {symbol.callers?.map(caller => <a className={linkStyle} key={caller.href} href={caller.href}>{caller.label}</a>)}
      {symbol.markdownHref && <a className={linkStyle} href={symbol.markdownHref}>{symbol.markdownHref.split("#")[0]!.split("/").at(-1)}</a>}
    </div>
  );
});
