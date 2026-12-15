import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { renderCards } from './dist/index.js';

const dir = await mkdtemp(join(tmpdir(), 'elide-cards-'));
try {
  const card = { kind: 'Code', title: 'Hello, Elide', language: 'typescript', source: 'const x = "</pre>"' };
  const cards = await renderCards({
    index: card, duplicate: card,
    guide: { kind: 'Guide', theme: 'light', title: 'Introduction à Elide '.repeat(15) },
    api: { kind: 'API', title: 'org.example.Shapes', source: 'public class Shapes {}', language: 'java' },
  }, dir, new URL('https://example.org/cards/'));
  assert.deepEqual(cards.index, cards.duplicate);
  const urls = new Set(Object.values(cards).map(image => image.url));
  assert.equal(urls.size, 3);
  await Promise.all([...urls].map(async url => {
    const png = await readFile(join(dir, url.split('/').pop()));
    assert.equal(png.readUInt32BE(16), 1200);
    assert.equal(png.readUInt32BE(20), 630);
  }));
} finally {
  await rm(dir, { recursive: true });
}
