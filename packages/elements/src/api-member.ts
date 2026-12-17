import { parts } from './styles.js';
import type { ApiMemberProps, SignatureToken } from '@elide-dev/code-core/doclet';
import { html } from 'lit';
import { DocletElement, register, signature, link, badge, tone } from './doclet.js';

export class ApiMemberElement extends DocletElement {
  static override properties = {
    anchor: { type: String },
    tokens: { attribute: false },
    description: { type: String },
    annotations: { attribute: false },
    facts: { attribute: false },
    notes: { attribute: false },
    source: { attribute: false },
    defaultOpen: { type: Boolean, attribute: 'default-open' },
    deprecation: { attribute: false },
    since: { type: String },
    seeAlso: { attribute: false },
    bordered: { type: Boolean, reflect: true },
    language: { type: String },
    upstream: { attribute: false },
    typeLinks: { attribute: false },
  };
  declare anchor: ApiMemberProps['anchor'];
  declare tokens: ApiMemberProps['tokens'];
  declare description: ApiMemberProps['description'];
  declare annotations: ApiMemberProps['annotations'];
  declare facts: ApiMemberProps['facts'];
  declare notes: ApiMemberProps['notes'];
  declare source: ApiMemberProps['source'];
  declare defaultOpen: ApiMemberProps['defaultOpen'];
  declare deprecation: ApiMemberProps['deprecation'];
  declare since: ApiMemberProps['since'];
  declare seeAlso: ApiMemberProps['seeAlso'];
  declare bordered: ApiMemberProps['bordered'];
  declare language: ApiMemberProps['language'];
  declare upstream: ApiMemberProps['upstream'];
  declare typeLinks: ApiMemberProps['typeLinks'];

  /** Signature tokens with type names linked through `typeLinks` where the producer gave no address. */
  private linked() {
    const links = this.typeLinks;
    if (!links || !this.tokens) return this.tokens;
    return this.tokens.map((t): SignatureToken => {
      const href = t.kind === 'type' && !t.href ? links[t.text.trim()] : undefined;
      return href ? { ...t, href } : t;
    });
  }

  private reveal = () => {
    const details = this.shadowRoot?.querySelector('details');
    if (!details || !this.id) return;
    const fragment = this.ownerDocument.location.hash.slice(1);
    try {
      if (decodeURIComponent(fragment) !== this.id) return;
    } catch { return; }
    details.open = true;
    this.scrollIntoView({ block: 'nearest' });
  };

  override connectedCallback() {
    super.connectedCallback();
    this.ownerDocument.defaultView?.addEventListener('hashchange', this.reveal);
    this.reveal();
  }

  override disconnectedCallback() {
    this.ownerDocument.defaultView?.removeEventListener('hashchange', this.reveal);
    super.disconnectedCallback();
  }

  override updated() {
    if (this.anchor) this.id = this.anchor;
    this.reveal();
  }

  private async copy() {
    const text = this.tokens?.map(t => t.text).join('') ?? this.querySelector('code')?.textContent ?? this.textContent?.trim() ?? '';
    const status = this.shadowRoot!.querySelector('[role=status]')!;
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = 'Copied';
    } catch {
      status.textContent = 'Copy unavailable';
    }
  }

  content() {
    const anchor = this.anchor || this.id;
    const tokens = this.linked();
    return html`<details part=${parts.member} ?open=${this.defaultOpen} data-language=${this.language ?? ''}>
      <summary><slot name="summary">${tokens?.length ? signature(tokens, true) : anchor}</slot></summary>
      <slot>${signature(tokens)}
        ${this.description && html`<p>${this.description}</p>`}
      </slot>
      <div>
        ${anchor && html`<a href=${'#' + encodeURIComponent(anchor)} aria-label=${anchor}>#</a>`}
        ${this.annotations?.map(a => badge(a.label, a.origin, a.color))}
        ${this.upstream && link(this.upstream)}
        ${this.source && link(this.source)}
        ${this.since && html`<span>${this.since}</span>`}
        <button type="button" @click=${this.copy}>Copy</button> <span role="status"></span>
      </div>
      <dl>${this.facts?.map(f => html`<dt>${f.label} <code>${f.name}</code>
        ${f.nullness && badge(f.nullness, f.source, tone(f.nullness))}</dt><dd>${f.value}</dd>`)}</dl>
      ${this.deprecation && html`<aside role="note" data-kind="deprecated"><strong>${this.deprecation.title}</strong>
        ${this.deprecation.since && html`<span>${this.deprecation.since} · </span>`}${this.deprecation.text}</aside>`}
      ${this.notes?.map(n => html`<aside role="note" data-kind=${n.kind ?? ''}><strong>${n.title}</strong> ${n.text}</aside>`)}
      ${this.seeAlso?.links.length ? html`<p><strong>${this.seeAlso.label}</strong> ${this.seeAlso.links.map((l, i) =>
        html`${i ? ', ' : ''}${link(l)}${l.description ? html` ${l.description}` : ''}`)}</p>` : ''}
    </details>`;
  }
}

export function defineApiMember(registry: CustomElementRegistry = customElements) {
  register(registry, 'eld-api-member', ApiMemberElement);
}

declare global {
  interface HTMLElementTagNameMap { 'eld-api-member': ApiMemberElement }
}
