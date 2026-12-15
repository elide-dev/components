import { parts } from './styles.js';
import { kindGlyph } from '@elide-dev/code-core/doclet';
import type { ApiKindGlyphProps } from '@elide-dev/code-core/doclet';
import { html } from 'lit';
import { DocletElement, register } from './doclet.js';

export class ApiKindGlyphElement extends DocletElement {
  static override properties = {
    kind: { type: String },
  };
  declare kind: ApiKindGlyphProps['kind'];
  content() {
    const { key, glyph, tone } = kindGlyph(this.kind ?? '');
    return html`<slot><span part=${parts.glyph} role="img" aria-label=${this.kind}
      style="color:var(--${tone}-emphasis,currentColor)">${key === 'exception' ? '⚡' : glyph}</span></slot>`;
  }
}

export function defineApiKindGlyph(registry: CustomElementRegistry = customElements) {
  register(registry, 'eld-api-kind-glyph', ApiKindGlyphElement);
}

declare global {
  interface HTMLElementTagNameMap { 'eld-api-kind-glyph': ApiKindGlyphElement }
}
