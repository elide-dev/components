import type { NullnessBadgeProps } from '@elide-dev/code-core/doclet';
import { html } from 'lit';
import { DocletElement, register, badge, tone } from './doclet.js';

export class NullnessBadgeElement extends DocletElement {
  static override properties = {
    nullness: { type: String },
    source: { type: String },
  };
  declare nullness: NullnessBadgeProps['nullness'];
  declare source: NullnessBadgeProps['source'];

  content() {
    return html`<slot>${badge(this.nullness, this.source, tone(this.nullness))}</slot>`;
  }
}

export function defineNullnessBadge(registry: CustomElementRegistry = customElements) {
  register(registry, 'eld-nullness-badge', NullnessBadgeElement);
}

declare global {
  interface HTMLElementTagNameMap { 'eld-nullness-badge': NullnessBadgeElement }
}
