import { preciseFormat, summarizeNumber } from '@elide-dev/code-core/formatters';
import { LitElement, css, html, nothing } from 'lit';
import { parts } from './styles.js';

/** The same reading in a sentence and in a labeled card, without a second registration. */
export abstract class NumberReading extends LitElement {
  static override properties = {
    value: { type: Number, converter: (text: string | null) => text?.trim() ? Number(text) : null },
    unit: { type: String },
    exact: { type: Boolean },
    className: { type: String, attribute: 'class', noAccessor: true },
  };
  declare value: number | null;
  declare unit?: string;
  declare exact?: boolean;
  private control: HTMLElement | null = null;

  static override styles = css`
    :host(eld-number-card) { display: block; min-width: 0; }
    data { anchor-name: --reading; }
    small { color: var(--muted-foreground, inherit); }
    [popover] {
      inset: auto; margin: .25rem; position-anchor: --reading; position-area: top;
      position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline;
      padding: .25rem .5rem; pointer-events: none; max-inline-size: calc(100vw - 2rem);
      overflow-wrap: anywhere; font-size: var(--eld-text-detail, .875rem);
      color: var(--popover-foreground, CanvasText); background: var(--popover, Canvas);
      border: 1px solid var(--border, currentColor); border-radius: var(--eld-radius-dense);
    }
    @supports selector(:popover-open) {
      [data-exact] { position: absolute; clip-path: inset(50%); width: 1px; height: 1px; overflow: hidden; user-select: none; }
    }
    @supports not selector(:popover-open) {
      [popover], [aria-hidden] { display: none; }
    }
    dl [popover] { position-anchor: --card; }
    dl { anchor-name: --card; margin: 0; padding: .75rem; border: 1px solid var(--border, currentColor);
      border-radius: var(--eld-radius-dense); color: var(--card-foreground, inherit); background: var(--card); }
    dt { color: var(--muted-foreground, inherit); font-size: var(--eld-text-detail, .875rem); }
    dd { margin: .25rem 0 0; font: 500 var(--eld-text-headline-card, 1.4rem)/1.2 var(--eld-font-headline, sans-serif); }
  `;

  static override get observedAttributes() { return [...super.observedAttributes, 'lang']; }
  override attributeChangedCallback(name: string, old: string | null, value: string | null) {
    if (name === 'lang') this.requestUpdate();
    else super.attributeChangedCallback(name, old, value);
  }

  // Reuse a containing control's focus. Native popovers handle Escape and outside taps.
  override connectedCallback() {
    super.connectedCallback();
    this.control = this.parentElement?.closest<HTMLElement>(
      'button, a[href], summary, [tabindex]:not([tabindex="-1"])',
    ) ?? null;
    this.control?.addEventListener('focus', this.show);
    this.control?.addEventListener('blur', this.hide);
    this.requestUpdate();
  }

  override disconnectedCallback() {
    this.control?.removeEventListener('focus', this.show);
    this.control?.removeEventListener('blur', this.hide);
    this.control = null;
    super.disconnectedCallback();
  }

  private show = () => this.renderRoot.querySelector<HTMLElement>('[popover]')?.showPopover?.();
  private hide = () => this.renderRoot.querySelector<HTMLElement>('[popover]')?.hidePopover?.();

  private locale() {
    const lang = this.getAttribute('lang') || this.closest?.('[lang]')?.getAttribute('lang');
    if (!lang) return 'en';
    try { return Intl.getCanonicalLocales(lang)[0] ?? 'en'; }
    catch { return 'en'; }
  }

  protected reading(embedded = false) {
    const n = this.value;
    if (n == null || !Number.isFinite(n)) return html`<span part=${parts.body}>—</span>`;
    const locale = this.locale();
    const full = preciseFormat(locale).format(n);
    const short = !this.exact && summarizeNumber(n, locale);
    const suffix = this.unit ? (this.unit === '%' ? '' : '\u00a0') + this.unit : '';
    const unit = suffix ? html`<small>${suffix}</small>` : nothing;
    if (!short) return html`<data part=${parts.body} dir="auto" value=${n}>${full}${unit}</data>`;
    return html`<data part=${parts.body} dir="auto" value=${n}
      tabindex=${!embedded && !this.control ? 0 : nothing}
      @focus=${this.show} @blur=${this.hide} @click=${this.show}
      @pointerenter=${(event: PointerEvent) => { if (event.pointerType !== 'touch') this.show(); }}
      @pointerleave=${(event: PointerEvent) => { if (event.pointerType !== 'touch') this.hide(); }}
      ><span aria-hidden="true">${short}</span><span data-exact>${full}</span>${unit}</data>
      <span popover="hint" role="tooltip" dir="auto">${full}${suffix}</span>`;
  }
}
