import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderLogo } from '../dist/ssr.js';
import { defineLogo, ElideLogoElement } from '../dist/logo.js';

test('SSR emits visible, named artwork and deterministic markup without client JS', () => {
  const markup = renderLogo({ variant: 'blend', height: 40 });
  assert.match(markup, /shadowrootmode="open"/);
  assert.match(markup, /role="img"/);
  assert.match(markup, /aria-label="Elide"/);
  assert.match(markup, /<svg/);
  assert.match(markup, /<style>/);
  assert.doesNotMatch(markup, /<script/);
  assert.equal(markup, renderLogo({ variant: 'blend', height: 40 }));
});

test('untrusted labels and asset prefixes are escaped', () => {
  const markup = renderLogo({ accessibleLabel: '"><script>alert(1)</script>', format: 'png', assetBase: '" onerror="alert(1)' });
  assert.doesNotMatch(markup, /<script| onerror="/);
  assert.match(markup, /&lt;script&gt;/);
});

test('decorative artwork has no accessible image role or label', () => {
  const markup = renderLogo({ decorative: true });
  assert.doesNotMatch(markup, /role="img"|aria-label=/);
  assert.match(markup, /aria-hidden="true"/);
});

test('registration is idempotent and refuses incompatible definitions', () => {
  defineLogo();
  assert.equal(customElements.get('eld-logo'), ElideLogoElement);
  assert.throws(() => defineLogo({ get: () => class Other {} }), /different constructor/);
});

test('copy is readable and disabled before upgrade, with private state omitted from CEM', async () => {
  const { renderCopyCommand } = await import('../dist/ssr.js');
  const markup = renderCopyCommand('<script>alert(1)</script>');
  assert.match(markup, /<button[^>]*disabled/);
  assert.match(markup, /&lt;script/);
  assert.doesNotMatch(markup, /<script>/);
  const { default: manifest } = await import('../dist/custom-elements.json', { with: { type: 'json' } });
  const declaration = manifest.modules.flatMap(m => m.declarations).find(d => d.tagName === 'eld-copy-command');
  assert.deepEqual(declaration.attributes.map(a => a.name), ['command','prompt','label','success','failure']);
});

test('code keeps escaped source in light DOM and projects it through a slot', async () => {
  const { renderCodeBlock } = await import('../dist/ssr.js');
  const markup = renderCodeBlock('const x = "<example>"');
  assert.match(markup, /<slot><\/slot>/);
  assert.match(markup.split('</template>')[1], /&lt;example&gt;/);
});
