# K8s Inference Guide

A static learning website for **GPU / LLM inference on Kubernetes**, the advanced follow-up to [k8s-guide](https://anderwang.com/k8s-guide/): GPU nodes with Karpenter and the NVIDIA GPU Operator, LLM serving with vLLM, inference performance, autoscaling and cost, observability, and IaC. Written in Traditional Chinese with English terms and interview answers, designed for reading on a phone.

Live site: <https://anderwang.com/k8s-inference-guide/>
Hands-on code: [k8s-inference-lab](https://github.com/w22116972/k8s-inference-lab)

## Contents

- Ten chapters (A–J) with P0/P1/P2 learning objectives, diagrams, interview Q&A and quizzes: the platform (A–G), then inference routing and prefill/decode disaggregation (H), parallelism, MoE and quantization (I), and DRA / Kueue scheduling (J).
- A 6-week plan and definition of done.
- 18 labs (linked to the lab repo), a benchmark protocol, and VRAM / cost calculators.
- 14 troubleshooting scenarios written as symptom → hypotheses → evidence → cause → fix → verify.

## Develop

```bash
npm install
npm run dev       # http://localhost:4321
npm run test:all  # type check, unit tests, build, link checks, browser checks (needs Chrome)
```

Design follows [site-design-guide](https://github.com/w22116972/site-design-guide). Instructions for AI agents are in [AGENTS.md](AGENTS.md).

All terminal output and numbers on the site are illustrative unless a source is given.
