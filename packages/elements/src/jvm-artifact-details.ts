import { moduleDetails } from './jvm-module-descriptor.js';
import type { JvmArtifactDetailsProps } from '@elide-dev/code-core/doclet';
import { html } from 'lit';
import { DocletElement, register, link } from './doclet.js';

export class JvmArtifactDetailsElement extends DocletElement {
  static override properties = {
    name: { type: String },
    format: { type: String },
    modules: { attribute: false },
    nativeSources: { attribute: false },
    labels: { attribute: false },
    releases: { attribute: false },
    multiRelease: { type: Boolean, attribute: 'multi-release' },
    bytecode: { type: String },
  };
  declare name: JvmArtifactDetailsProps['name'];
  declare format: JvmArtifactDetailsProps['format'];
  declare modules: JvmArtifactDetailsProps['modules'];
  declare nativeSources: JvmArtifactDetailsProps['nativeSources'];
  declare labels: JvmArtifactDetailsProps['labels'];
  declare releases: JvmArtifactDetailsProps['releases'];
  declare multiRelease: JvmArtifactDetailsProps['multiRelease'];
  declare bytecode: JvmArtifactDetailsProps['bytecode'];

  content() {
    const labels = this.labels ?? { nativeImage: 'Native Image', jpms: 'JPMS', multiRelease: 'Multi-release JAR' };
    return html`<section><slot><h2>${this.name} <small>${this.format} ${this.bytecode}</small></h2></slot>
      ${this.nativeSources?.length ? html`<h3>${labels.nativeImage}</h3>
        <ul>${this.nativeSources.map(s => html`<li>${link(s)}</li>`)}</ul>` : null}
      ${this.modules?.length ? html`<h3>${labels.jpms}</h3>${this.modules.map(moduleDetails)}` : null}
      ${this.multiRelease || this.releases?.length ? html`<h3>${labels.multiRelease}</h3>
        <code>Multi-Release: ${String(!!this.multiRelease)}</code>
        <ul>${this.releases?.map(n => html`<li><code>META-INF/versions/${n}/</code></li>`)}</ul>` : null}
    </section>`;
  }
}

export function defineJvmArtifactDetails(registry: CustomElementRegistry = customElements) {
  register(registry, 'eld-jvm-artifact-details', JvmArtifactDetailsElement);
}

declare global {
  interface HTMLElementTagNameMap { 'eld-jvm-artifact-details': JvmArtifactDetailsElement }
}
