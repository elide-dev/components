import { html } from 'lit';
import { register } from './doclet.js';
import { NumberReading } from './number-reading.js';
import { parts } from './styles.js';

export class SummaryNumberElement extends NumberReading {
  static override properties = {
    ...NumberReading.properties,
    embedded: { type: Boolean },
  };
  declare embedded?: boolean;

  override render() {
    return html`<span part=${parts.frame}>${this.reading(this.embedded)}</span>`;
  }
}

export function defineSummaryNumber(registry: CustomElementRegistry = customElements) {
  register(registry, 'eld-summary-number', SummaryNumberElement);
}

declare global {
  interface HTMLElementTagNameMap { 'eld-summary-number': SummaryNumberElement }
}
