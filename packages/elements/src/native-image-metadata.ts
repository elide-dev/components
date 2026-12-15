import type { NativeImageMetadataProps } from '@elide-dev/code-core/doclet';
import { html } from 'lit';
import { DocletElement, register, link } from './doclet.js';

export class NativeImageMetadataElement extends DocletElement {
  static override properties = {
    name: { type: String },
    artifact: { attribute: false },
    properties: { attribute: false },
    entries: { attribute: false },
  };
  declare name: NativeImageMetadataProps['name'];
  declare artifact: NativeImageMetadataProps['artifact'];
  declare properties: NativeImageMetadataProps['properties'];
  declare entries: NativeImageMetadataProps['entries'];

  content() {
    const groups = new Map<string, NativeImageMetadataProps['entries'][number][]>();
    for (const item of this.entries ?? []) {
      if (!groups.has(item.category)) groups.set(item.category, []);
      groups.get(item.category)!.push(item);
    }
    return html`<section><slot><h2>${this.name}</h2></slot>${this.artifact && link(this.artifact)}
      <dl>${Object.entries(this.properties ?? {}).map(([k,v]) => html`<dt>${k}</dt><dd><code>${v}</code></dd>`)}</dl>
      ${Array.from(groups, ([category, items]) => html`<h3>${category} (${items.length})</h3>
        <ul>${items.map(item => {
          const label = item.href ? link({label:item.name, href:item.href}) : item.name;
          return html`<li>${item.details ? html`<details><summary>${item.name}</summary>
            ${item.href && label}<pre tabindex="0">${item.details}</pre></details>` : label}</li>`;
        })}</ul>`)}
    </section>`;
  }
}

export function defineNativeImageMetadata(registry: CustomElementRegistry = customElements) {
  register(registry, 'eld-native-image-metadata', NativeImageMetadataElement);
}

declare global {
  interface HTMLElementTagNameMap { 'eld-native-image-metadata': NativeImageMetadataElement }
}
