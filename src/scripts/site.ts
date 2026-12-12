// Site-wide client behaviour: theme, drawer, copy buttons, search, progress, TOC highlight, figure expand.
import { store } from './store';

const body = document.body;
const BASE = body.dataset.base || '/';
const KEY = body.dataset.key || '';

/* ---------- theme ---------- */
const themeBtn = document.getElementById('theme-btn');
function effectiveTheme() {
  const t = document.documentElement.dataset.theme;
  if (t) return t;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
themeBtn?.addEventListener('click', () => {
  const next = effectiveTheme() === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  store.set('theme', next, true);
  themeBtn.setAttribute('aria-label', next === 'dark' ? '切換為淺色主題' : '切換為深色主題');
  renderMermaid();
});

/* ---------- drawer ---------- */
const menuBtn = document.getElementById('menu-btn');
const rail = document.getElementById('rail');
function setDrawer(open: boolean) {
  body.classList.toggle('drawer-open', open);
  menuBtn?.setAttribute('aria-expanded', String(open));
  if (open) (rail?.querySelector('a[aria-current]') as HTMLElement | null ?? rail?.querySelector('a') as HTMLElement | null)?.focus();
}
menuBtn?.addEventListener('click', () => setDrawer(!body.classList.contains('drawer-open')));
document.getElementById('scrim')?.addEventListener('click', () => setDrawer(false));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (body.classList.contains('drawer-open')) { setDrawer(false); menuBtn?.focus(); }
    document.querySelectorAll('figure.viz.expanded').forEach((f) => toggleExpand(f as HTMLElement, false));
  }
});
rail?.querySelector('a[aria-current]')?.scrollIntoView({ block: 'center' });

/* ---------- copy buttons ---------- */
document.addEventListener('click', async (e) => {
  const btn = (e.target as HTMLElement).closest('.copy-btn') as HTMLButtonElement | null;
  if (!btn) return;
  const text = btn.dataset.copy ?? '';
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch { /* ignore */ }
    ta.remove();
  }
  const old = btn.textContent; btn.textContent = '已複製'; btn.setAttribute('aria-live', 'polite');
  setTimeout(() => { btn.textContent = old; }, 1500);
});

/* ---------- figure expand ---------- */
function toggleExpand(fig: HTMLElement, open?: boolean) {
  const on = open ?? !fig.classList.contains('expanded');
  fig.classList.toggle('expanded', on);
  const b = fig.querySelector('.viz-expand'); b?.setAttribute('aria-pressed', String(on)); if (b) b.textContent = on ? '關閉放大' : '放大';
  if (on) (b as HTMLElement | null)?.focus();
}
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('.viz-expand');
  if (b) toggleExpand(b.closest('figure') as HTMLElement);
});

/* ---------- progress ---------- */
const navLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.rail a[data-key]'));
function renderProgress() {
  const done = new Set(store.get<string[]>('done', []));
  navLinks.forEach((a) => {
    const d = done.has(a.dataset.key!);
    a.classList.toggle('is-done', d);
    const sr = a.querySelector('.done-sr'); if (sr) sr.textContent = d ? '(已完成)' : '';
  });
  const total = navLinks.length;
  const n = navLinks.filter((a) => done.has(a.dataset.key!)).length;
  const txt = document.getElementById('rail-progress-text'); if (txt) txt.textContent = `學習進度 ${n}/${total}`;
  const bar = document.getElementById('rail-progress-bar') as HTMLElement | null; if (bar) bar.style.width = `${(n / total) * 100}%`;
  const mark = document.getElementById('mark-done');
  if (mark) { const on = done.has(KEY); mark.setAttribute('aria-pressed', String(on)); mark.textContent = on ? '✓ 已完成(點擊取消)' : '標記本頁為已完成'; }
  document.dispatchEvent(new CustomEvent('kig:progress', { detail: { done: [...done], total } }));
}
document.getElementById('mark-done')?.addEventListener('click', () => {
  const done = new Set(store.get<string[]>('done', []));
  if (done.has(KEY)) done.delete(KEY); else done.add(KEY);
  store.set('done', [...done]);
  renderProgress();
});
if (KEY && KEY !== 'home') store.set('last', { key: KEY, href: location.pathname, title: body.dataset.title || document.title });
renderProgress();
document.addEventListener('kig:reset', renderProgress);

