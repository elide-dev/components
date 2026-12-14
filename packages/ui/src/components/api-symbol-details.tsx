import { ApiSignature, AnnotationBadge, type ApiSignatureProps } from "./doclet";
import { useId, useRef, useState } from "react";
import { useMessages } from "../i18n/context";
import { control, linkStyle, panel } from "../lib/explorer";
import { cn } from "../lib/utils";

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

/** Both preview and expanded forms refer to the very same versioned overload. */
export function ApiSymbolDetails({ symbol, previewLabel, className }: ApiSymbolDetailsProps) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const anchor = useRef<HTMLAnchorElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const { common } = useMessages();
  const visible = !previewLabel || open || pinned;
  function dismiss() {
    setOpen(false);
    setPinned(false);
  }
  return (
    <div className={cn(panel, className)}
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
      <div className="flex flex-wrap items-center gap-2">
        {symbol.href ? (
          <a ref={anchor} href={symbol.href} className={cn(linkStyle, "min-w-0 font-mono font-semibold")}
            onFocus={() => setOpen(true)} onMouseEnter={() => setOpen(true)}><bdi>{symbol.signature}</bdi></a>
        ) : <bdi className="font-mono font-semibold">{symbol.signature}</bdi>}
        {previewLabel && <button type="button" className={cn(control, "ms-auto")} ref={trigger}
          aria-expanded={visible} aria-controls={id} onClick={() => {
            if (visible) dismiss();
            else setPinned(true);
          }}>{visible ? common.close : previewLabel}</button>}
      </div>
      <div id={id} hidden={!visible}>
        <div className="grid gap-2 text-xs">
          <p className="text-muted-foreground"><bdi>{symbol.module}</bdi> · <bdi>{symbol.revision}</bdi> · <bdi>{symbol.owner}</bdi></p>
          <code dir="ltr" className="rounded-md bg-muted p-3 whitespace-pre-wrap">{symbol.richSignature ? <ApiSignature {...symbol.richSignature} /> : symbol.declaration ?? symbol.signature}</code>
          {symbol.annotations?.map(annotation => <p key={JSON.stringify(annotation)}>
            <AnnotationBadge label={annotation.name} origin={annotation.origin} />{annotation.origin && <> · <bdi>{annotation.origin}</bdi></>}
          </p>)}
          {symbol.contracts?.map(text => <p key={text}>{text}</p>)}
          {symbol.callers?.map(caller => <a className={linkStyle} key={caller.href} href={caller.href}>{caller.label}</a>)}
          {symbol.markdownHref && <a className={linkStyle} href={symbol.markdownHref}>{symbol.markdownHref.split("#")[0].split("/").at(-1)}</a>}
        </div>
      </div>
    </div>
  );
}
