// Back-of-the-envelope VRAM and cost math used by the calculators page (unit-tested in tests/calc.test.ts).
// Simplified model: runtime overhead is a single user-supplied number; real values come from vLLM's startup log.

export interface ModelPreset { id: string; label: string; paramsB: number; layers: number; kvHeads: number; headDim: number; source: string }
export interface GpuPreset { id: string; label: string; vramMiB: number }

// Architecture numbers from each model's config.json on Hugging Face (checked 2026-12).
export const MODELS: ModelPreset[] = [
  { id: 'qwen2.5-0.5b', label: 'Qwen2.5-0.5B-Instruct', paramsB: 0.49, layers: 24, kvHeads: 2, headDim: 64, source: 'Qwen/Qwen2.5-0.5B-Instruct' },
  { id: 'qwen2.5-1.5b', label: 'Qwen2.5-1.5B-Instruct', paramsB: 1.54, layers: 28, kvHeads: 2, headDim: 128, source: 'Qwen/Qwen2.5-1.5B-Instruct' },
  { id: 'qwen2.5-3b', label: 'Qwen2.5-3B-Instruct', paramsB: 3.09, layers: 36, kvHeads: 2, headDim: 128, source: 'Qwen/Qwen2.5-3B-Instruct' },
  { id: 'qwen2.5-7b', label: 'Qwen2.5-7B-Instruct', paramsB: 7.61, layers: 28, kvHeads: 4, headDim: 128, source: 'Qwen/Qwen2.5-7B-Instruct' },
  { id: 'llama3.1-8b', label: 'Llama-3.1-8B-Instruct', paramsB: 8.03, layers: 32, kvHeads: 8, headDim: 128, source: 'meta-llama/Llama-3.1-8B-Instruct' },
  { id: 'llama3.1-70b', label: 'Llama-3.1-70B-Instruct', paramsB: 70.6, layers: 80, kvHeads: 8, headDim: 128, source: 'meta-llama/Llama-3.1-70B-Instruct' },
];

// Total memory as reported by nvidia-smi (approximate).
export const GPUS: GpuPreset[] = [
  { id: 'l4', label: 'NVIDIA L4 24GB（g6）', vramMiB: 23034 },
  { id: 'a10g', label: 'NVIDIA A10G 24GB（g5）', vramMiB: 23028 },
  { id: 't4', label: 'NVIDIA T4 16GB（g4dn）', vramMiB: 15360 },
  { id: 'l40s', label: 'NVIDIA L40S 48GB（g6e）', vramMiB: 46068 },
  { id: 'a100-40', label: 'NVIDIA A100 40GB（p4d）', vramMiB: 40960 },
  { id: 'h100-80', label: 'NVIDIA H100 80GB（p5）', vramMiB: 81559 },
];

export const BYTES: Record<string, number> = { fp32: 4, bf16: 2, fp16: 2, fp8: 1, int8: 1, int4: 0.5 };
const GiB = 1024 ** 3;

export interface VramInput {
  paramsB: number; layers: number; kvHeads: number; headDim: number;
  weightBytes: number; kvBytes: number;
  maxModelLen: number; concurrency: number;
  vramMiB: number; util: number; overheadGiB: number; tp: number;
}
export interface VramResult {
  weightsGiB: number;        // total, all GPUs
  weightsPerGpuGiB: number;
  kvPerTokenBytes: number;   // whole model (all layers, all GPUs)
  kvNeedGiB: number;         // maxModelLen × concurrency tokens
  budgetPerGpuGiB: number;   // vram × util
  kvAvailGiB: number;        // total over all TP ranks, >= 0
  maxTokens: number;         // tokens the KV cache can hold
  maxConcurrentAtLen: number;// full-length sequences that fit
  loads: boolean;            // weights + overhead fit in the budget
  fits: boolean;             // loads and the KV need fits
}

export function kvPerToken(layers: number, kvHeads: number, headDim: number, kvBytes: number) {
  return 2 * layers * kvHeads * headDim * kvBytes;
}

export function vram(i: VramInput): VramResult {
  const tp = Math.max(1, Math.floor(i.tp));
  const weightsGiB = (i.paramsB * 1e9 * i.weightBytes) / GiB;
  const weightsPerGpuGiB = weightsGiB / tp;
  const kvPerTokenBytes = kvPerToken(i.layers, i.kvHeads, i.headDim, i.kvBytes);
  const kvNeedGiB = (kvPerTokenBytes * i.maxModelLen * i.concurrency) / GiB;
  const budgetPerGpuGiB = (i.vramMiB / 1024) * i.util;
  const perGpuKv = budgetPerGpuGiB - weightsPerGpuGiB - i.overheadGiB;
  const kvAvailGiB = Math.max(0, perGpuKv * tp);
  const maxTokens = Math.floor((kvAvailGiB * GiB) / kvPerTokenBytes);
  const loads = perGpuKv > 0;
  return {
    weightsGiB, weightsPerGpuGiB, kvPerTokenBytes, kvNeedGiB, budgetPerGpuGiB, kvAvailGiB, maxTokens,
    maxConcurrentAtLen: Math.floor(maxTokens / Math.max(1, i.maxModelLen)),
    loads, fits: loads && kvAvailGiB >= kvNeedGiB,
  };
}

export interface CostInput { pricePerHour: number; instances: number; tokensPerSec: number; busyFraction: number }
export interface CostResult { costPerMillion: number; tokensPerHour: number; costPerHour: number }

/** Cost per million output tokens. busyFraction (0–1] spreads idle time over the tokens produced. */
export function costPerMillion(i: CostInput): CostResult {
  const costPerHour = i.pricePerHour * i.instances;
  const tokensPerHour = i.tokensPerSec * 3600 * Math.min(1, Math.max(0, i.busyFraction));
  const costPerMillion = tokensPerHour > 0 ? (costPerHour / tokensPerHour) * 1e6 : Infinity;
  return { costPerMillion, tokensPerHour, costPerHour };
}
