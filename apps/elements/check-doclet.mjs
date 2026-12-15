import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

// With RUNTIME_KIT, exercise the real standalone gallery's index, links and report.
const kit = process.env.RUNTIME_KIT;
const dir = await mkdtemp(join(tmpdir(), 'eld-doclet-'));
const browser = await chromium.launch();
try {
  const records = kit ? (await readFile(join(kit,'contracts.ndjson'),'utf8')).trim().split('\n').map(row => JSON.parse(row))
    : [{ name:'BuildPlan', kind:'record', href:'BuildPlan.html' }, {name:'BuildPlanner', kind:'class', href:'Planner.html'}];
  const entries = records.map(({name, kind, href, summary, signature}) =>
    ({label:name, kind, href, module:'runtime-kit', summary, details:signature}));
  const base = pathToFileURL((kit || dir) + '/').href;
  if (!kit) await writeFile(join(dir,'report.html'), '<h1>Runtime Kit</h1>');
  const src = kit ? 'build-info/previews/report-1.html' : 'report.html';
  const file = join(dir,'index.html');
  const raw = `<!doctype html><meta charset=utf-8><meta name="color-scheme" content="light dark">
    <button id="start">Catalog</button>
    <eld-docs-catalog-search label="Search runtime" shortcut empty="No matches"></eld-docs-catalog-search>
    <eld-docs-catalog-search label="Other"></eld-docs-catalog-search>
    <eld-docs-catalog-switcher label="Jump"></eld-docs-catalog-switcher>
    <eld-api-kind-glyph kind="record"></eld-api-kind-glyph>
    <eld-annotation-badge label="@Safe"></eld-annotation-badge>
    <eld-nullness-badge nullness="Nullable"></eld-nullness-badge>
    <eld-api-signature><a href="${base}example/runtime/BuildPlan.html">BuildPlan</a></eld-api-signature>
    <eld-api-member id="defaults(java.lang.String)"><span slot="summary">defaults</span>
      <code>defaults(String mainClass)</code></eld-api-member>
    <eld-api-member anchor="defaults()"></eld-api-member>
    <eld-jvm-module-descriptor name="runtime"></eld-jvm-module-descriptor>
    <eld-jvm-artifact-details name="runtime.jar"></eld-jvm-artifact-details>
    <eld-native-image-metadata name="GraalVM"></eld-native-image-metadata>
    <eld-build-report-preview src="${base + src}" title="Runtime report" preview-label="Preview" open-label="Open"></eld-build-report-preview>
    <eld-build-attachments></eld-build-attachments>`;
  await writeFile(file, raw);
  const source = await readFile(new URL('../../dist/cdn/all-components.mjs', import.meta.url), 'base64');
  for (const width of [375, 1280]) for (const colorScheme of ['light','dark']) {
    const page = await browser.newPage({ viewport:{width,height:800}, colorScheme });
    page.setDefaultTimeout(5000);
    if (kit) {
      await page.goto(base + 'example/runtime/BuildPlan.html');
      assert.match(await page.title(), /BuildPlan/);
      assert.ok(await page.locator('body').innerText().then(text => text.includes('defaults')));
    }
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(file).href + '#defaults(java.lang.String)');
    const body = page.locator('body');
    const before = await body.innerHTML();
    const initial = await body.ariaSnapshot();
    assert.match(initial, /defaults\(String mainClass\)/);
    assert.match(initial, /link "BuildPlan"/);
    await page.evaluate(async ({entries, source, base}) => {
      const el = name => document.querySelector('eld-' + name);
      el('docs-catalog-search').entries = entries;
      el('docs-catalog-switcher').versions = [{label:'1.0', href:'./v1/'},{label:'2.0', href:'./v2/'}];
      document.querySelectorAll('eld-api-member')[1].tokens = [
        {kind:'type', text:'BuildPlan', href:'#defaults(java.lang.String)'}, {kind:'method', text:' defaults()'}];
      el('jvm-module-descriptor').requires = ['java.base'];
      el('jvm-artifact-details').modules = [{name:'example.runtime'}];
      el('native-image-metadata').entries = [{category:'JNI',name:'example.Runtime'}];
      el('build-attachments').attachments = [{kind:'zip',name:'Archive',file:base+'build-info/downloads/attachment-1.zip'}];
      Object.defineProperty(navigator, 'clipboard', {value:{writeText: async text => { window.copied = text; }}});
      window.events = [];
      for (const type of ['eld-navigate','eld-preview']) document.addEventListener(type, e => {
        window.events.push([type, e.composed, e.detail.href ?? e.detail.src]);
        e.preventDefault();
      });
      await import('data:text/javascript;base64,' + source);
      await Promise.all(Array.from(document.body.children, node => node.updateComplete));
    }, {entries, source, base});
    assert.deepEqual(errors, []);
    assert.equal(await body.innerHTML(), before.replace('anchor="defaults()"', 'anchor="defaults()" id="defaults()"'));
    const upgraded = await body.ariaSnapshot();
    for (const label of ['defaults(String mainClass)', 'BuildPlan', 'Nullable', '@Safe', 'record', 'runtime.jar', 'GraalVM', 'Archive', 'Search runtime']) {
      assert.notEqual(upgraded.indexOf(label), -1, label);
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.equal(await page.locator('eld-api-member details[open]').count(), 1);
    assert.equal(await page.locator('eld-build-attachments a[download]').count(), 1);
    const members = page.locator('eld-api-member');
    await members.first().getByRole('button', {name:'Copy'}).click();
    assert.equal(await page.evaluate(() => window.copied), 'defaults(String mainClass)');
    await page.evaluate(() => { location.hash = 'defaults()'; });
    await members.last().locator('details[open]').waitFor();
    assert.equal(await members.last().getByRole('link', {name:'BuildPlan'}).getAttribute('href'), '#defaults(java.lang.String)');
    assert.equal(await page.locator('iframe').count(), 0);
    await page.getByText('Preview',{exact:true}).click();
    const frame = page.locator('iframe');
    assert.equal(await frame.getAttribute('sandbox'), 'allow-scripts');
    assert.equal(await frame.getAttribute('referrerpolicy'), 'no-referrer');
    assert.equal(await frame.getAttribute('src'), base + src);
    await page.locator('eld-docs-catalog-search').first().evaluate(el => {
      const next = el.nextSibling;
      el.remove();
      next.before(el);
    });
    const start = page.locator('#start');
    await start.focus();
    await page.keyboard.press('/');
    const input = page.getByRole('combobox',{name:'Search runtime'});
    assert.ok(await input.evaluate(el => el.matches(':focus')));
    await input.fill('BuildPlan');
    assert.match(await page.getByRole('option').first().innerText(), /BuildPlan/);
    await input.press('ArrowDown');
    assert.equal(await input.getAttribute('aria-activedescendant'), 'row-1');
    await input.press('Escape');
    assert.ok(await start.evaluate(el => el.matches(':focus')));
    await input.fill('BuildPlan');
    await input.press('Enter');
    const events = await page.evaluate(() => window.events);
    assert.deepEqual(events[0], ['eld-preview',true,base + src]);
    assert.equal(events[1][0], 'eld-navigate');
    assert.equal(events[1][1], true);
    const summary = page.locator('eld-docs-catalog-switcher summary');
    await summary.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.locator('eld-docs-catalog-switcher a:focus').innerText(), '2.0');
    await page.keyboard.press('Escape');
    assert.ok(await summary.evaluate(el => el.matches(':focus')));
    assert.deepEqual(errors, []);
    console.log(width, colorScheme, 'raw / light DOM / accessibility snapshot lengths:', raw.length, before.length, upgraded.length);
    await page.close();
  }
} finally {
  await browser.close();
  await rm(dir, {recursive:true});
}
