import { css as classes } from './doclet-classes.js';
import { parts } from './styles.js';
import { styleMap } from 'lit/directives/style-map.js';
import { LitElement, css, html, nothing } from 'lit';
import type { CatalogLink, SignatureToken } from '@elide-dev/code-core/doclet';

export function register(registry: CustomElementRegistry, tag: string, ctor: CustomElementConstructor) {
  const existing = registry.get(tag);
  if (existing && existing !== ctor) throw new Error('Conflicting ' + tag);
  if (!existing) registry.define(tag, ctor);
}

// Preserve relative paths, including standalone file galleries. Never turn a
// declaration or report URL into executable script in the document's origin.
export function url(value?: string) {
  if (!value) return nothing;
  try {
    const parsed = new URL(value, 'https://example.invalid/');
    if (['http:', 'https:', 'file:', 'mailto:'].includes(parsed.protocol)) return value;
  } catch { /* malformed link */ }
  return nothing;
}

/** A catalog link. `current` is the href being read; the matching link is marked as the current page. */
export function link(item: CatalogLink, current?: string) {
  return html`<a href=${url(item.href)} aria-current=${item.href === current ? 'page' : nothing}>${item.label}</a>`;
}

export function signature(tokens: readonly SignatureToken[] = [], compact = false) {
  return html`<code dir="ltr" part=${parts.signature}>${tokens.map(t =>
    compact && t.hiddenInSummary ? nothing : !compact && t.href
      ? html`<a data-token=${t.kind} href=${url(t.href)}>${t.text}</a>`
      : html`<span data-token=${t.kind}>${t.text}</span>`)}</code>`;
}

export function badge(label: string, origin?: string, color?: string) {
  return html`<span part=${parts.badge} title=${origin || nothing}>
    <span style=${styleMap({ color })}>${label}</span>
    ${origin ? html`<span class=${classes.sr}> (${origin})</span>` : nothing}
  </span>`;
}

export function tone(value: string) {
  return value?.toLowerCase() === 'nullable' ? 'var(--warning-emphasis, currentColor)' : 'var(--success-emphasis, currentColor)';
}

export abstract class DocletElement extends LitElement {
  static override styles = css`
    :host { display:block; min-width:0; max-width:100%; overflow-wrap:anywhere; color:inherit; }
    :host(eld-api-kind-glyph), :host(eld-annotation-badge), :host(eld-nullness-badge),
    :host(eld-api-signature) { display:inline; }
    [part=frame] { display:inherit; }
    a { color:var(--eld-doc-link, var(--primary-emphasis, LinkText)); }
    code, pre { font-family:var(--font-mono, monospace); white-space:pre-wrap; }
    pre { max-height:20rem; overflow:auto; }
    summary,button { cursor:pointer; }
    summary,button,input { padding:.5rem; }
    section, details, [role=note] { border:1px solid var(--border, color-mix(in srgb,currentColor 24%,transparent));
      border-radius:var(--radius-md,.5rem); padding:.6rem; margin-block:.4rem; }
    [part=badge] { border:1px solid currentColor; border-radius:.4em; padding:.1em .4em; font-size:.9em; }
    h2,h3,p,dl,ul { margin-block:.6em; }
    ul,dd { padding-inline-start:1.2em; margin-inline:0; }
    dt,strong { font-weight:600; }
    iframe { width:100%; height:24rem; border:none; }
    input { width:100%; font:inherit; }
    [role=listbox] { overflow:auto; max-height:50vh; }
    [role=option] { display:block; padding:.6rem; color:inherit; text-decoration:none; }
    [role=option] code { color:var(--eld-doc-link, var(--primary-emphasis, LinkText)); }
    [role=option]:is(:hover, [aria-selected=true]) code { text-decoration:underline; text-underline-offset:.2em; }
    [aria-selected=true] { background:color-mix(in srgb,currentColor 12%,transparent); }
    small { display:block; }
    .sr { position:absolute; clip-path:inset(50%); width:1px; height:1px; overflow:hidden; }
  `;

  protected abstract content(): unknown;

  override render() {
    return html`<span part=${parts.frame} @click=${this.navigate}>${this.content()}</span>`;
  }

  protected emit(name: string, detail: object) {
    return this.dispatchEvent(new CustomEvent(name, { detail, bubbles:true, composed:true, cancelable:true }));
  }

  private navigate(event: MouseEvent) {
    const a = event.composedPath().find(node => node instanceof HTMLAnchorElement);
    if (a instanceof HTMLAnchorElement && a.hasAttribute('href') &&
        !this.emit('eld-navigate', { href: a.getAttribute('href') })) event.preventDefault();
  }
}
