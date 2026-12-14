import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const root = new URL('../../dist/cdn/', import.meta.url);
const { elements } = JSON.parse(await readFile(new URL('components.json', root)));
const tags = Object.keys(elements);
assert.ok(tags.length);
const browser = await chromium.launch();
try {
  for (const name of ['all-components', ...tags.map(tag => tag.replace(/^eld-/, ''))]) {
    const page = await browser.newPage();
    const source = await readFile(new URL(`${name}.mjs`, root), 'base64');
    const registered = await page.evaluate(async ({ source, tags }) => {
      await import(`data:text/javascript;base64,${source}`);
      return tags.filter(tag => customElements.get(tag));
    }, { source, tags });
    assert.deepEqual(registered, name === 'all-components' ? tags : [`eld-${name}`]);
    await page.close();
  }
} finally {
  await browser.close();
}
