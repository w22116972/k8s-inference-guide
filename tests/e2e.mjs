// Browser checks against the built site using the locally installed Chrome (playwright-core, no download).
// 1) every page × 375/768/1280 px × light/dark: no console errors, no external requests, no page-level
//    horizontal overflow, every Mermaid figure rendered.
// 2) interactions: theme (and Mermaid re-render), search, objectives + home progress + reset, quiz,
//    batching step player, calculators, lab checklist, mobile drawer, skip link.
import { chromium } from 'playwright-core';
import { serve } from './static-server.mjs';
import { readdirSync, statSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const PORT = 4339;
const BASE = (process.env.BASE_PATH || '/').replace(/\/?$/, '/');
const ORIGIN = `http://127.0.0.1:${PORT}`;
const SHOTS = process.env.SHOTS_DIR;
const SHOT_PAGES = ['', 'chapters/a-gpu-fundamentals/', 'chapters/d-performance/', 'chapters/h-routing-disaggregation/', 'chapters/i-parallelism-quantization/', 'chapters/j-gpu-scheduling/', 'calculators/', 'troubleshooting/no-allocatable-gpu/'];

const pages = [];
(function walk(d, rel = '') {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p, rel + f + '/');
    else if (f === 'index.html') pages.push(rel);
  }
})('dist');

const server = await serve(PORT, BASE);
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const failures = [];
const fail = (m) => { failures.push(m); console.error('FAIL', m); };

async function newPage(width, theme) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && m.text().includes('mermaid'))) fail(`[console ${width}/${theme}] ${page.url()}: ${m.text()}`); });
  page.on('pageerror', (e) => fail(`[pageerror ${width}/${theme}] ${page.url()}: ${e.message}`));
  page.on('request', (r) => { if (!r.url().startsWith(ORIGIN) && !r.url().startsWith('data:')) fail(`[external request] ${page.url()} -> ${r.url()}`); });
  page.on('response', (r) => { if (r.status() >= 400) fail(`[http ${r.status()}] ${r.url()}`); });
  return { ctx, page };
}

async function mermaidDone(page) {
  const n = await page.locator('.mermaid-host').count();
  if (!n) return;
  await page.waitForFunction(() => [...document.querySelectorAll('.mermaid-host')].every((h) => h.dataset.state), null, { timeout: 15000 });
  const bad = await page.locator('.mermaid-host[data-state="error"]').count();
  if (bad) throw new Error(`${bad} Mermaid figure(s) failed to render`);
}

// 1) every page × viewport × theme
for (const width of [375, 768, 1280]) {
  for (const theme of ['light', 'dark']) {
    const { ctx, page } = await newPage(width, theme);
    for (const p of pages) {
      await page.goto(`${ORIGIN}${BASE}${p}`, { waitUntil: 'load' });
      try { await mermaidDone(page); } catch (e) { fail(`[mermaid ${width}/${theme}] /${p}: ${e.message}`); }
      const ov = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      if (ov.sw > ov.cw + 1) fail(`[overflow ${width}/${theme}] /${p}: scrollWidth ${ov.sw} > ${ov.cw}`);
      if (SHOTS && SHOT_PAGES.includes(p) && width !== 768) {
        mkdirSync(SHOTS, { recursive: true });
        await page.screenshot({ path: join(SHOTS, `${(p || 'home').replace(/\//g, '_')}-${width}-${theme}.png`), fullPage: false });
      }
    }
    await ctx.close();
  }
}

// 2) interactions
const { ctx, page } = await newPage(1280, 'light');
const go = async (p) => { await page.goto(`${ORIGIN}${BASE}${p}`, { waitUntil: 'load' }); };
const check = async (name, fn) => { try { await fn(); console.log('ok  ', name); } catch (e) { fail(`${name}: ${e.message}`); } };

