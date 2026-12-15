import { parts } from './styles.js';
import { LitElement, css, html, nothing } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import type { CodeLine, CodeToken } from '@elide-dev/code-core/code-model';

function run({ text, style = {} }: CodeToken) {
  return html`<span class=${style.className ?? nothing} style=${styleMap({
    color: style.color, backgroundColor: style.background,
    fontWeight: style.bold ? 'bold' : undefined,
    fontStyle: style.italic ? 'italic' : undefined,
    textDecoration: style.underline ? 'underline' : undefined,
    opacity: style.dim ? '0.75' : undefined,
    visibility: style.hidden ? 'hidden' : undefined,
  })}>${text}</span>`;
}

export class CodeBlockElement extends LitElement {
  static override properties = {
    label: { type: String },
    source: { type: String },
    lines: { attribute: false },
  };
  declare label: string;
  declare source?: string;
  declare lines?: readonly CodeLine[] | undefined;
  constructor() {
    super();
    this.label = 'Code';
  }

  static override styles = css`
    :host { display:block; min-width:0 }
    section { border:1px solid var(--code-border,#444); border-radius:12px; padding:1rem;
      color:var(--code-syntax-default,#fafafa); background:var(--code-background,#18181b) }
    pre { overflow:auto; margin:0; white-space:pre; font:14px/1.55 var(--eld-font-mono,monospace) }
    code { font:inherit }
    button { margin-block-start:.75rem; margin-inline-end:.5rem; padding:.375rem .75rem;
      border:1px solid currentColor; border-radius:6px; background:none; color:inherit }
    .tk-comment { color:var(--code-syntax-comment); font-style:italic }
    .tk-keyword,.sh-keyword,.sh-builtin { color:var(--code-syntax-keyword) }
    .tk-function,.sh-command,.sh-subcommand { color:var(--code-syntax-function) }
    .tk-string,.sh-string { color:var(--code-syntax-string) }
    .tk-number { color:var(--code-syntax-number) }
    .tk-type,.sh-variable { color:var(--code-syntax-type) }
    .tk-param,.sh-flag { color:var(--code-syntax-param) }
    .tk-italic { font-style:italic }
    .tk-bold { font-weight:bold }
    .tk-underline { text-decoration:underline }
  `;

  protected content() {
    return this.lines?.map((line, i) => html`${i ? '\n' : ''}${line.tokens.map(run)}`)
      ?? this.source ?? html`<slot></slot>`;
  }
  protected controls(): unknown { return nothing; }
  override render() {
    return html`<section part=${parts.frame} aria-label=${this.label}>
      <pre dir="ltr" part=${parts.body} tabindex="0"><code>${this.content()}</code></pre>
      ${this.controls()}
    </section>`;
  }
}

export function defineElement(registry: CustomElementRegistry, tag: string, ctor: CustomElementConstructor) {
  const existing = registry.get(tag);
  if (existing && existing !== ctor) throw new Error('Conflicting ' + tag);
  if (!existing) registry.define(tag, ctor);
}

export function defineCodeBlock(registry: CustomElementRegistry = customElements) {
  defineElement(registry, 'eld-code-block', CodeBlockElement);
}

declare global {
  interface HTMLElementTagNameMap { 'eld-code-block': CodeBlockElement }
}
