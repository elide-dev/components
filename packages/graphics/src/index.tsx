import { codeLinesClasses } from '@elide-dev/components/styles';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { chromium } from 'playwright';
import { ElideLogo } from '@elide-dev/components/components/elide-logo';
import { highlightCode, type HighlightedCode } from '@elide-dev/components/components/shiki';

export interface Card {
  kind: 'Guide' | 'API' | 'Code';
  title: string;
  language?: string;
  source?: string;
  theme?: 'dark' | 'light';
}

const width = 1200, height = 630;
const asset = (specifier: string) => readFile(new URL(import.meta.resolve(specifier)));

async function font(id: string, family: string) {
  const bytes = await asset('@fontsource-variable/' + id + '/files/' + id + '-latin-wght-normal.woff2');
  return `@font-face{font-family:"${family} Variable";font-weight:100 900;src:url(data:font/woff2;base64,${bytes.toString('base64')})}`;
}

export function SocialCard({ card, code }: { card: Card; code?: HighlightedCode | undefined }) {
  const preview = code?.lines.slice(0, 3).map((line, index) => ({
    number: line.number ?? index + 1,
    tokens: line.tokens,
  }));
  return <main>
    <header><ElideLogo height={50} variant="blend" /><span>{card.kind}</span></header>
    <section style={{ '--characters': Math.max(1, Array.from(card.title).length) } as React.CSSProperties}>
      <h1 dir="auto">{card.title}</h1>
      {preview && <pre className={codeLinesClasses.lines}>{preview.map(line =>
        <div key={line.number}>{line.tokens.map((token, j) =>
          <span key={j} className={token.style?.className}>{token.text}</span>)}</div>)}</pre>}
    </section>
    <footer>ELIDE / {card.language?.toUpperCase() || 'DOCUMENTATION'}</footer>
  </main>;
}

const css = `
  * { box-sizing:border-box }
  body { margin:0; color:var(--foreground); background:var(--background) }
  main { height:630px; position:relative; overflow:hidden; padding:58px 72px;
    display:flex; flex-direction:column; justify-content:space-between;
    background:radial-gradient(ellipse at 103% 4%, color-mix(in srgb,var(--eld-accent-violet) 36%, transparent), transparent 58%) }
  @supports (background-image:light-dark(linear-gradient(white,black),none)) {
    main { background-image:light-dark(
      radial-gradient(ellipse at 103% 4%,color-mix(in srgb,var(--eld-brand-magenta) 17%,transparent),transparent 60%),
      radial-gradient(ellipse at 103% 4%,color-mix(in srgb,var(--eld-accent-violet) 36%,transparent),transparent 58%)) }
  }
  main::after { content:""; position:absolute; inset:auto 0 0; height:10px;
    background:linear-gradient(100deg,var(--eld-brand-purple),var(--eld-brand-magenta)) }
  header, footer { display:flex; justify-content:space-between; align-items:center;
    font:600 22px var(--eld-font-mono); letter-spacing:.08em }
  header span { padding:8px 20px; border-radius:40px; border:1px solid currentColor }
  h1 { font:700 84px/1.04 var(--eld-font-display); letter-spacing:-.023em; margin:0;
    overflow-wrap:anywhere; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:3; overflow:hidden }
  section:has(pre) h1 { font-size:68px; -webkit-line-clamp:2 }
  /* Fit long titles in the available lines, with fixed sizes above as fallback. */
  @supports (font-size:calc(1px / 1px * 1rem)) {
    h1 { font-size:clamp(50px,calc((100vw - 144px) / 1px * 5px / var(--characters)),84px) }
    section:has(pre) h1 { font-size:clamp(42px,calc((100vw - 144px) / 1px * 3.3px / var(--characters)),68px) }
  }
  pre.eld-lines { font:500 31px/1.38 var(--eld-font-mono); color:var(--code-syntax-default);
    background:var(--code-background); border:1px solid var(--code-border); margin:24px 0 0;
    width:100%; padding:21px 30px; border-radius:18px }
  pre div,footer { overflow:hidden; white-space:pre; text-overflow:ellipsis }
  footer { color:var(--muted-foreground); display:block }
`;

/** Render a batch in a single isolated browser. Keys are apidocs page paths without .html. */
export async function renderCards(cards: Record<string, Card>, directory: string, publicUrl: URL) {
  if (!/^https?:$/.test(publicUrl.protocol) || !publicUrl.pathname.endsWith('/')) {
    throw new Error('Expected an HTTP(S) directory URL ending in /');
  }
  const styles = (await Promise.all([
    asset('@elide-dev/tokens/tokens.css'), asset('@elide-dev/components/code-surface.css'),
    font('instrument-sans', 'Instrument Sans'), font('jetbrains-mono', 'JetBrains Mono'),
  ])).join('\n') + css;
  await mkdir(directory, { recursive: true });
  const images: Record<string, { url: string; alt: string; width: number; height: number }> = Object.create(null);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.route('**/*', route => route.abort());
    for (const [key, card] of Object.entries(cards)) {
      const code = card.source ? await highlightCode(card.source, card.language) : undefined;
      const markup = renderToStaticMarkup(<SocialCard card={card} code={code} />);
      const theme = card.theme === 'light' ? 'light' : 'dark';
      const html = `<!doctype html><html class="${theme}" data-theme="${theme}"><style>${styles}</style><body>${markup}</body></html>`;
      const name = createHash('sha256').update(browser.version()).update(html).digest('hex') + '.png';
      const path = join(directory, name);
      const cached = await readFile(path).catch(() => null);
      if (!cached?.subarray(-8).equals(Buffer.from('49454e44ae426082', 'hex'))) {
        await page.setContent(html);
        await page.evaluate(async () => { await document.fonts.ready; });
        await writeFile(path, await page.screenshot());
      }
      images[key] = { url: new URL(name, publicUrl).href, width, height, alt: card.kind + ' · ' + card.title };
    }
    return images;
  } finally {
    await browser.close();
  }
}