await check('theme toggle persists and re-renders Mermaid', async () => {
  await go('chapters/a-gpu-fundamentals/');
  await mermaidDone(page);
  const before = await page.locator('#viz-a1 .mermaid-host svg').innerHTML();
  await page.click('#theme-btn');
  if ((await page.evaluate(() => document.documentElement.dataset.theme)) !== 'dark') throw new Error('not dark');
  await page.waitForFunction((b) => document.querySelector('#viz-a1 .mermaid-host svg')?.innerHTML !== b, before, { timeout: 10000 });
  await go('labs/');
  if ((await page.evaluate(() => document.documentElement.dataset.theme)) !== 'dark') throw new Error('theme not persisted');
  await page.click('#theme-btn');
});
await check('search finds English and Chinese terms', async () => {
  await go('');
  for (const q of ['KV cache', 'Karpenter', '冷啟動', 'TTFT']) {
    await page.fill('#search-input', q);
    await page.waitForSelector('#search-results a', { timeout: 3000 });
  }
  await page.keyboard.press('ArrowDown');
  await Promise.all([page.waitForURL((u) => u.pathname !== BASE), page.keyboard.press('Enter')]);
});
await check('objective checkbox persists and counts on home; reset clears it', async () => {
  await go('chapters/b-k8s-gpu/');
  await page.check('#obj-b1');
  await go('chapters/b-k8s-gpu/');
  if (!(await page.isChecked('#obj-b1'))) throw new Error('not persisted');
  await go('');
  if ((await page.textContent('#obj-done')) !== '1') throw new Error('home count wrong');
  if ((await page.textContent('#obj-p0')) !== '1') throw new Error('P0 count wrong');
  page.once('dialog', (d) => d.accept());
  await page.click('#reset-all');
  if ((await page.textContent('#obj-done')) !== '0') throw new Error('reset failed');
});
await check('mark page done shows in rail', async () => {
  await go('glossary/');
  await page.click('#mark-done');
  if (!(await page.locator('.rail a[data-key="glossary"].is-done').count())) throw new Error('rail not updated');
  await page.click('#mark-done');
});
await check('chapter quiz gives feedback', async () => {
  await go('chapters/a-gpu-fundamentals/');
  await page.check('form.quiz-item >> nth=0 >> input[value="1"]');
  await page.click('form.quiz-item >> nth=0 >> button');
  if (!(await page.textContent('form.quiz-item >> nth=0 >> .feedback')).includes('正確')) throw new Error('no feedback');
});
await check('batching step player: continuous finishes at step 6, static at step 10', async () => {
  await go('chapters/d-performance/');
  const root = page.locator('.batching');
  for (let i = 0; i < 6; i++) await root.locator('[data-act="next"]').click();
  if (!(await root.locator('.step-text').textContent()).includes('已完成 4 個')) throw new Error('static step 6 should have 4 done');
  await root.locator('[data-mode="continuous"]').click();
  for (let i = 0; i < 6; i++) await root.locator('[data-act="next"]').click();
  if (!(await root.locator('.step-text').textContent()).includes('已完成 6 個')) throw new Error('continuous step 6 should have 6 done');
  await root.locator('[data-act="replay"]').click();
  if ((await root.locator('output').textContent()) !== '步驟 0 / 10') throw new Error('replay failed');
});
await check('VRAM calculator: 7B on L4 loads, 70B does not, TP=2 helps', async () => {
  await go('calculators/');
  if (!(await page.getAttribute('#vram-verdict', 'class')).match(/ok|warn/)) throw new Error('7B should load');
  await page.selectOption('select[name="model"]', 'llama3.1-70b');
  if (!(await page.getAttribute('#vram-verdict', 'class')).includes('bad')) throw new Error('70B should not load');
  await page.selectOption('select[name="model"]', 'qwen2.5-7b');
  await page.fill('input[name="conc"]', '16');
  const one = await page.textContent('#vram-kv');
  await page.selectOption('select[name="tp"]', '2');
  if ((await page.textContent('#vram-kv')) === one) throw new Error('TP change did nothing');
  if (!(await page.textContent('#vram-kv')).includes('每張 GPU')) throw new Error('per-GPU weights missing');
});
await check('cost calculator', async () => {
  await go('calculators/');
  await page.fill('input[name="price"]', '1');
  await page.fill('input[name="tps"]', '1000');
  if (!(await page.textContent('#cost-out')).includes('$0.278')) throw new Error(await page.textContent('#cost-out'));
});
await check('lab checklist persists', async () => {
  await go('labs/');
  await page.check('.lab-check[value="01"]');
  await go('labs/');
  if ((await page.textContent('#lab-done')) !== '1') throw new Error('not persisted');
  await page.uncheck('.lab-check[value="01"]');
});
await check('mobile drawer opens and closes with Escape', async () => {
  const m = await newPage(375, 'light');
  await m.page.goto(`${ORIGIN}${BASE}labs/`);
  await m.page.click('#menu-btn');
  if (!(await m.page.evaluate(() => document.body.classList.contains('drawer-open')))) throw new Error('drawer closed');
  await m.page.keyboard.press('Escape');
  if (await m.page.evaluate(() => document.body.classList.contains('drawer-open'))) throw new Error('drawer still open');
  await m.ctx.close();
});
await check('keyboard: skip link is first focusable', async () => {
  await go('labs/');
  await page.keyboard.press('Tab');
  if ((await page.evaluate(() => document.activeElement?.className)) !== 'skip') throw new Error('skip link not first');
});
await check('reduced motion: step player starts at the final state', async () => {
  const r = await browser.newContext({ reducedMotion: 'reduce' });
  const p = await r.newPage();
  await p.goto(`${ORIGIN}${BASE}chapters/d-performance/`);
  if ((await p.locator('.batching output').textContent()) !== '步驟 10 / 10') throw new Error('not final state');
  await r.close();
});

await ctx.close();
await browser.close();
server.close();
console.log(`\n${pages.length} pages × 3 viewports × 2 themes checked.`);
if (failures.length) { console.error(`\n${failures.length} failure(s)`); process.exit(1); }
console.log('e2e checks passed');
