import { reportView } from './build-report-preview.js';
import type { BuildAttachmentsProps } from '@elide-dev/code-core/doclet';
import { html } from 'lit';
import { DocletElement, register, url } from './doclet.js';

export class BuildAttachmentsElement extends DocletElement {
  static override properties = {
    attachments: { attribute: false },
  };
  declare attachments: BuildAttachmentsProps['attachments'];

  content() {
    return html`<slot><ul>${this.attachments?.map(a => html`<li>
      <a href=${url(a.file)} download>${a.kind} <code>${a.name}</code></a>
      <dl>${Object.entries(a.summary ?? {}).map(([k,v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl>
      ${a.report && reportView(a.report)}
    </li>`)}</ul></slot>`;
  }
}

export function defineBuildAttachments(registry: CustomElementRegistry = customElements) {
  register(registry, 'eld-build-attachments', BuildAttachmentsElement);
}

declare global {
  interface HTMLElementTagNameMap { 'eld-build-attachments': BuildAttachmentsElement }
}
