import { test } from 'node:test';
import assert from 'node:assert/strict';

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

test('summary numbers and cards expose precise readings before hydration', async () => {
  const { render } = await import('@lit-labs/ssr');
  const { collectResultSync } = await import('@lit-labs/ssr/lib/render-result.js');
  const { html } = await import('lit');
  await import('../dist/define/summary-number.js');
  await import('../dist/define/number-card.js');
  const markup = collectResultSync(render(html`
    <eld-summary-number lang="en" embedded value="24101"></eld-summary-number>
    <eld-number-card label="Time" lang="de" value="24101" exact></eld-number-card>
    <eld-summary-number></eld-summary-number>
  `));
  assert.match(markup, /<data[^>]*value="24101"/);
  for (const text of ['24k', '24,101', '24.101', 'Time', '—']) assert.ok(markup.includes(text));
  assert.doesNotMatch(markup, /tabindex=/);
});
