export interface IslandOptions {
  /** Explicit opt-in only. Global definitions cannot be removed on disposal. */
  registry?: 'scoped' | 'global';
  define?: readonly ((registry: CustomElementRegistry) => void)[];
  sheets?: CSSStyleSheet[];
  theme?: 'dark' | 'light';
  locale?: string;
  direction?: 'ltr' | 'rtl' | 'auto';
}

export function supportsScopedRegistry() {
  return typeof ShadowRoot !== 'undefined' && 'customElementRegistry' in ShadowRoot.prototype
    && 'initialize' in CustomElementRegistry.prototype;
}

/** Own a removable child, leaving the caller's host and existing children intact. */
export function createIsland(host: HTMLElement, options: IslandOptions = {}) {
  if (host.ownerDocument !== document) throw new Error('Create the island in the host document');
  const global = options.registry === 'global';
  if (!global && !supportsScopedRegistry()) throw new Error('Scoped custom elements unavailable');
  const registry = global ? customElements : new CustomElementRegistry();
  const frame = document.createElement('div');
  const shadow = frame.attachShadow({ mode: 'open', customElementRegistry: registry } as ShadowRootInit);
  for (const define of options.define ?? []) define(registry);
  shadow.adoptedStyleSheets = options.sheets ?? [];
  const surface = document.createElement('div');
  surface.lang = options.locale ?? host.lang;
  surface.dir = options.direction ?? 'auto';
  if (options.theme) {
    surface.dataset["theme"] = options.theme;
    surface.classList.toggle('dark', options.theme === 'dark');
    surface.style.colorScheme = options.theme;
  }
  const mount = document.createElement('div');
  const portal = document.createElement('div');
  surface.append(mount, portal);
  shadow.append(surface);
  const lifetime = new AbortController();
  host.append(frame);
  return {
    shadow, registry, surface, mount, portal, signal: lifetime.signal,
    create(tag: string) {
      if (lifetime.signal.aborted) throw new Error('Disposed island');
      const type = registry.get(tag);
      if (!type) throw new Error('Missing definition for ' + tag);
      const node = document.createElement(tag, { customElementRegistry: registry } as ElementCreationOptions);
      if (!(node instanceof type)) throw new Error('Registry mismatch for ' + tag);
      return node;
    },
    dispose() {
      if (lifetime.signal.aborted) return;
      lifetime.abort();
      frame.remove();
      shadow.replaceChildren();
      shadow.adoptedStyleSheets = [];
      mount.replaceChildren();
      portal.replaceChildren();
    },
  };
}

export type Island = ReturnType<typeof createIsland>;
