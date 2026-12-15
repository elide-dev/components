import { parts } from './styles.js';
import { LitElement, css, html } from 'lit';

export class CopyCommandElement extends LitElement {
  static override properties = {
    command: { type: String },
    prompt: { type: String },
    label: { type: String },
    success: { type: String },
    failure: { type: String },
    ready: { state: true },
    status: { state: true },
  };
  declare command: string;
  declare prompt: string;
  declare label: string;
  declare success: string;
  declare failure: string;
  private declare ready: boolean;
  private declare status: string;
  private attempt = 0;

  constructor() {
    super();
    this.command = '';
    this.prompt = '$';
    this.label = 'Copy command';
    this.success = 'Copied';
    this.failure = 'Copy failed. Select the command to copy it manually.';
    this.ready = false;
    this.status = '';
  }

  static override styles = css`
    :host { display: block; }
    div { display:flex; align-items:center; gap:.75rem; padding:.75rem;
      background:var(--code-background,#18181b); color:var(--code-syntax-default,#fafafa);
      border:1px solid var(--code-border,#444); border-radius:.75rem; flex-wrap:wrap }
    code { flex:1; overflow:auto; white-space:pre; font: .875rem var(--font-mono,monospace) }
    button { color:inherit; background:transparent; border:1px solid currentColor;
      border-radius:.375rem; padding:.4rem .6rem; cursor:pointer }
    [role=status]:not(:empty) { flex-basis:100%; font-size:.875rem }
    [aria-hidden] { user-select:none }
  `;

  protected override firstUpdated() { this.ready = true; }
  protected override willUpdate(changes: Map<PropertyKey, unknown>) {
    if (changes.has('command')) {
      this.attempt++;
      this.status = '';
    }
  }
  override disconnectedCallback() {
    this.attempt++;
    super.disconnectedCallback();
  }
  private async copy() {
    const id = ++this.attempt;
    this.status = '';
    try {
      await navigator.clipboard.writeText(this.command);
      if (id === this.attempt) this.status = this.success;
    } catch {
      if (id === this.attempt) this.status = this.failure;
    }
  }
  override render() {
    return html`<div part=${parts.frame}>
      <span aria-hidden="true">${this.prompt}</span><code dir="ltr">${this.command}</code>
      <button type="button" part=${parts.button} ?disabled=${!this.ready || !this.command}
        @click=${this.copy}>${this.label}</button>
      <span role="status">${this.status}</span>
    </div>`;
  }
}

export function defineCopyCommand(registry: CustomElementRegistry = customElements) {
  const existing = registry.get('eld-copy-command');
  if (existing && existing !== CopyCommandElement) throw new Error('Conflicting eld-copy-command');
  if (!existing) registry.define('eld-copy-command', CopyCommandElement);
}

declare global {
  interface HTMLElementTagNameMap { 'eld-copy-command': CopyCommandElement }
}
