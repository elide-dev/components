import { elementParts } from './dist/styles.js';
import { DocsCatalogSearchElement } from './dist/docs-catalog-search.js';
import { DocsCatalogSwitcherElement } from './dist/docs-catalog-switcher.js';
import { BuildAttachmentsElement } from './dist/build-attachments.js';
import { BuildReportPreviewElement } from './dist/build-report-preview.js';
import { NativeImageMetadataElement } from './dist/native-image-metadata.js';
import { JvmArtifactDetailsElement } from './dist/jvm-artifact-details.js';
import { JvmModuleDescriptorElement } from './dist/jvm-module-descriptor.js';
import { ApiMemberElement } from './dist/api-member.js';
import { ApiSignatureElement } from './dist/api-signature.js';
import { ApiKindGlyphElement } from './dist/api-kind-glyph.js';
import { NullnessBadgeElement } from './dist/nullness-badge.js';
import { AnnotationBadgeElement } from './dist/annotation-badge.js';
import { SummaryNumberElement } from './dist/summary-number.js';
import { NumberCardElement } from './dist/number-card.js';
import { SelectElement } from './dist/select.js';
import { PlaybackElement } from './dist/playback.js';
import { TerminalElement } from './dist/terminal.js';
import { CodeBlockElement } from './dist/code-block.js';
import { writeFileSync } from 'node:fs';
import { CopyCommandElement } from './dist/copy-command.js';

const entries = [
  ['docs-catalog-search', 'eld-docs-catalog-search', DocsCatalogSearchElement],
  ['docs-catalog-switcher', 'eld-docs-catalog-switcher', DocsCatalogSwitcherElement],
  ['build-attachments', 'eld-build-attachments', BuildAttachmentsElement],
  ['build-report-preview', 'eld-build-report-preview', BuildReportPreviewElement],
  ['native-image-metadata', 'eld-native-image-metadata', NativeImageMetadataElement],
  ['jvm-artifact-details', 'eld-jvm-artifact-details', JvmArtifactDetailsElement],
  ['jvm-module-descriptor', 'eld-jvm-module-descriptor', JvmModuleDescriptorElement],
  ['api-member', 'eld-api-member', ApiMemberElement],
  ['api-signature', 'eld-api-signature', ApiSignatureElement],
  ['api-kind-glyph', 'eld-api-kind-glyph', ApiKindGlyphElement],
  ['nullness-badge', 'eld-nullness-badge', NullnessBadgeElement],
  ['annotation-badge', 'eld-annotation-badge', AnnotationBadgeElement],
  ['summary-number', 'eld-summary-number', SummaryNumberElement],
  ['number-card', 'eld-number-card', NumberCardElement],
  ['select', 'eld-select', SelectElement],
  ['playback', 'eld-playback', PlaybackElement],
  ['terminal', 'eld-terminal', TerminalElement],
  ['code-block', 'eld-code-block', CodeBlockElement],
  ['copy-command', 'eld-copy-command', CopyCommandElement],
];

const modules = entries.map(([file, tagName, ctor]) => {
  ctor.finalize();
  const attributes = [];
  const members = [];
  for (const [fieldName, options] of ctor.elementProperties) {
    if (options.state) continue;
    if (options.attribute === false) {
      members.push({ kind: 'field', name: fieldName, type: { text: file === 'code-block' || file === 'terminal' || file === 'playback'
        ? (fieldName === 'lines' ? 'readonly CodeLine[]' : 'Cast')
        : ctor.name.replace(/Element$/, 'Props') + "['" + fieldName + "']" } });
      continue;
    }
    const name = typeof options.attribute === 'string' ? options.attribute : fieldName.toLowerCase();
    const type = { text: options.type.name.toLowerCase() };
    attributes.push({ name, fieldName, type });
    members.push({ kind: 'field', name: fieldName, type, attribute: name });
  }
  const path = 'dist/' + file + '.js';
  return {
    kind: 'javascript-module', path,
    declarations: [{ kind: 'class', name: ctor.name, customElement: true, tagName,
      attributes, members, cssParts: elementParts[tagName].map(name => ({ name })) }],
    exports: [{ kind: 'js', name: ctor.name, declaration: { name: ctor.name, module: path } }],
  };
});
writeFileSync('dist/custom-elements.json', JSON.stringify({ schemaVersion: '1.0.0', modules }, null, 2));
