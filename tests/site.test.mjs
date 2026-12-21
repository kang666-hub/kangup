// 網站結構檢查：node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const works = JSON.parse(readFileSync(path.join(ROOT, 'data/works.json'), 'utf8'));
const TRACKS = ['fpv', 'boxing', 'engineering'];

test('works.json 每筆都有必要欄位且型別正確', () => {
  assert.ok(Array.isArray(works) && works.length > 0);
  for (const w of works) {
    for (const k of ['id', 'title', 'desc', 'track', 'thumb', 'href']) {
      assert.equal(typeof w[k], 'string', `${w.id}.${k}`);
    }
    assert.ok(w.id && w.title && w.href, `${w.id} 缺必填內容`);
    assert.equal(typeof w.featured, 'boolean', `${w.id}.featured`);
    assert.equal(typeof w.order, 'number', `${w.id}.order`);
  }
});

test('id 不重複、track 合法', () => {
  const ids = works.map((w) => w.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const w of works) assert.ok(TRACKS.includes(w.track), `${w.id} track=${w.track}`);
});

test('thumb 非空時放在 assets/works/ 底下、是 jpg；href 不含 ?（追蹤參數）', () => {
  for (const w of works) {
    if (w.thumb) assert.match(w.thumb, /^assets\/works\/[\w.-]+\.jpg$/, `${w.id} thumb=${w.thumb}`);
    assert.ok(!w.href.includes('?'), `${w.id} href 含 ?：${w.href}`);
    assert.match(w.href, /^https:\/\/(www\.)?(instagram\.com|kang666-hub\.github\.io)\//, `${w.id} href 不是預期的網址`);
  }
});

test('每個 thumb 都有對應的 _sm 小縮圖（192×108 jpg）', () => {
  const dims = (file) => {                                                   // 讀 JPEG 的 SOF 區段取得寬高
    const b = readFileSync(file);
    let i = 2;
    while (i < b.length) {
      assert.equal(b[i], 0xff, '不是有效的 JPEG');
      const m = b[i + 1];
      const len = b.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      i += 2 + len;
    }
    throw new Error('找不到 SOF');
  };
  for (const w of works.filter((x) => x.thumb)) {
    const sm = w.thumb.replace(/\.jpg$/i, '_sm.jpg');
    assert.notEqual(sm, w.thumb, `${w.id} thumb 不是 .jpg`);
    const f = path.join(ROOT, sm);
    assert.ok(existsSync(f), `${w.id} 缺小縮圖 ${sm}（執行 make_thumb_sm.py）`);
    assert.deepEqual(dims(f), [192, 108], `${w.id} 小縮圖尺寸不是 192×108`);
  }
});

test('featured 的 order 不重複', () => {
  const orders = works.filter((w) => w.featured).map((w) => w.order);
  assert.equal(new Set(orders).size, orders.length);
});

test('thumb 若有填，檔案必須存在', () => {
  for (const w of works.filter((x) => x.thumb)) {
    assert.ok(existsSync(path.join(ROOT, w.thumb)), `${w.id} thumb 不存在`);
  }
});

test('三個頁面引用的本地檔案都存在', () => {
  const pages = ['index.html', 'fpv/index.html', 'tools/index.html'];
  for (const page of pages) {
    const file = path.join(ROOT, page);
    const html = readFileSync(file, 'utf8');
    const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1])
      .filter((r) => !/^(https?:|mailto:|#|data:)/.test(r));
    assert.ok(refs.length > 0);
    for (const ref of refs) {
      const clean = ref.split('#')[0].split('?')[0];
      if (!clean) continue;
      let target = path.resolve(path.dirname(file), clean);
      if (clean.endsWith('/') ) target = path.join(target, 'index.html');
      assert.ok(existsSync(target), `${page} 引用不存在：${ref}`);
    }
  }
});

test('程式碼中沒有刪除檔案的呼叫', () => {
  // 用字串拼接組出樣式，避免測試檔自己被掃到
  const names = ['unl' + 'ink', 'rm' + 'Sync', 'rm' + 'dir', 'rm' + '\\(', 'rm' + ' -', 'remove' + 'Sync'];
  const pattern = new RegExp(names.join('|'));
  const files = [];
  const walk = (d) => {
    for (const n of readdirSync(d)) {
      if (n === '.git' || n === 'node_modules') continue;
      const p = path.join(d, n);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(js|mjs|html)$/.test(n)) files.push(p);
    }
  };
  walk(ROOT);
  assert.ok(files.length >= 5);
  for (const f of files) {
    assert.ok(!pattern.test(readFileSync(f, 'utf8')), `${path.relative(ROOT, f)} 含刪除呼叫`);
  }
});

