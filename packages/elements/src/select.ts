import { parts } from './styles.js';
import { LitElement, css, html } from 'lit';

/** Single-choice picker. The actual control always owns its accessible name. */
export class SelectElement extends LitElement {
  static formAssociated = true;
  static override properties = {
    label: { type: String },
    value: { type: String },
    required: { type: Boolean },
    disabled: { type: Boolean, reflect: true },
    inheritedDisabled: { state: true },
  };
  declare label: string;
  private requested: string | undefined;
  get value(): string {
    return this.shadowRoot?.querySelector('select')?.value ?? this.requested ?? '';
  }
  set value(value: string | undefined) {
    this.requested = value ?? undefined;
    this.sync();
  }
  declare required: boolean;
  declare disabled: boolean;
  private declare inheritedDisabled: boolean;
  private internals = this.attachInternals();
  private observer = new MutationObserver(() => this.requestUpdate());

  constructor() {
    super();
    this.label = '';
    this.required = this.disabled = this.inheritedDisabled = false;
  }
  override connectedCallback() {
    super.connectedCallback();
    if ('referenceTarget' in this.shadowRoot!) this.shadowRoot.referenceTarget = 'control';
    this.observer.observe(this, { subtree: true, childList: true, characterData: true, attributes: true });
    this.requestUpdate();
  }
  override disconnectedCallback() {
    this.observer.disconnect();
    super.disconnectedCallback();
  }
  formDisabledCallback(disabled: boolean) { this.inheritedDisabled = disabled; }
  formResetCallback() {
    this.value = this.getAttribute('value') ?? undefined;
  }
  formStateRestoreCallback(value: string) { this.value = value; }

  private sync() {
    const control = this.shadowRoot?.querySelector('select');
    if (!control) return;
    const preferred = this.requested ?? Array.from(control.options).find(o => o.defaultSelected)?.value;
    if (preferred === undefined) control.selectedIndex = Array.from(control.options).findIndex(o => !o.disabled);
    else if (control.value !== preferred) control.value = preferred;
    const option = control.selectedOptions[0];
    this.internals.setFormValue(option && !option.disabled ? option.value : null);
    if (control.willValidate && control.validity.valueMissing) {
      this.internals.setValidity({ valueMissing: true }, control.validationMessage, control);
    } else this.internals.setValidity({});
  }
  protected override updated() { this.sync(); }
  private select(event: Event) {
    this.value = (event.target as HTMLSelectElement).value;
    if (!event.composed) this.dispatchEvent(new Event(event.type, { bubbles: true, composed: true }));
  }

  static override styles = css`
    :host { display:inline-block; max-inline-size:100% }
    select { font:inherit; max-inline-size:100%; min-block-size:2.25rem; padding:.375rem .75rem;
      border-radius:var(--radius-md,.5rem); border:1px solid var(--input,currentColor);
      background:var(--background,Canvas); color:var(--foreground,CanvasText) }
    select:focus-visible { outline:2px solid var(--ring, Highlight); outline-offset:2px }
    @supports (appearance:base-select) and selector(::picker(select)) {
      select, select::picker(select) { appearance:base-select }
      select::picker(select) { background:var(--popover,Canvas); color:var(--popover-foreground,CanvasText);
        border:1px solid var(--border,currentColor); border-radius:var(--radius-md,.5rem); padding:.25rem }
      option { padding:.5rem }
    }
  `;
  override render() {
    const options = Array.from(this.querySelectorAll<HTMLOptionElement>(':scope > option'));
    return html`<select id="control" part=${parts.control} aria-label=${this.label}
      ?disabled=${this.disabled || this.inheritedDisabled} ?required=${this.required}
      @input=${this.select} @change=${this.select}>
      ${options.map(o => html`<option value=${o.value} ?disabled=${o.disabled}
        ?selected=${o.defaultSelected}>${o.label}</option>`)}
    </select>`;
  }
}

export function defineSelect(registry: CustomElementRegistry = customElements) {
  const existing = registry.get('eld-select');
  if (existing && existing !== SelectElement) throw new Error('Conflicting eld-select');
  if (!existing) registry.define('eld-select', SelectElement);
}

declare global {
  interface HTMLElementTagNameMap { 'eld-select': SelectElement }
}
