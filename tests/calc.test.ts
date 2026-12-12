import { describe, expect, it } from 'vitest';
import { kvPerToken, vram, costPerMillion, MODELS } from '../src/lib/calc';

describe('KV cache per token', () => {
  it('matches the worked examples in Chapter A', () => {
    expect(kvPerToken(28, 4, 128, 2)).toBe(57344); // Qwen2.5-7B BF16
    expect(kvPerToken(28, 2, 128, 2)).toBe(28672); // Qwen2.5-1.5B BF16 (quiz answer)
  });
});

describe('vram()', () => {
  const q7 = MODELS.find((m) => m.id === 'qwen2.5-7b')!;
  const base = { ...q7, weightBytes: 2, kvBytes: 2, maxModelLen: 8192, concurrency: 8, vramMiB: 23034, util: 0.9, overheadGiB: 1.5, tp: 1 };

  it('7B BF16 loads on one L4 with only a few GiB of KV cache', () => {
    const r = vram(base);
    expect(r.weightsGiB).toBeGreaterThan(14);
    expect(r.weightsGiB).toBeLessThan(14.3);
    expect(r.loads).toBe(true);
    expect(r.kvAvailGiB).toBeGreaterThan(3.5);
    expect(r.kvAvailGiB).toBeLessThan(5.5);
    expect(r.kvNeedGiB).toBeCloseTo(3.5, 1);
  });

  it('TP=2 halves weights per GPU and more than doubles KV capacity', () => {
    const one = vram(base);
    const two = vram({ ...base, tp: 2 });
    expect(two.weightsPerGpuGiB).toBeCloseTo(one.weightsGiB / 2, 5);
    expect(two.kvAvailGiB).toBeGreaterThan(one.kvAvailGiB * 2);
  });

  it('70B BF16 does not load on one L4', () => {
    const m = MODELS.find((x) => x.id === 'llama3.1-70b')!;
    const r = vram({ ...base, ...m });
    expect(r.loads).toBe(false);
    expect(r.fits).toBe(false);
    expect(r.kvAvailGiB).toBe(0);
  });
});

describe('costPerMillion()', () => {
  it('computes price / tokens per hour × 1e6', () => {
    const r = costPerMillion({ pricePerHour: 1, instances: 1, tokensPerSec: 1000, busyFraction: 1 });
    expect(r.tokensPerHour).toBe(3_600_000);
    expect(r.costPerMillion).toBeCloseTo(0.2778, 3);
  });
  it('idle time raises the cost', () => {
    const busy = costPerMillion({ pricePerHour: 2, instances: 2, tokensPerSec: 500, busyFraction: 1 });
    const half = costPerMillion({ pricePerHour: 2, instances: 2, tokensPerSec: 500, busyFraction: 0.5 });
    expect(half.costPerMillion).toBeCloseTo(busy.costPerMillion * 2, 6);
  });
  it('zero throughput is infinite cost, not NaN', () => {
    expect(costPerMillion({ pricePerHour: 1, instances: 1, tokensPerSec: 0, busyFraction: 1 }).costPerMillion).toBe(Infinity);
  });
});
