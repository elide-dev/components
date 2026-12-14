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
import { SelectElement } from './dist/select.js';
import { PlaybackElement } from './dist/playback.js';
import { TerminalElement } from './dist/terminal.js';
import { CodeBlockElement } from './dist/code-block.js';
import { writeFileSync } from 'node:fs';
import { ElideLogoElement } from './dist/logo.js';
import { CopyCommandElement } from './dist/copy-command.js';

const entries = [
  ['docs-catalog-search', 'eld-docs-catalog-search', DocsCatalogSearchElement, ['frame', 'input', 'results']],
  ['docs-catalog-switcher', 'eld-docs-catalog-switcher', DocsCatalogSwitcherElement, ['frame']],
  ['build-attachments', 'eld-build-attachments', BuildAttachmentsElement, ['frame']],
  ['build-report-preview', 'eld-build-report-preview', BuildReportPreviewElement, ['frame']],
  ['native-image-metadata', 'eld-native-image-metadata', NativeImageMetadataElement, ['frame']],
  ['jvm-artifact-details', 'eld-jvm-artifact-details', JvmArtifactDetailsElement, ['frame']],
  ['jvm-module-descriptor', 'eld-jvm-module-descriptor', JvmModuleDescriptorElement, ['frame']],
  ['api-member', 'eld-api-member', ApiMemberElement, ['frame', 'member', 'signature', 'badge']],
  ['api-signature', 'eld-api-signature', ApiSignatureElement, ['frame', 'signature']],
  ['api-kind-glyph', 'eld-api-kind-glyph', ApiKindGlyphElement, ['frame', 'glyph']],
  ['nullness-badge', 'eld-nullness-badge', NullnessBadgeElement, ['frame', 'badge']],
  ['annotation-badge', 'eld-annotation-badge', AnnotationBadgeElement, ['frame', 'badge']],
  ['select', 'eld-select', SelectElement, ['control']],
  ['playback', 'eld-playback', PlaybackElement, ['frame', 'body']],
  ['terminal', 'eld-terminal', TerminalElement, ['frame', 'body']],
  ['code-block', 'eld-code-block', CodeBlockElement, ['frame', 'body']],
  ['logo', 'eld-logo', ElideLogoElement, ['artwork']],
  ['copy-command', 'eld-copy-command', CopyCommandElement, ['frame', 'button']],
];

const modules = entries.map(([file, tagName, ctor, parts]) => {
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
      attributes, members, cssParts: parts.map(name => ({ name })) }],
    exports: [{ kind: 'js', name: ctor.name, declaration: { name: ctor.name, module: path } }],
  };
});
writeFileSync('dist/custom-elements.json', JSON.stringify({ schemaVersion: '1.0.0', modules }, null, 2));