// ── 自架字型（v0.4）──
const HTMLS = ['index.html', 'fpv/index.html', 'tools/index.html'];
const FONT_DIR = path.join(ROOT, 'assets/fonts');

test('三頁沒有 Google Fonts 的連線', () => {
  for (const f of HTMLS) {
    const t = readFileSync(path.join(ROOT, f), 'utf8');
    assert.ok(!/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(t), `${f} 還在用 Google Fonts`);
  }
  assert.ok(!/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(readFileSync(path.join(ROOT, 'css/style.css'), 'utf8')));
});

test('assets/fonts/ 的 woff2 都存在且合計 < 150 KB', () => {
  const need = ['press-start-2p.woff2', 'noto-sans-tc-wght.woff2'];
  for (const n of need) assert.ok(existsSync(path.join(FONT_DIR, n)), `缺 ${n}`);
  const total = readdirSync(FONT_DIR).filter((n) => n.endsWith('.woff2'))
    .reduce((s, n) => s + statSync(path.join(FONT_DIR, n)).size, 0);
  assert.ok(total < 150 * 1024, `woff2 合計 ${total} bytes`);
});

test('preload 的字型網址與 @font-face 一致，且帶 crossorigin', () => {
  const css = readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  for (const f of HTMLS) {
    const t = readFileSync(path.join(ROOT, f), 'utf8');
    const pre = f === 'index.html' ? '' : '../';
    for (const n of ['press-start-2p.woff2', 'noto-sans-tc-wght.woff2']) {
      const tag = t.match(new RegExp(`<link rel="preload"[^>]*href="${pre}assets/fonts/${n}"[^>]*>`));
      assert.ok(tag && /crossorigin/.test(tag[0]) && /as="font"/.test(tag[0]), `${f} 缺 ${n} 的 preload`);
      assert.ok(css.includes(`../assets/fonts/${n}`), `style.css 沒有 ${n}`);
    }
  }
});

test('全站文字的字元都在 Noto 子集內（chars.json 由 make_fonts.py 從 woff2 讀出）', () => {
  const shipped = new Set(JSON.parse(readFileSync(path.join(FONT_DIR, 'chars.json'), 'utf8'))['noto-sans-tc-wght.woff2']);
  const files = [...HTMLS, 'js/i18n.js', 'data/works.json', '404.html'].filter((f) => existsSync(path.join(ROOT, f)));
  const lack = new Set();
  for (const f of files) {
    for (const ch of readFileSync(path.join(ROOT, f), 'utf8')) {
      if (/\s/.test(ch) || ch.codePointAt(0) >= 0x1f000) continue;     // emoji 由系統字型顯示
      if (!shipped.has(ch)) lack.add(ch);
    }
  }
  assert.equal([...lack].join(''), '', '子集缺字，請執行 python3 make_fonts.py');
});

// ── SEO／分享／404／外連（v0.4 B）──
const read = (f) => readFileSync(path.join(ROOT, f), 'utf8');
const PAGE_URL = { 'index.html': 'https://kangup.com/', 'fpv/index.html': 'https://kangup.com/fpv/', 'tools/index.html': 'https://kangup.com/tools/' };

