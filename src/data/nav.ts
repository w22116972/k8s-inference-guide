import { CHAPTERS } from './chapters';
import { SCENARIOS } from './scenarios';

export interface NavItem { href: string; title: string; key: string }
export interface NavGroup { label: string; items: NavItem[] }

export const NAV: NavGroup[] = [
  { label: '開始', items: [
    { href: '', title: 'Home', key: 'home' },
    { href: 'roadmap/', title: '4 週衝刺計畫', key: 'roadmap' },
  ] },
  { label: '章節', items: CHAPTERS.map((c) => ({ href: `chapters/${c.slug}/`, title: `${c.letter}. ${c.titleZh}`, key: `ch-${c.letter.toLowerCase()}` })) },
  { label: '實作', items: [
    { href: 'labs/', title: '12 個 Lab', key: 'labs' },
    { href: 'benchmark/', title: 'Benchmark 方法', key: 'benchmark' },
    { href: 'calculators/', title: 'VRAM 與成本計算器', key: 'calc' },
  ] },
  { label: '排查', items: [
    { href: 'troubleshooting/', title: '排查總覽', key: 'ts' },
    ...SCENARIOS.map((s) => ({ href: `troubleshooting/${s.slug}/`, title: `${String(s.n).padStart(2, '0')} ${s.title}`, key: `ts-${s.slug}` })),
  ] },
  { label: '參考', items: [
    { href: 'glossary/', title: 'Glossary', key: 'glossary' },
    { href: 'references/', title: 'References', key: 'references' },
  ] },
];

export const NAV_FLAT: NavItem[] = NAV.flatMap((g) => g.items);
export function neighbors(key: string) {
  const i = NAV_FLAT.findIndex((n) => n.key === key);
  return { prev: i > 0 ? NAV_FLAT[i - 1] : undefined, next: i >= 0 && i < NAV_FLAT.length - 1 ? NAV_FLAT[i + 1] : undefined };
}
