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
