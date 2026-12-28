import { html } from 'lit';
import { register } from './doclet.js';
import { NumberReading } from './number-reading.js';
import { parts } from './styles.js';

export class NumberCardElement extends NumberReading {
  static override properties = {
    ...NumberReading.properties,
    label: { type: String },
  };
  declare label: string;

  override render() {
    return html`<dl part=${parts.frame}><dt><bdi>${this.label}</bdi></dt><dd>${this.reading()}</dd></dl>`;
  }
}

export function defineNumberCard(registry: CustomElementRegistry = customElements) {
  register(registry, 'eld-number-card', NumberCardElement);
}

declare global {
  interface HTMLElementTagNameMap { 'eld-number-card': NumberCardElement }
}
