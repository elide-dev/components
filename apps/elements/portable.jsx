import React from 'react';
import { createPortal } from 'react-dom';
import { defineLogo } from '@elide-dev/brand/element';
import { createReactIsland, ScopedElement } from '@elide-dev/islands/react';
import { IslandContext } from '@elide-dev/components/components/island-context';
import { ThemeProvider } from '@elide-dev/components/components/theme-provider';

function Committed({ done }) {
  React.useLayoutEffect(() => { done(); }, [done]);
  return null;
}

export async function mount(theme) {
  const island = createReactIsland(document.body, {
    theme, define: [defineLogo, registry => registry.define('vendor-widget', class extends HTMLElement {
      connectedCallback() { this.textContent = theme; }
    })],
  });
  const update = height => new Promise(resolve => island.render(
    <IslandContext.Provider value={island}>
      <ThemeProvider defaultTheme={theme}>
        <ScopedElement island={island} tag="eld-logo" bind={node => { node.height = height; }} />
        <ScopedElement island={island} tag="vendor-widget" />
        {createPortal(<button>Overlay</button>, island.portal)}
        <Committed done={resolve} />
      </ThemeProvider>
    </IslandContext.Provider>
  ));
  await update(32);
  return { island, update };
}

import { defineCopyCommand } from '@elide-dev/elements/copy-command';
import { createIsland } from '@elide-dev/islands';

export function installCommand() {
  const island = createIsland(document.body, { define: [defineCopyCommand] });
  const command = island.create('eld-copy-command');
  command.command = 'bun add @elide-dev/components';
  island.mount.append(command);
}

import { defineCodeBlock } from '@elide-dev/elements/code-block';
import { defineTerminal } from '@elide-dev/elements/terminal';
import { definePlayback } from '@elide-dev/elements/playback';
export { createPlayback, getFrameClock } from '@elide-dev/components/timing';

export function installCode() {
  const island = createIsland(document.body, { define: [defineCodeBlock, defineTerminal, definePlayback] });
  const code = island.create('eld-code-block');
  code.lines = [{ tokens: [{ text: '<script>', style: { className: 'tk-keyword' } }] }];
  const terminal = island.create('eld-terminal');
  terminal.source = '\x1b[32mready\x1b[0m';
  const player = island.create('eld-playback');
  player.cast = { version: 2, cols: 20, rows: 2, duration: 0.3, markers: [],
    events: [{ time: 0, kind: 'o', data: 'start' }, { time: 0.15, kind: 'o', data: ' do' },
      { time: 0.3, kind: 'o', data: 'ne' }] };
  island.mount.append(code, terminal, player);
}

import { defineSelect } from '@elide-dev/elements/select';
export function installSelect() {
  const island = createIsland(document.body, { define: [defineSelect] });
  const form = document.createElement('form');
  const select = island.create('eld-select');
  select.setAttribute('name', 'runtime');
  select.label = 'Runtime';
  select.required = true;
  select.append(new Option('Choose', ''), new Option('Bun', 'bun'), new Option('Node.js', 'node'));
  form.append(select);
  island.mount.append(form);
}

import { defineSummaryNumber } from '@elide-dev/elements/summary-number';
import { defineNumberCard } from '@elide-dev/elements/number-card';

export function installNumbers() {
  const island = createIsland(document.body, { define: [defineSummaryNumber, defineNumberCard] });
  const card = island.create('eld-number-card');
  card.label = 'Time';
  card.setAttribute('value', '24101');
  card.unit = 'ms';
  const link = document.createElement('a');
  link.href = '#tests';
  const count = island.create('eld-summary-number');
  count.value = 24_101;
  count.embedded = true;
  link.append(count);
  island.mount.append(card, link);
}
