import '@lit-labs/ssr-client/lit-element-hydrate-support.js';
import '@elide-dev/tokens/tokens.css';
import '@elide-dev/brand/brand.css';

// Delay registration for the fixture to observe and compare pre-upgrade nodes.
Object.assign(window, {
  upgradeLogo: () => import('@elide-dev/brand/define/logo'),
});
