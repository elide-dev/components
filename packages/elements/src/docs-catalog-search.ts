import { parts } from './styles.js';
import { search, type Entry } from '@elide-dev/code-core/doclet-search';
import { nothing } from 'lit';
import type { DocsCatalogSearchProps } from '@elide-dev/code-core/doclet';
import { html } from 'lit';
import { DocletElement, register, url } from './doclet.js';

export class DocsCatalogSearchElement extends DocletElement {
  static override properties = {
    label: { type: String },
    empty: { type: String },
    placeholder: { type: String },
    shortcut: { type: Boolean },
    entries: { attribute: false },
  };
  declare label: DocsCatalogSearchProps['label'];
  declare empty: DocsCatalogSearchProps['empty'];
  declare placeholder: DocsCatalogSearchProps['placeholder'];
  declare shortcut: DocsCatalogSearchProps['shortcut'];
  declare entries: DocsCatalogSearchProps['entries'];

  private index: Entry[] = [];
  private results: Entry[] = [];
  private cursor = 0;
  private query = '';
  private previous: HTMLElement | undefined;

  private shortcutKey = (event: KeyboardEvent) => {
    if (!this.shortcut || event.key !== '/' || event.defaultPrevented || event.ctrlKey ||
        event.altKey || event.metaKey || event.isComposing) return;
    const target = event.composedPath()[0];
    if (target instanceof HTMLElement && (target.matches('input, textarea, select') || target.isContentEditable)) return;
    try { if (localStorage.getItem('apidocs-keys') === 'off') return; } catch { /* file URLs */ }
    event.preventDefault();
    this.previous = this.ownerDocument.activeElement as HTMLElement;
    this.shadowRoot?.querySelector('input')?.focus();
  };

  override connectedCallback() {
    super.connectedCallback();
    this.ownerDocument.addEventListener('keydown', this.shortcutKey);
  }

  override disconnectedCallback() {
    this.ownerDocument.removeEventListener('keydown', this.shortcutKey);
    this.previous = undefined;
    this.filter('');
    super.disconnectedCallback();
  }

  override willUpdate(changes: Map<PropertyKey, unknown>) {
    if (changes.has('entries')) {
      this.index = (this.entries ?? []).map(e => [e.label, e.kind, e.href,
        [e.module, e.owner].filter(Boolean).join(' · '), e.summary ?? '', e.details]);
      this.filter(this.query);
    }
  }

  private filter(query: string) {
    this.query = query.trim();
    this.results = search(this.index, this.query);
    this.cursor = 0;
    this.requestUpdate();
  }

  private key(event: KeyboardEvent) {
    if (event.isComposing) return;
    const input = event.target as HTMLInputElement;
    const count = this.results.length;
    const active = () => this.shadowRoot!.querySelectorAll('a')[this.cursor];
    if (event.key === 'Escape') {
      event.preventDefault();
      input.value = '';
      this.filter('');
      this.previous?.focus();
      this.previous = undefined;
    } else if (count && event.key === 'Enter') {
      event.preventDefault();
      active()?.click();
    } else if (count && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      this.cursor = (this.cursor + count + (event.key === 'ArrowDown' ? 1 : -1)) % count;
      this.requestUpdate();
      active()?.scrollIntoView({ block: 'nearest' });
    }
  }

  content() {
    const label = this.label || 'Search';
    return html`<div role="search"><input part=${parts.input} type="search" role="combobox" aria-label=${label}
      placeholder=${this.placeholder || label} autocomplete="off" aria-autocomplete="list"
      aria-controls="results" aria-expanded=${String(!!this.query)}
      aria-activedescendant=${this.results.length ? 'row-' + this.cursor : nothing}
      @input=${(e: Event) => this.filter((e.target as HTMLInputElement).value)}
      @focus=${(e: FocusEvent) => this.filter((e.target as HTMLInputElement).value)}
      @blur=${() => { this.previous = undefined; this.filter(''); }}
      @keydown=${this.key}>
      <div id="results" part=${parts.results} role="listbox" aria-label=${label} ?hidden=${!this.query}>
        ${this.results.map(([name, kind, href, owner, summary, details], i) =>
          html`<a href=${url(href)} role="option" tabindex="-1" id=${'row-' + i}
            aria-selected=${String(i === this.cursor)}
            @mousedown=${(e: MouseEvent) => e.preventDefault()}
            @click=${() => this.shadowRoot?.querySelector('input')?.blur()}>
            <code>${name}</code> ${kind}<small>${owner} ${summary}</small>
            ${details && i === this.cursor ? html`<pre>${details}</pre>` : null}</a>`)}
      </div>
      ${this.query && !this.results.length ? html`<div role="status">${this.empty}</div>` : null}
      <slot></slot></div>`;
  }
}

export function defineDocsCatalogSearch(registry: CustomElementRegistry = customElements) {
  register(registry, 'eld-docs-catalog-search', DocsCatalogSearchElement);
}

declare global {
  interface HTMLElementTagNameMap { 'eld-docs-catalog-search': DocsCatalogSearchElement }
}
