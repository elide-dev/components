import { renderAnsi } from '@elide-dev/code-core/vt';
import { CodeBlockElement, defineElement } from './code-block.js';

export class TerminalElement extends CodeBlockElement {
  constructor() {
    super();
    this.label = 'Terminal';
  }
  protected override willUpdate(changes: Map<PropertyKey, unknown>) {
    if (changes.has('source')) this.lines = this.source === undefined ? undefined : renderAnsi(this.source);
  }
}
export function defineTerminal(registry: CustomElementRegistry = customElements) {
  defineElement(registry, 'eld-terminal', TerminalElement);
}
declare global {
  interface HTMLElementTagNameMap { 'eld-terminal': TerminalElement }
}
