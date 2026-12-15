import { keyed } from 'lit/directives/keyed.js';
import type { BuildReportPreviewProps } from '@elide-dev/code-core/doclet';
import { html } from 'lit';
import { DocletElement, register, url } from './doclet.js';

export class BuildReportPreviewElement extends DocletElement {
  static override properties = {
    title: { type: String },
    src: { type: String },
    previewLabel: { type: String, attribute: 'preview-label' },
    openLabel: { type: String, attribute: 'open-label' },
    subtitle: { type: String },
    metrics: { attribute: false },
  };
  declare title: BuildReportPreviewProps['title'];
  declare src: BuildReportPreviewProps['src'];
  declare previewLabel: BuildReportPreviewProps['previewLabel'];
  declare openLabel: BuildReportPreviewProps['openLabel'];
  declare subtitle: BuildReportPreviewProps['subtitle'];
  declare metrics: BuildReportPreviewProps['metrics'];

  content() {
    return reportView(this, true);
  }
}

export function defineBuildReportPreview(registry: CustomElementRegistry = customElements) {
  register(registry, 'eld-build-report-preview', BuildReportPreviewElement);
}

declare global {
  interface HTMLElementTagNameMap { 'eld-build-report-preview': BuildReportPreviewElement }
}

// Keep the frame out of the DOM until a reader opens the disclosure.
export function reportView(r: BuildReportPreviewProps, project = false) {
  const src = url(r.src);
  function load(event: Event) {
    const details = event.currentTarget as HTMLDetailsElement;
    if (!details.open || typeof src !== 'string' || details.querySelector('iframe')) return;
    const frame = details.ownerDocument.createElement('iframe');
    frame.title = r.title;
    frame.sandbox.add('allow-scripts');
    frame.referrerPolicy = 'no-referrer';
    frame.src = src;
    details.append(frame);
    details.dispatchEvent(new CustomEvent('eld-preview', {
      bubbles:true, composed:true, detail:{ src },
    }));
  }
  const heading = html`<strong>${r.title}</strong> <small>${r.subtitle}</small>
    <a href=${src} target="_blank" rel="noopener noreferrer">${r.openLabel}</a>`;
  return html`<section>${project ? html`<slot>${heading}</slot>` : heading}
    <dl>${r.metrics?.map(m => html`<dt>${m.label}</dt><dd>${m.value}
      ${m.percentage == null ? null : html`<meter value=${m.percentage} max="100" aria-label=${m.label}></meter> ${m.percentage}%`}</dd>`)}</dl>
    ${keyed(src, html`<details @toggle=${load}><summary>${r.previewLabel}</summary></details>`)}
  </section>`;
}
