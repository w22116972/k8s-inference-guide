// Post-build checks on dist/: internal links & anchors resolve, no runtime external
// dependencies, every expected figure present, every page has one <h1>, no TODO placeholders,
// every Mermaid figure has a source and a text alternative.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';

const DIST = resolve('dist');
const BASE = (process.env.BASE_PATH || '/').replace(/\/?$/, '/');
const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(p); } })(DIST);
const html = files.filter((f) => f.endsWith('.html'));
const errors = [];
const idsByFile = new Map();
for (const f of html) {
  const s = readFileSync(f, 'utf8');
  idsByFile.set(f, new Set([...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
}

function resolveTarget(fromFile, url) {
  let path = url.split('#')[0].split('?')[0];
  if (!path) return fromFile;
  if (path.startsWith('/')) {
    if (!path.startsWith(BASE)) return null;
    path = join(DIST, path.slice(BASE.length));
  } else path = resolve(dirname(fromFile), path);
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
  return path;
}

const vizSeen = new Set();
for (const f of html) {
  const s = readFileSync(f, 'utf8');
  const rel = f.slice(DIST.length);
  // external runtime resources
  for (const m of s.matchAll(/<(script|link|img|iframe)[^>]+(?:src|href)="(https?:)?\/\/[^"]+"/g)) {
    if (m[1] === 'link' && /rel="(canonical|alternate)"/.test(m[0])) continue;
    errors.push(`${rel}: external runtime resource ${m[0].slice(0, 120)}`);
  }
  // internal links
  for (const m of s.matchAll(/\s(href|src)="([^"]+)"/g)) {
    const url = m[2];
    if (/^(https?:|mailto:|data:|javascript:)/.test(url)) continue;
    const target = resolveTarget(f, url);
    if (target === null) { errors.push(`${rel}: link outside base ${url}`); continue; }
    if (!existsSync(target)) { errors.push(`${rel}: broken link ${url}`); continue; }
    const hash = url.includes('#') ? url.split('#')[1] : '';
    if (hash && target.endsWith('.html')) {
      const ids = idsByFile.get(target);
      if (ids && !ids.has(decodeURIComponent(hash))) errors.push(`${rel}: missing anchor ${url}`);
    }
  }
  const h1 = (s.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) errors.push(`${rel}: expected exactly one <h1>, found ${h1}`);
  if (/\bTODO\b|lorem ipsum/i.test(s)) errors.push(`${rel}: placeholder text found`);
  if (!/<html lang="zh-Hant-TW"/.test(s)) errors.push(`${rel}: missing lang`);
  for (const m of s.matchAll(/id="viz-([a-z]\d+)"/g)) {
    if (vizSeen.has(m[1].toUpperCase())) errors.push(`${rel}: figure ${m[1]} used on more than one page`);
    vizSeen.add(m[1].toUpperCase());
  }
  for (const m of s.matchAll(/class="mermaid-host" data-mermaid="([^"]*)"/g)) if (!m[1].trim()) errors.push(`${rel}: empty Mermaid source`);
  if ((s.match(/<figure class="viz"/g) || []).length !== (s.match(/class="text-alt"/g) || []).length) errors.push(`${rel}: figure without text alternative`);
  // duplicate ids within a page
  const all = [...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dup = all.filter((x, i) => all.indexOf(x) !== i);
  if (dup.length) errors.push(`${rel}: duplicate ids ${[...new Set(dup)].join(', ')}`);
}
// Figure ids used on the site; a new figure must be added here (keeps ids unique and none silently dropped).
const EXPECTED = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'C3', 'D1', 'E1', 'E2', 'F1', 'G1', 'H1', 'H2', 'I1', 'I2', 'J1', 'J2', 'O1', 'T1', 'T2'];
const missing = EXPECTED.filter((v) => !vizSeen.has(v));
const extra = [...vizSeen].filter((v) => !EXPECTED.includes(v));
if (extra.length) errors.push(`unexpected figure ids (add to EXPECTED): ${extra.join(', ')}`);
if (missing.length) errors.push(`missing visualizations: ${missing.join(', ')}`);

for (const j of ['search-index.json']) {
  try { JSON.parse(readFileSync(join(DIST, j), 'utf8')); } catch (e) { errors.push(`${j}: invalid JSON (${e.message})`); }
}

console.log(`checked ${html.length} HTML files; figures found: ${vizSeen.size}/${EXPECTED.length}`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('link / anchor / asset / visualization checks passed');
