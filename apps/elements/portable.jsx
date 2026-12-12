import React from 'react';
import { flushSync, createPortal } from 'react-dom';
import { defineLogo } from '@elide/elements/logo';
import { createReactIsland, ScopedElement } from '@elide/islands/react';
import { IslandContext } from '@elide/ui/components/island-context';
import { ThemeProvider } from '@elide/ui/components/theme-provider';

export function mount(theme) {
  const island = createReactIsland(document.body, {
    theme, define: [defineLogo, registry => registry.define('vendor-widget', class extends HTMLElement {
      connectedCallback() { this.textContent = theme; }
    })],
  });
  const update = height => flushSync(() => island.render(
    <IslandContext.Provider value={island}>
      <ThemeProvider defaultTheme={theme}>
        <ScopedElement island={island} tag="eld-logo" bind={node => { node.height = height; }} />
        <ScopedElement island={island} tag="vendor-widget" />
        {createPortal(<button>Overlay</button>, island.portal)}
      </ThemeProvider>
    </IslandContext.Provider>
  ));
  update(32);
  return { island, update };
}

import { defineCopyCommand } from '@elide/elements/copy-command';
import { createIsland } from '@elide/islands';

export function installCommand() {
  const island = createIsland(document.body, { define: [defineCopyCommand] });
  const command = island.create('eld-copy-command');
  command.command = 'bun add @elide/ui';
  island.mount.append(command);
}