test('三頁都有 canonical、hreflang、og／twitter、theme-color、apple-touch-icon', () => {
  for (const f of HTMLS) {
    const t = read(f); const u = PAGE_URL[f];
    assert.ok(t.includes(`<link rel="canonical" href="${u}">`), `${f} canonical`);
    assert.ok(t.includes(`hreflang="zh-Hant" href="${u}"`) && t.includes(`hreflang="en" href="${u}?lang=en"`) && t.includes(`hreflang="x-default" href="${u}"`), `${f} hreflang`);
    for (const k of ['og:image" content="https://kangup.com/assets/og_1200x630.png', 'og:image:width" content="1200', 'og:image:height" content="630', 'og:image:alt"', 'twitter:card" content="summary_large_image', 'twitter:title"', 'twitter:description"', 'twitter:image" content="https://kangup.com/assets/og_1200x630.png', 'theme-color" content="#07070d']) {
      assert.ok(t.includes(k), `${f} 缺 ${k}`);
    }
    assert.match(t, /<link rel="apple-touch-icon" href="(\.\.\/)?assets\/apple-touch-icon\.png">/, `${f} apple-touch-icon`);
  }
});

test('首頁 JSON-LD 可 parse 且為 Person', () => {
  const m = read('index.html').match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/);
  assert.ok(m);
  const j = JSON.parse(m[1]);
  assert.equal(j['@type'], 'Person'); assert.equal(j.name, 'KANG'); assert.equal(j.url, 'https://kangup.com/');
  assert.ok(j.sameAs.length && j.knowsAbout.length === 3);
});

test('robots.txt、sitemap.xml、404.html、分享圖、圖示都存在；sitemap 三頁含 hreflang', () => {
  for (const f of ['robots.txt', 'sitemap.xml', '404.html', 'assets/og_1200x630.png', 'assets/apple-touch-icon.png', 'apple-touch-icon.png', 'favicon.ico', 'js/notfound.js']) assert.ok(existsSync(path.join(ROOT, f)), `缺 ${f}`);
  assert.match(read('robots.txt'), /Sitemap: https:\/\/kangup\.com\/sitemap\.xml/);
  const sm = read('sitemap.xml');
  for (const u of Object.values(PAGE_URL)) assert.ok(sm.includes(`<loc>${u}</loc>`) && sm.includes(`hreflang="en" href="${u}?lang=en"`), u);
  const png = readFileSync(path.join(ROOT, 'assets/og_1200x630.png'));
  assert.equal(png.readUInt32BE(16), 1200); assert.equal(png.readUInt32BE(20), 630);
});