/* ---------- TOC highlight ---------- */
const tocLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.toc a'));
if (tocLinks.length && 'IntersectionObserver' in window) {
  const map = new Map(tocLinks.map((a) => [a.getAttribute('href')!.slice(1), a]));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { tocLinks.forEach((a) => a.classList.remove('active')); map.get(en.target.id)?.classList.add('active'); }
    });
  }, { rootMargin: '-20% 0px -70% 0px' });
  map.forEach((_, id) => { const el = document.getElementById(id); if (el) io.observe(el); });
}

/* ---------- local search ---------- */
interface Doc { t: string; h: string; k: string; x: string }
const input = document.getElementById('search-input') as HTMLInputElement | null;
const list = document.getElementById('search-results') as HTMLUListElement | null;
let docs: Doc[] | null = null;
let sel = -1;
async function loadIndex() {
  if (docs) return docs;
  const res = await fetch(BASE + 'search-index.json');
  docs = (await res.json()) as Doc[];
  return docs;
}
function norm(s: string) { return s.toLowerCase().normalize('NFKC'); }
function score(d: Doc, terms: string[]) {
  let s = 0;
  const t = norm(d.t), x = norm(d.x);
  for (const term of terms) {
    if (t.includes(term)) s += t.startsWith(term) ? 12 : 8;
    else if (x.includes(term)) s += 2;
    else return 0;
  }
  return s;
}
function snippet(d: Doc, term: string) {
  const x = d.x; const i = norm(x).indexOf(term);
  if (i < 0) return x.slice(0, 90);
  return (i > 30 ? '…' : '') + x.slice(Math.max(0, i - 30), i + 70);
}
async function runSearch() {
  if (!input || !list) return;
  const q = norm(input.value.trim());
  if (!q) { list.hidden = true; input.setAttribute('aria-expanded', 'false'); return; }
  const all = await loadIndex();
  const terms = q.split(/\s+/).filter(Boolean);
  const hits = all.map((d) => ({ d, s: score(d, terms) })).filter((h) => h.s > 0).sort((a, b) => b.s - a.s).slice(0, 12);
  sel = -1;
  list.innerHTML = '';
  if (!hits.length) {
    const li = document.createElement('li'); li.innerHTML = `<span class="snip" style="padding:8px 12px">找不到「${input.value.replace(/[<>&]/g, '')}」。試試英文名詞（如 KV cache、TTFT）或中文（如 冷啟動）。</span>`; list.appendChild(li);
  }
  hits.forEach(({ d }, i) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = BASE + d.h; a.id = `sr-${i}`; a.setAttribute('role', 'option');
    a.innerHTML = `<span class="kind"></span><span class="title"></span><span class="snip"></span>`;
    a.querySelector('.kind')!.textContent = d.k;
    a.querySelector('.title')!.textContent = d.t;
    a.querySelector('.snip')!.textContent = snippet(d, terms[0]);
    li.appendChild(a); list.appendChild(li);
  });
  list.hidden = false; input.setAttribute('aria-expanded', 'true');
}
let timer: number | undefined;
input?.addEventListener('input', () => { clearTimeout(timer); timer = window.setTimeout(runSearch, 80); });
input?.addEventListener('focus', () => { loadIndex(); if (input.value) runSearch(); });
input?.addEventListener('keydown', (e) => {
  if (!list) return;
  const opts = Array.from(list.querySelectorAll<HTMLAnchorElement>('a'));
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    sel = e.key === 'ArrowDown' ? Math.min(opts.length - 1, sel + 1) : Math.max(0, sel - 1);
    opts.forEach((o, i) => o.setAttribute('aria-selected', String(i === sel)));
    if (opts[sel]) { input.setAttribute('aria-activedescendant', opts[sel].id); opts[sel].scrollIntoView({ block: 'nearest' }); }
  } else if (e.key === 'Enter' && opts[sel >= 0 ? sel : 0]) {
    e.preventDefault(); location.href = opts[sel >= 0 ? sel : 0].href;
  } else if (e.key === 'Escape') { list.hidden = true; input.setAttribute('aria-expanded', 'false'); }
});
document.addEventListener('click', (e) => {
  if (list && input && !(e.target as HTMLElement).closest('.search')) { list.hidden = true; input.setAttribute('aria-expanded', 'false'); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === '/' && !(e.target as HTMLElement).closest('input, textarea, select')) { e.preventDefault(); input?.focus(); }
});

