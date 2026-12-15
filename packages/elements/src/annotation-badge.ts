import type { AnnotationBadgeProps } from '@elide-dev/code-core/doclet';
import { html } from 'lit';
import { DocletElement, register, badge } from './doclet.js';

export class AnnotationBadgeElement extends DocletElement {
  static override properties = {
    label: { type: String },
    origin: { type: String },
    color: { type: String },
  };
  declare label: AnnotationBadgeProps['label'];
  declare origin: AnnotationBadgeProps['origin'];
  declare color: AnnotationBadgeProps['color'];

  content() {
    return html`<slot>${badge(this.label, this.origin, this.color)}</slot>`;
  }
}

export function defineAnnotationBadge(registry: CustomElementRegistry = customElements) {
  register(registry, 'eld-annotation-badge', AnnotationBadgeElement);
}

declare global {
  interface HTMLElementTagNameMap { 'eld-annotation-badge': AnnotationBadgeElement }
}
