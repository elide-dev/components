import type { ApiSignatureProps } from '@elide-dev/code-core/doclet';
import { html } from 'lit';
import { DocletElement, register, signature } from './doclet.js';

export class ApiSignatureElement extends DocletElement {
  static override properties = {
    tokens: { attribute: false },
    compact: { type: Boolean },
  };
  declare tokens: ApiSignatureProps['tokens'];
  declare compact: ApiSignatureProps['compact'];

  content() {
    return html`<slot>${signature(this.tokens, this.compact)}</slot>`;
  }
}

export function defineApiSignature(registry: CustomElementRegistry = customElements) {
  register(registry, 'eld-api-signature', ApiSignatureElement);
}

declare global {
  interface HTMLElementTagNameMap { 'eld-api-signature': ApiSignatureElement }
}
