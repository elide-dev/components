import { createElement, useLayoutEffect, useRef, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { createIsland, type Island, type IslandOptions } from './index.js';

let nextId = 0;
export function createReactIsland(host: HTMLElement, options?: IslandOptions) {
  const island = createIsland(host, options);
  const root = createRoot(island.mount, { identifierPrefix: 'eld-' + ++nextId + '-' });
  island.signal.addEventListener('abort', () => root.unmount(), { once: true });
  return { ...island, render: (children: ReactNode) => root.render(children) };
}

/** React creates JSX tags in the document registry. Insert a registry-owned node instead. */
export function ScopedElement({ island, tag, bind }: {
  island: Island;
  tag: string;
  bind?: (node: HTMLElement) => void | (() => void);
}) {
  const container = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = island.create(tag);
    container.current!.append(node);
    return () => node.remove();
  }, [island, tag]);
  useLayoutEffect(() => bind?.(container.current!.firstElementChild as HTMLElement), [island, tag, bind]);
  return createElement('div', { ref: container, style: { display: 'contents' } });
}
