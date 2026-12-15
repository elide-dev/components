import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = new URL('../../dist/cdn/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('components.json', root), 'utf8'));
assert.ok(manifest?.elements && typeof manifest.elements === 'object' && !Array.isArray(manifest.elements));
const { elements } = manifest;
const tags = Object.keys(elements);
assert.ok(tags.length);
const browser = await chromium.launch();
try {
  const theme = await browser.newPage();
  await theme.setContent(`
    <div id="default"></div>
    <section data-eld-accent style="--eld-accent:#00695c">
      <div id="light"></div><div class="dark" id="dark"></div>
    </section>
  `);
  await theme.addStyleTag({ path: fileURLToPath(new URL('tokens.css', root)) });
  const [baseline, light, dark] = await theme.evaluate(() =>
    ['default', 'light', 'dark'].map(id => {
      const css = getComputedStyle(document.getElementById(id));
      return ['--primary', '--button-primary-background', '--eld-gradient-brand', '--ring']
        .map(key => css.getPropertyValue(key).trim());
    }));
  assert.ok(baseline.every(value => value && !value.includes('#00695c')));
  for (const colors of [light, dark]) assert.ok(colors.every(value => value.includes('#00695c')));
  await theme.close();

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
