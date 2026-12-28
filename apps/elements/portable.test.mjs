import assert from 'node:assert/strict';
import { build } from 'vite';
import { chromium, firefox, webkit } from 'playwright';

const result = await build({
  configFile: false,
  define: { 'process.env.NODE_ENV': '"production"' },
  build: { write: false, lib: { entry: 'portable.jsx', name: 'fixture', formats: ['iife'] } },
});
const script = (Array.isArray(result) ? result[0] : result).output[0].code;
for (const name of (process.env.BROWSERS ?? 'chromium').split(',')) {
  const browser = await ({ chromium, firefox, webkit })[name].launch();
  try {
    const page = await browser.newPage({ hasTouch: true });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('https://fixture.test/', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }));
    await page.goto('https://fixture.test/');
    await page.addScriptTag({ content: script });
    assert.deepEqual(await page.evaluate(async () => {
      const pair = await Promise.all(['dark', 'light'].map(theme => fixture.mount(theme)));
      const details = [];
      for (const { island, update } of pair) {
        const logo = island.mount.querySelector('eld-logo');
        await update(48);
        await logo.updateComplete;
        details.push([island.surface.dataset.theme, island.mount.textContent,
          logo.shadowRoot.querySelector('svg').getAttribute('height'), island.portal.textContent]);
        island.dispose();
        island.dispose();
      }
      return [details, document.body.childElementCount, localStorage.length,
        document.documentElement.hasAttribute('data-theme'), !!customElements.get('eld-logo'),
        !!customElements.get('vendor-widget')];
    }), [[['dark','dark','48','Overlay'], ['light','light','48','Overlay']], 0, 0, false, false, false]);
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { value: {
        writeText(text) {
          if (window.copied) throw new Error('denied');
          window.copied = text;
        },
      } });
      fixture.installCommand();
    });
    const copy = page.getByRole('button', { name: 'Copy command' });
    const snapshot = await page.locator("eld-copy-command").ariaSnapshot();
    assert.equal((snapshot.match(/button "Copy command"/g) ?? []).length, 1);
    assert.ok(snapshot.length < 250, snapshot);
    await copy.press('Enter');
    await page.getByRole('status').filter({ hasText: 'Copied' }).waitFor();
    assert.equal(await page.evaluate(() => window.copied), 'bun add @elide-dev/components');
    await copy.press('Space');
    await page.getByRole('status').filter({ hasText: 'Copy failed' }).waitFor();
    assert.equal(await page.evaluate(() => !!customElements.get('eld-copy-command')), false);
    await page.evaluate(() => fixture.installCode());
    assert.equal(await page.locator("eld-code-block .tk-keyword").textContent(), "<script>");
    assert.equal(await page.locator("eld-terminal code").textContent(), "ready");
    const recording = page.getByRole("region", { name: "Terminal recording" });
    await recording.getByRole("button", { name: "Play" }).press("Enter");
    await recording.getByText("start done", { exact: false }).first().waitFor();
    await recording.getByRole("button", { name: "Restart" }).click();
    assert.equal((await recording.locator("code").textContent()).trim(), "start");

    // An offscreen recording advances with a visible peer. Its next paint
    // should include all elapsed output without replaying the intermediate frame.
    const player = page.locator('eld-playback');
    await player.scrollIntoViewIfNeeded();
    const paints = await player.evaluate(async player => {
      const show = visible => new Promise(resolve => {
        player.style.transform = visible ? '' : 'translateY(200vh)';
        const observer = new IntersectionObserver(([entry]) => {
          if (entry.isIntersecting !== visible) return;
          observer.disconnect();
          requestAnimationFrame(resolve);
        });
        observer.observe(player);
      });
      await show(false);
      const code = player.shadowRoot.querySelector('code');
      const output = [];
      const changes = new MutationObserver(() => output.push(code.textContent.trim()));
      changes.observe(code, { subtree: true, characterData: true, childList: true });
      player.shadowRoot.querySelector('button').click();
      const peer = fixture.createPlayback({ duration: player.cast.duration });
      await new Promise(resolve => {
        peer.subscribe(state => { if (state.ended) resolve(); });
        peer.play();
      });
      peer.dispose();
      const hidden = code.textContent.trim();
      await show(true);
      changes.disconnect();
      return { hidden, output };
    });
    assert.deepEqual(paints, { hidden: 'start', output: ['start done'] });

    // UI bundles its clock, while Lit imports code-core separately. They must
    // still use one native frame and release it only when the last client exits.
    const frames = await player.evaluate(async player => {
      player.cast = { ...player.cast, duration: 60 };
      await player.updateComplete;
      const request = window.requestAnimationFrame;
      const cancel = window.cancelAnimationFrame;
      let requests = 0;
      let cancellations = 0;
      window.requestAnimationFrame = callback => { requests++; return request.call(window, callback); };
      window.cancelAnimationFrame = id => { cancellations++; cancel.call(window, id); };

      const peers = Array.from({ length: 16 }, () => fixture.createPlayback({ duration: 60 }));
      const start = await new Promise(resolve => fixture.getFrameClock().requestFrame(time => {
        for (const peer of peers) peer.play();
        player.shadowRoot.querySelector('button').click();
        resolve(time);
      }));
      const end = await new Promise(resolve => request.call(window, resolve));
      const synchronized = peers.every(peer => peer.getState().time === (end - start) / 1000);
      for (const peer of peers) peer.dispose();
      const beforeDisconnect = cancellations;
      player.remove();
      window.requestAnimationFrame = request;
      window.cancelAnimationFrame = cancel;
      return { requests, synchronized, beforeDisconnect, cancellations };
    });
    // One start frame, one tick and one pending frame cancelled on disconnect.
    assert.deepEqual(frames, { requests: 3, synchronized: true, beforeDisconnect: 0, cancellations: 1 });

    await page.evaluate(() => fixture.installSelect());
    const picker = page.getByRole('combobox', { name: 'Runtime' });
    const form = page.locator('form');
    const state = () => form.evaluate(f => [f.checkValidity(), new FormData(f).get('runtime')]);
    await picker.waitFor();
    assert.deepEqual(await state(), [false, '']);
    await picker.focus();
    await picker.press('b');
    assert.deepEqual(await state(), [true, 'bun']);
    await picker.selectOption('node');
    assert.deepEqual(await state(), [true, 'node']);
    await form.evaluate(f => f.reset());
    assert.deepEqual(await state(), [false, '']);
    await page.locator('eld-select').evaluate(async el => { el.disabled = true; await el.updateComplete; });
    assert.deepEqual(await state(), [true, null]);
    await page.evaluate(() => fixture.installNumbers());
    const card = page.locator('eld-number-card');
    const value = card.locator('data');
    assert.equal(await value.getAttribute('value'), '24101');
    assert.equal(await value.locator('[aria-hidden]').textContent(), '24k');
    assert.match(await card.ariaSnapshot(), /24,101/);
    await value.hover();
    const hint = card.getByRole('tooltip');
    assert.equal(await hint.textContent(), '24,101\u00a0ms');
    await page.mouse.move(0, 0);
    await hint.waitFor({ state: 'hidden' });
    await value.focus();
    await hint.waitFor();
    await card.evaluate(async el => { el.value++; await el.updateComplete; });
    assert.equal(await hint.textContent(), '24,102\u00a0ms');
    await page.keyboard.press('Escape');
    await hint.waitFor({ state: 'hidden' });
    await value.tap();
    await hint.waitFor();
    await page.getByRole('link', { name: '24,101' }).focus();
    const count = page.locator('eld-summary-number');
    assert.equal(await count.locator('[tabindex]').count(), 0);
    await count.getByRole('tooltip').waitFor();
    await count.evaluate(async el => { el.lang = 'ja'; await el.updateComplete; });
    assert.equal(await count.locator('[aria-hidden]').textContent(), '2.4万');
    await count.evaluate(async el => { el.lang = 'not valid'; await el.updateComplete; });
    assert.equal(await count.locator('[aria-hidden]').textContent(), '24k');
    await count.evaluate(async el => { el.exact = true; await el.updateComplete; });
    assert.equal(await count.locator('data').textContent(), '24,101');
    assert.equal(await count.locator('[popover]').count(), 0);
    await count.evaluate(async el => { el.setAttribute('value', ''); await el.updateComplete; });
    assert.equal(await count.locator('[part=body]').textContent(), '—');
    assert.deepEqual(errors, []);
    console.log(name, 'portable checks passed');
  } finally {
    await browser.close();
  }
}
