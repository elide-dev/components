import { defineCodeBlock } from './code-block.js';
import { defineCopyCommand } from './copy-command.js';
import { html } from 'lit';
import { render } from '@lit-labs/ssr';
import { collectResultSync } from '@lit-labs/ssr/lib/render-result.js';

export function renderCopyCommand(command: string, label = 'Copy command'): string {
  defineCopyCommand();
  return collectResultSync(render(html`<eld-copy-command command=${command} label=${label}></eld-copy-command>`));
}

/** Leave the escaped source in light DOM so it remains readable before upgrade. */
export function renderCodeBlock(source: string, label = 'Code'): string {
  defineCodeBlock();
  return collectResultSync(render(html`<eld-code-block label=${label}>${source}</eld-code-block>`));
}
