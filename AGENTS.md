# AGENTS.md — k8s-inference-guide

Instructions for AI coding agents (Claude Code, Codex, Cursor, …) working in this repository.

## Objective
A static learning website, read mostly on phones, for engineers who already know AWS, EKS, Terraform, GitOps and Prometheus and are preparing for **Inference Infrastructure / AI Platform Engineer** interviews: GPU nodes on Kubernetes, vLLM serving, inference performance, autoscaling and cost, observability, IaC, inference-aware routing and prefill/decode disaggregation, parallelism / MoE / quantization, and DRA / Kueue scheduling. Scope is the platform side of serving on Kubernetes: no fine-tuning, LoRA or MLflow content, no CUDA kernel programming. Explanations in Traditional Chinese (Taiwan); commands, metric names and interview answers in English.

The hands-on code lives in the sibling repo **k8s-inference-lab** (https://github.com/w22116972/k8s-inference-lab). This site explains concepts and links to lab folders; it never contains lab code that could drift from the lab repo. When a page names a lab path (e.g. `charts/vllm-model`, `benchmarks/run-bench.sh`), that path must exist in k8s-inference-lab.

The private source notes `ai-infrastructure-learning-objectives.md` (git-ignored, may exist locally) list the original objectives. Do not commit it and do not copy employer or job-requisition names into the site.

## Content rules (non-negotiable)
- **No fabricated results.** Terminal output and numbers are illustrative unless a source is given, and are labelled (`illustrative` on Figure, Callout `sim`). Never invent benchmark, latency, throughput or price numbers. Pages tell readers to mark unmeasured work as "待實測".
- Separate observed fact, hypothesis and confirmed cause (troubleshooting pages follow symptom → hypotheses → evidence → cause → fix → verify → signal).
- Version-dependent things (vLLM metric names and CLI flags, GPU Operator values, Karpenter API fields, AMI versions) must say they depend on the version, and name the version they were written against.
- Model architecture numbers come from the model's `config.json` on Hugging Face; GPU numbers from NVIDIA spec sheets. Keep `src/lib/calc.ts` presets and chapter text consistent (unit tests check the worked examples).
- Labs run only in an authorized dev/staging cluster or a personal lab; never suggest fault injection on shared or production workloads.
- Primary sources only in `src/data/references.ts`.

## Architecture
- Astro 7 + MDX + TypeScript, `output: 'static'`, `trailingSlash: 'always'`, sub-path via `BASE_PATH`. No runtime CDN, API or backend; Mermaid is bundled and lazy-loaded.
- `src/content/chapters/*.mdx` — the ten chapters A–J (content collection, `src/content.config.ts`). File name = chapter slug.
- `src/data/` — `chapters.ts` (chapter metadata + learning objectives with P0/P1/P2 and stable ids), `labs.ts` (18 labs → lab repo folders), `scenarios.ts` (14 troubleshooting scenarios), `glossary.ts`, `references.ts`, `nav.ts`.
- `src/lib/calc.ts` — VRAM / KV cache / cost math for the calculators page; `md.ts` — inline Markdown for data strings; `url.ts` — `u()` builds base-path-safe internal URLs; `viz-theme.mjs` — copied from site-design-guide.
- `src/components/` — `Figure` (every visualization), `Mermaid` (Figure + client-side Mermaid with the shared theme), `BatchingSteps` (step-through animation), `Objectives`, `Quiz`, `QA` (interview Q + English answer + weak answer), `Callout`, `Cmd`, `Terminal`, `LabCard`.
- `src/scripts/site.ts` — theme, drawer, search, copy, page progress, objectives checklist, Mermaid render/re-render on theme change. localStorage prefix `kig:`.
- Pages: `index`, `roadmap`, `chapters/[slug]`, `labs`, `benchmark`, `calculators`, `troubleshooting/` + `[slug]`, `glossary`, `references`, `404`, `search-index.json`.

### Writing MDX
- In MDX prose, `{`, `}` and `<` start JSX. Put formulas, YAML and HCL in fenced code blocks; write comparisons in words or use full-width symbols.
- Mermaid: `<Mermaid id="X1" title takeaway summary code={\`…\`} />`. Use role classes `:::control/state/node/network/storage/external/failure`. Solid arrow = sync call, dashed = watch/async. At most ~8 nodes. Sequence diagrams cannot use classes (the renderer only appends classDefs to flowchart/state diagrams).
- Every new figure id must be added to `EXPECTED` in `tests/check-links.mjs`.
- Internal links in MDX are relative (`../b-k8s-gpu/`, `../../calculators/`); in `.astro` use `u()`.

## Commands
```bash
npm install
npm run dev          # http://localhost:4321
npm run build        # → dist/
npm run check        # astro check (TypeScript)
npm test             # vitest (calculator math) + build + link/anchor/figure checks
npm run test:e2e     # system Chrome via playwright-core: 375/768/1280 × light/dark + interactions
BASE_PATH=/k8s-inference-guide/ npm run build   # GitHub Pages project-site build
```

## Quality gates (run before declaring done)
1. `npm run check` — 0 errors.
2. `npm test` — unit tests pass; `tests/check-links.mjs` passes (internal links/anchors, no external runtime assets, all expected figures, one `<h1>` per page, no placeholder text, no duplicate ids, every figure has a text alternative).
3. `npm run test:e2e` — no console errors, no external requests, no horizontal overflow, every Mermaid figure renders in light and dark, interactions work.
4. `npm audit` — 0 vulnerabilities (`overrides` in package.json pins css-what ≥ 8.1.0 until Astro's svgo dependency updates).

## UI / Design
- 遵守 site-design-guide（https://github.com/w22116972/site-design-guide）的 DESIGN.md 與 VISUALIZATION.md，目前採用 v1.0.0。
- 樣式只用 tokens.css 的變數，不寫死色碼。領域顏色依 DESIGN.md §3：control（control plane、Karpenter、KEDA）藍、state（KV cache、Prometheus）紫、node（GPU 節點與 Pod）綠、network（gateway、routing）橘、storage（weights、模型快取、image）黃、external 灰、failure 紅。本站別名 `--ctl`/`--st`/`--gpu`/`--net`/`--storage` 定義在 `src/styles/global.css` 開頭。
- 圖表工具依 VISUALIZATION.md §1：關係、時序、狀態用 Mermaid；精確示意圖與逐步動畫用手寫 SVG。數據圖只有在有實測資料時才加。
- `src/styles/tokens.css` 與 `src/lib/viz-theme.mjs` 是從 site-design-guide 複製來的，不要直接修改。

## CI / Deploy
- 單一 workflow `.github/workflows/deploy.yml`：PR 只做驗證；push 到 `main`（或手動 `workflow_dispatch`）驗證後部署到 GitHub Pages。
- Actions 以完整 commit SHA pin（註解標版本），與所有學習網站（interview-guide、k8s-guide、linux-guide、k8s-inference-guide）使用同一組版本；升級時一起改。
- Node 版本在 `.nvmrc`（24）。根目錄的 `*.md` 與 `LICENSE` 變更不會觸發 CI。Deploy 時 `BASE_PATH=/<repo name>/`。

## Agent instruction files
- `AGENTS.md`（本檔）是給所有 AI agent 的唯一說明來源；`CLAUDE.md` 透過 `@AGENTS.md` 匯入它，只額外放 Claude Code 專用的事項。
- 規則有變時改 `AGENTS.md`，不要把同樣內容複製到 `CLAUDE.md`。
