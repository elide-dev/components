import type { JvmModuleDescriptorProps } from '@elide-dev/code-core/doclet';
import { html } from 'lit';
import { DocletElement, register } from './doclet.js';

export class JvmModuleDescriptorElement extends DocletElement {
  static override properties = {
    name: { type: String },
    version: { type: String },
    release: { type: Number },
    open: { type: Boolean },
    mainClass: { type: String, attribute: 'main-class' },
    requires: { attribute: false },
    exports: { attribute: false },
    opens: { attribute: false },
    uses: { attribute: false },
    provides: { attribute: false },
  };
  declare name: JvmModuleDescriptorProps['name'];
  declare version: JvmModuleDescriptorProps['version'];
  declare release: JvmModuleDescriptorProps['release'];
  declare open: JvmModuleDescriptorProps['open'];
  declare mainClass: JvmModuleDescriptorProps['mainClass'];
  declare requires: JvmModuleDescriptorProps['requires'];
  declare exports: JvmModuleDescriptorProps['exports'];
  declare opens: JvmModuleDescriptorProps['opens'];
  declare uses: JvmModuleDescriptorProps['uses'];
  declare provides: JvmModuleDescriptorProps['provides'];

  content() {
    return html`<slot>${moduleDetails(this)}</slot>`;
  }
}

export function defineJvmModuleDescriptor(registry: CustomElementRegistry = customElements) {
  register(registry, 'eld-jvm-module-descriptor', JvmModuleDescriptorElement);
}

declare global {
  interface HTMLElementTagNameMap { 'eld-jvm-module-descriptor': JvmModuleDescriptorElement }
}

export function moduleDetails(m: JvmModuleDescriptorProps) {
  const keys = ['requires', 'exports', 'opens', 'uses', 'provides'] as const;
  return html`<details><summary><code>${m.open ? 'open module ' : ''}${m.name}${m.version && '@' + m.version}
    ${m.release && ' · Java ' + m.release}</code></summary>
    ${m.mainClass && html`<p>Main-Class: ${m.mainClass}</p>`}
    <dl>${keys.map(k => m[k]?.length ? html`<dt>${k}</dt><dd><ul>
      ${m[k].map(s => html`<li><code>${s}</code></li>`)}</ul></dd>` : null)}</dl>
  </details>`;
}