test('404.html 用絕對路徑（任何深度的網址都能載入）且本地檔案都存在', () => {
  const t = read('404.html');
  for (const m of t.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
    const rel = m[1].replace(/^\//, '');
    if (rel) assert.ok(existsSync(path.join(ROOT, rel)), `404.html 引用不存在：${m[1]}`);
  }
  assert.ok(!/(?:href|src)="(?!\/|https?:|mailto:|#)/.test(t), '404.html 有相對路徑');
});

test('站外連結（instagram／github.io）都有 target=_blank rel=noopener；mailto 不加', () => {
  for (const f of [...HTMLS, '404.html']) {
    for (const m of read(f).matchAll(/<a\b[^>]*>/g)) {
      const tag = m[0];
      if (/href="https?:\/\/[^"]*(instagram\.com|github\.io)/.test(tag)) assert.ok(/target="_blank"/.test(tag) && /rel="noopener"/.test(tag), `${f}：${tag}`);
      if (/href="mailto:/.test(tag)) assert.ok(!/target=/.test(tag), `${f} mailto 不該有 target`);
    }
  }
  const w = read('js/works.js');
  assert.equal((w.match(/a\.target = '_blank'; a\.rel = 'noopener';/g) || []).length, 3, 'works.js 三處產生的連結');
});

test('P1／P3 面板按鈕指向指定 Reel', () => {
  const t = read('index.html');
  assert.match(t, /href="https:\/\/www\.instagram\.com\/reel\/DaVFT9dg4Uy\/"[^>]*data-i18n="p1\.cta"/);
  assert.match(t, /href="https:\/\/www\.instagram\.com\/reel\/DdTq23DAR59\/"[^>]*data-i18n="p3\.cta"/);
  assert.match(t, /href="fpv\/"[^>]*data-i18n="p2\.cta"/);
});

test('主視覺與選角圖有尺寸；主視覺 fetchpriority／decoding；無行內 style；平滑捲動包在 no-preference', () => {
  const t = read('index.html');
  assert.match(t, /<img src="assets\/kang_banner_anim_v2\.gif" width="1024" height="512" fetchpriority="high" decoding="async"/);
  for (const m of t.matchAll(/<img class="still"[^>]*>/g)) assert.match(m[0], /width="\d+" height="\d+"/);
  for (const f of HTMLS) assert.ok(!/ style="/.test(read(f)), `${f} 還有行內 style`);
  assert.match(read('css/style.css'), /@media \(prefers-reduced-motion:no-preference\)\{html\{scroll-behavior:smooth\}\}/);
  assert.ok(!/^html\{scroll-behavior/m.test(read('css/style.css')));
});

test('每個 module script 前都有對應的 modulepreload', () => {
  for (const f of [...HTMLS, '404.html']) {
    const t = read(f);
    for (const m of t.matchAll(/<script type="module" src="([^"]+)">/g)) assert.ok(t.includes(`<link rel="modulepreload" href="${m[1]}">`), `${f} 缺 ${m[1]} 的 modulepreload`);
  }
});

// ── /fpv/notes/ 文章區（第一階段）──
const NOTE_PAGES = ['fpv/notes/index.html', 'fpv/notes/template/index.html'];

test('文章區兩頁：單一 h1、meta description 非空、og 標籤、不載入站上 JS／像素字型', () => {
  for (const f of NOTE_PAGES) {
    const t = read(f);
    assert.equal((t.match(/<h1[\s>]/g) || []).length, 1, `${f} h1 數量`);
    const d = t.match(/<meta name="description" content="([^"]*)"/);
    assert.ok(d && d[1].trim().length > 0, `${f} meta description`);
    for (const k of ['og:title', 'og:description', 'og:image', 'og:url', 'twitter:card']) assert.ok(t.includes(k), `${f} 缺 ${k}`);
    assert.ok(!/<script/.test(t), `${f} 不該有 script`);
    assert.ok(!/press-start|style\.css/.test(t), `${f} 不該套像素風`);
    assert.match(t, /<html lang="zh-Hant">/);
  }
});

test('文章區引用的本地檔案都存在', () => {
  for (const f of NOTE_PAGES) {
    const file = path.join(ROOT, f);
    for (const m of read(f).replace(/<!--[\s\S]*?-->/g, '').matchAll(/(?:src|href)="([^"]+)"/g)) {
      const r = m[1];
      if (/^(https?:|mailto:|#|data:)/.test(r)) continue;
      const clean = r.split('#')[0].split('?')[0];
      if (!clean) continue;
      let target = path.resolve(path.dirname(file), clean);
      if (clean.endsWith('/')) target = path.join(target, 'index.html');
      assert.ok(existsSync(target), `${f} 引用不存在：${r}`);
    }
  }
});

test('模板頁 noindex 且不在 sitemap；索引頁不 noindex、在 sitemap、不連到模板', () => {
  assert.match(read('fpv/notes/template/index.html'), /<meta name="robots" content="noindex">/);
  const idx = read('fpv/notes/index.html');
  assert.ok(!/noindex/.test(idx.replace(/<!--[\s\S]*?-->/g, '')), '索引頁不該 noindex');
  assert.ok(!/template/.test(idx.replace(/<!--[\s\S]*?-->/g, '')), '索引頁不該連到模板');
  const sm = read('sitemap.xml');
  assert.ok(sm.includes('<loc>https://kangup.com/fpv/notes/</loc>'));
  assert.ok(!/template/.test(sm), 'sitemap 不該含模板頁');
});

test('模板頁含：結論、English Summary、相關連結', () => {
  const t = read('fpv/notes/template/index.html');
  for (const k of ['>結論<', 'English Summary', '>相關連結<', 'lang="en"']) assert.ok(t.includes(k), `模板缺 ${k}`);
});

test('首頁有連到 fpv/notes/ 的入口', () => {
  assert.match(read('index.html'), /<a class="card" href="fpv\/notes\/">/);
});
