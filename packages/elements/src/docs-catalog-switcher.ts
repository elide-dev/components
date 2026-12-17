import type { DocsCatalogSwitcherProps } from '@elide-dev/code-core/doclet';
import { html } from 'lit';
import { DocletElement, register, link } from './doclet.js';

export class DocsCatalogSwitcherElement extends DocletElement {
  static override properties = {
    label: { type: String },
    versions: { attribute: false },
    modules: { attribute: false },
    currentVersion: { type: String, attribute: 'current-version' },
    currentModule: { type: String, attribute: 'current-module' },
  };
  declare label: DocsCatalogSwitcherProps['label'];
  declare versions: DocsCatalogSwitcherProps['versions'];
  declare modules: DocsCatalogSwitcherProps['modules'];
  declare currentVersion: DocsCatalogSwitcherProps['currentVersion'];
  declare currentModule: DocsCatalogSwitcherProps['currentModule'];

  private key(event: KeyboardEvent) {
    const details = event.currentTarget as HTMLDetailsElement;
    const summary = details.querySelector('summary')!;
    const links = Array.from(this.querySelectorAll<HTMLAnchorElement>('a[href]'));
    if (!links.length) links.push(...details.querySelectorAll<HTMLAnchorElement>('a[href]'));
    if (event.key === 'Escape') {
      details.open = false;
      summary.focus();
    } else if (links.length && ['ArrowDown','ArrowUp','Home','End'].includes(event.key)) {
      details.open = true;
      const i = links.indexOf(event.target as HTMLAnchorElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? links.length-1 :
        event.key === 'ArrowDown' ? i+1 : i <= 0 ? links.length-1 : i-1;
      links[next % links.length]!.focus();
    } else return;
    event.preventDefault();
  }

  content() {
    return html`<details @keydown=${this.key}><summary>${this.label || 'Catalog'}</summary>
      <nav aria-label=${this.label || 'Catalog'}><slot>${([[this.versions, this.currentVersion], [this.modules, this.currentModule]] as const).map(([items, current]) =>
        html`<ul>${items?.map(item => html`<li>${link(item, current)}</li>`)}</ul>`)}</slot></nav></details>`;
  }
}

export function defineDocsCatalogSwitcher(registry: CustomElementRegistry = customElements) {
  register(registry, 'eld-docs-catalog-switcher', DocsCatalogSwitcherElement);
}

declare global {
  interface HTMLElementTagNameMap { 'eld-docs-catalog-switcher': DocsCatalogSwitcherElement }
}
