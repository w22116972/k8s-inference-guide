// Build-time search index: chapters (title + headings + text), scenarios, labs, glossary, pages.
import { getCollection, render } from 'astro:content';
import { CHAPTERS } from '../data/chapters';
import { SCENARIOS } from '../data/scenarios';
import { LABS } from '../data/labs';
import { GLOSSARY } from '../data/glossary';

interface Doc { t: string; h: string; k: string; x: string }
const strip = (s: string) => s
  .replace(/^---[\s\S]*?---/, '')
  .replace(/^import .*$/gm, '')
  .replace(/```[\s\S]*?```/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/[#*`|>[\]()_-]+/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

export async function GET() {
  const docs: Doc[] = [];
  const entries = await getCollection('chapters');
  for (const e of entries) {
    const ch = CHAPTERS.find((c) => c.slug === e.id)!;
    const body = e.body ?? '';
    docs.push({ t: `${ch.letter}. ${ch.titleZh} · ${ch.title}`, h: `chapters/${ch.slug}/`, k: 'chapter', x: `${ch.summary} ${ch.objectives.map((o) => o.text).join(' ')} ${strip(body).slice(0, 4000)}` });
    const { headings } = await render(e);
    for (const hd of headings.filter((x) => x.depth === 2)) {
      docs.push({ t: hd.text, h: `chapters/${ch.slug}/#${hd.slug}`, k: `ch ${ch.letter}`, x: ch.titleZh });
    }
  }
  for (const s of SCENARIOS) docs.push({ t: `${String(s.n).padStart(2, '0')} ${s.title}`, h: `troubleshooting/${s.slug}/`, k: 'scenario', x: `${s.symptom} ${s.hypotheses.join(' ')} ${s.cause} ${s.checks.map((c) => c.cmd).join(' ')}` });
  for (const l of LABS) docs.push({ t: `Lab ${l.id} ${l.title}`, h: `labs/#lab-${l.id}`, k: 'lab', x: `${l.deliverable} ${l.evidence.join(' ')}` });
  for (const g of GLOSSARY) docs.push({ t: g.term, h: 'glossary/', k: 'term', x: `${g.zh} ${g.def}` });
  for (const [t, h, x] of [['6 週學習計畫', 'roadmap/', 'roadmap schedule definition of done JD 職缺'], ['VRAM 與成本計算器', 'calculators/', 'VRAM KV cache cost per million tokens 成本 記憶體'], ['Benchmark 方法', 'benchmark/', 'vllm bench serve protocol 可重現'], ['References', 'references/', '參考資料 文件']]) docs.push({ t, h, k: 'page', x });
  return new Response(JSON.stringify(docs), { headers: { 'Content-Type': 'application/json' } });
}
