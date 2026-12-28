import { codeLinesClasses } from '@elide-dev/components/styles';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { chromium } from 'playwright';
import { ElideLogo } from '@elide-dev/brand/logo';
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

/** The colors a language is known by, as GitHub's linguist draws them. */
const languageColor: Record<string, string> = {
  java: '#b07219', kotlin: '#a97bff', javascript: '#f1e05a', typescript: '#3178c6', python: '#3572a5', ruby: '#701516',
  rust: '#dea584', go: '#00add8', swift: '#f05138', shell: '#89e051', html: '#e34c26', css: '#663399',
};
const languageName: Record<string, string> = {
  javascript: 'JavaScript', typescript: 'TypeScript', html: 'HTML', css: 'CSS', js: 'JavaScript', ts: 'TypeScript',
};

export function SocialCard({ card, code }: { card: Card; code?: HighlightedCode | undefined }) {
  const preview = code?.lines.slice(0, 3).map((line, index) => ({
    number: line.number ?? index + 1,
    tokens: line.tokens,
  }));
  const id = card.language?.toLowerCase();
  const language = id && (languageName[id] ?? id.charAt(0).toUpperCase() + id.slice(1));
  const lines = card.source?.split('\n').length ?? 0;
  return <main style={{ '--language': (id && languageColor[id]) || 'var(--card-accent)' } as React.CSSProperties}>
    <header><ElideLogo height={40} variant="blend" /></header>
    <section style={{ '--characters': Math.max(1, Array.from(card.title).length) } as React.CSSProperties}>
      <p><b>{card.kind}</b></p>
      <h1 dir="auto">{card.title}</h1>
      {preview && <pre className={codeLinesClasses.lines}>{preview.map(line =>
        <div key={line.number}>{line.tokens.map((token, j) =>
          <span key={j} className={token.style?.className}>{token.text}</span>)}</div>)}</pre>}
    </section>
    <footer>
      {language ? <><i />{language}</> : 'Documentation'}
      {lines > 3 && <span>{lines} lines</span>}
    </footer>
  </main>;
}

// The same flat ground and ink as the report cards (@elide-dev/apidocs), so that color is left for the code.
const css = `
  * { box-sizing:border-box }
  html { --card-bg:#161d1f; --card-panel:#1d2527; --card-fg:#dde4e2; --card-muted:#a2aeb0; --card-rule:#313b3e; --card-accent:#b5abe7 }
  html.light { --card-bg:#e8eeeb; --card-panel:#f2f6f4; --card-fg:#1f292d; --card-muted:#4d595c; --card-rule:#cbd6d1; --card-accent:#5b4994 }
  body { margin:0; color:var(--card-fg); background:var(--card-bg) }
  main { height:630px; position:relative; overflow:hidden; padding:44px 56px 46px;
    display:flex; flex-direction:column; justify-content:space-between; background:var(--card-bg) }
  main::after { content:""; position:absolute; inset:auto 0 0; height:12px; background:var(--language) }
  header { display:flex; align-items:center; height:40px }
  p { margin:0 0 14px; font:500 23px var(--eld-font-sans); color:var(--card-muted) }
  p b { font-weight:600; color:var(--card-accent); margin-right:12px }
  h1 { font:600 84px/1.06 var(--eld-font-display); letter-spacing:-.03em; margin:0;
    overflow-wrap:anywhere; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:3; overflow:hidden }
  section:has(pre) h1 { font-size:68px; -webkit-line-clamp:2 }
  /* Fit long titles in the available lines, with fixed sizes above as fallback. */
  @supports (font-size:calc(1px / 1px * 1rem)) {
    h1 { font-size:clamp(50px,calc((100vw - 112px) / 1px * 5px / var(--characters)),84px) }
    section:has(pre) h1 { font-size:clamp(42px,calc((100vw - 112px) / 1px * 3.3px / var(--characters)),68px) }
  }
  pre.eld-lines { font:500 30px/1.4 var(--eld-font-mono); color:var(--code-syntax-default);
    background:var(--code-background); border:1px solid var(--code-border); margin:26px 0 0;
    width:100%; padding:20px 28px; border-radius:14px }
  pre div { overflow:hidden; white-space:pre; text-overflow:ellipsis }
  footer { display:flex; align-items:center; font:600 21px var(--eld-font-sans); color:var(--card-fg) }
  footer i { width:13px; height:13px; border-radius:50%; background:var(--language); margin-right:10px }
  footer span { font-weight:500; color:var(--card-muted); margin-left:12px }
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