/* ---------- inline quizzes (scenario pages etc.) ---------- */
document.querySelectorAll<HTMLFormElement>('form.quiz-item').forEach((form) => {
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const answer = form.dataset.answer;
    const chosen = (form.querySelector('input:checked') as HTMLInputElement | null)?.value;
    const fb = form.querySelector('.feedback') as HTMLElement;
    if (chosen === undefined) { fb.className = 'feedback bad'; fb.textContent = '請先選擇一個答案。'; return; }
    const ok = chosen === answer;
    fb.className = `feedback ${ok ? 'ok' : 'bad'}`;
    fb.textContent = (ok ? '✓ 正確。' : '✗ 不正確。') + ' ' + (form.dataset.explain ?? '');
  });
});

/* ---------- learning objectives checklist ---------- */
const objChecks = Array.from(document.querySelectorAll<HTMLInputElement>('.obj-check'));
function renderObjectives() {
  const got = new Set(store.get<string[]>('obj', []));
  objChecks.forEach((c) => { c.checked = got.has(c.value); c.closest('li')?.classList.toggle('checked', c.checked); });
  document.dispatchEvent(new CustomEvent('kig:objectives', { detail: { done: [...got] } }));
}
objChecks.forEach((c) => c.addEventListener('change', () => {
  const got = new Set(store.get<string[]>('obj', []));
  if (c.checked) got.add(c.value); else got.delete(c.value);
  store.set('obj', [...got]);
  renderObjectives();
}));
renderObjectives();
document.addEventListener('kig:reset', renderObjectives);

/* ---------- Mermaid (shared theme from site-design-guide, re-rendered on theme change) ---------- */
const hosts = Array.from(document.querySelectorAll<HTMLElement>('.mermaid-host'));
let renderSeq = 0;
async function renderMermaid() {
  if (!hosts.length) return;
  const seq = ++renderSeq;
  const [{ default: mermaid }, theme] = await Promise.all([import('mermaid'), import('../lib/viz-theme.mjs')]);
  const mode = effectiveTheme() === 'dark' ? 'dark' : 'light';
  // viz-theme.mjs is untyped JS shared by all sites; its shape matches MermaidConfig.
  mermaid.initialize({ startOnLoad: false, ...(theme.mermaidConfig(mode) as Parameters<typeof mermaid.initialize>[0]) });
  for (const [i, host] of hosts.entries()) {
    if (seq !== renderSeq) return;
    const code = host.dataset.mermaid ?? '';
    // classDef is only valid in flowcharts and state diagrams (not in sequence diagrams).
    const src = /^\s*(flowchart|graph|stateDiagram)/.test(code) ? `${code}\n${theme.mermaidClassDefs(mode)}` : code;
    try {
      const { svg } = await mermaid.render(`mmd-${seq}-${i}`, src);
      host.innerHTML = svg;
      host.dataset.state = 'ok';
    } catch (e) {
      host.dataset.state = 'error';
      console.warn('mermaid render failed', e);
    }
  }
}
renderMermaid();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (!document.documentElement.dataset.theme) renderMermaid(); });
