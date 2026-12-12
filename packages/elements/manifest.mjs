import { SelectElement } from './dist/select.js';
import { PlaybackElement } from './dist/playback.js';
import { TerminalElement } from './dist/terminal.js';
import { CodeBlockElement } from './dist/code-block.js';
import { writeFileSync } from 'node:fs';
import { ElideLogoElement } from './dist/logo.js';
import { CopyCommandElement } from './dist/copy-command.js';

const entries = [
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
      members.push({ kind: 'field', name: fieldName, type: { text: fieldName === 'lines' ? 'readonly CodeLine[]' : 'Cast' } });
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
