// Chapter metadata and learning objectives (P0 = interview minimum, P1 = understand, P2 = bonus).
// Objective ids are stable: they key the reader's checklist progress in localStorage.

export type Priority = 'P0' | 'P1' | 'P2';
export interface Objective { id: string; p: Priority; text: string }
export interface Chapter {
  slug: string;
  letter: string;
  title: string;
  titleZh: string;
  summary: string;
  labs: string[]; // lab ids, see labs.ts
  objectives: Objective[];
}

export const CHAPTERS: Chapter[] = [
  {
    slug: 'a-gpu-fundamentals', letter: 'A', title: 'GPU and inference fundamentals', titleZh: 'GPU 與推論基礎',
    summary: 'GPU 架構、driver/CUDA 堆疊、VRAM 估算、prefill 與 decode、精度與量化。',
    labs: ['02'],
    objectives: [
      { id: 'a1', p: 'P0', text: '說明 GPU 與 CPU 的差異：SM、Tensor Core、VRAM、memory bandwidth。' },
      { id: 'a2', p: 'P0', text: '說明 Linux NVIDIA driver、CUDA runtime、函式庫、container toolkit 之間的相容性邊界。' },
      { id: 'a3', p: 'P0', text: '估算 model weights、KV cache 與 runtime overhead 的記憶體；理解 context length 與 concurrency 的影響。' },
      { id: 'a4', p: 'P0', text: '說明 tokenization、prefill、autoregressive decode 與 streaming。' },
      { id: 'a5', p: 'P0', text: '理解 FP16、BF16、INT8/INT4 量化；分清「支援的精度」與「硬體加速」。' },
      { id: 'a6', p: 'P1', text: '概念層級說明 FP32/FP8、PCIe、NVLink、NCCL、RDMA 與 EFA。' },
    ],
  },
  {
    slug: 'b-k8s-gpu', letter: 'B', title: 'Kubernetes GPU infrastructure', titleZh: 'Kubernetes GPU 基礎設施',
    summary: 'Karpenter GPU NodePool、GPU Operator 元件、device plugin 與 CDI、排程隔離、節點生命週期。',
    labs: ['01', '02', '03'],
    objectives: [
      { id: 'b1', p: 'P0', text: '用 Karpenter NodePool / EC2NodeClass 佈建 GPU 節點；確認 instance 供應與 quota。' },
      { id: 'b2', p: 'P0', text: '理解 GPU Operator 元件：ClusterPolicy、driver、toolkit、device plugin、GFD/NFD、DCGM exporter、validator。' },
      { id: 'b3', p: 'P0', text: '驗證主機 GPU、driver 與 container runtime；理解 AMI 內建 driver/toolkit，避免重複安裝。' },
      { id: 'b4', p: 'P0', text: '說明 extended resource（nvidia.com/gpu）、device plugin 註冊與分配、CDI。' },
      { id: 'b5', p: 'P0', text: '實作 taints/tolerations、affinity、GPU 型號選擇與 workload 隔離。' },
      { id: 'b6', p: 'P0', text: '驗證 GPU 節點的佈建、Ready、drain、終止與縮容；理解 Spot 中斷。' },
      { id: 'b7', p: 'P1', text: 'GPU time-slicing、資源碎片化、MIG 與 DRA；time-slicing 不保證記憶體隔離，MIG 需要支援的硬體。' },
      { id: 'b8', p: 'P1', text: 'Driver 升級、相容性矩陣、rollback 與機群維護策略。' },
    ],
  },
  {
    slug: 'c-llm-serving', letter: 'C', title: 'LLM serving with vLLM', titleZh: 'LLM Serving（vLLM）',
    summary: 'vLLM 架構、PagedAttention、多模型部署、版本鎖定與 probes、TP/DP/PP。',
    labs: ['04', '05', '12'],
    objectives: [
      { id: 'c1', p: 'P0', text: '用小型相容模型部署 vLLM，測試 OpenAI 相容的 streaming API。' },
      { id: 'c2', p: 'P0', text: '說明 scheduler、engine、workers、PagedAttention 與 KV cache。' },
      { id: 'c3', p: 'P0', text: '部署兩個模型、各自的 endpoint、routing 與獨立擴縮；分清「多個模型」與「多個 replica」。' },
      { id: 'c4', p: 'P0', text: '鎖定 model/image 版本；設定 startup/readiness probe、模型快取與 rollback。' },
      { id: 'c5', p: 'P0', text: '理解 TP、DP、PP 的差異；quota 與預算允許時跑單節點 TP=2，否則標記「待實測」。' },
      { id: 'c6', p: 'P1', text: '多節點推論、Ray、collective communication 與拓撲取捨。' },
    ],
  },
  {
    slug: 'd-performance', letter: 'D', title: 'Inference performance engineering', titleZh: '推論效能工程',
    summary: 'Continuous batching、KV cache 容量與 preemption、vllm bench serve、參數調校與比較方法。',
    labs: ['07', '08'],
    objectives: [
      { id: 'd1', p: 'P0', text: '說明 continuous batching 與 static batching，以及延遲與吞吐量的取捨。' },
      { id: 'd2', p: 'P0', text: '說明 KV cache 容量、佔用率、prefix caching、preemption 與長 context 的影響。' },
      { id: 'd3', p: 'P0', text: '用 vllm bench serve 做 benchmark（以安裝版本確認 CLI）。' },
      { id: 'd4', p: 'P0', text: '調整 concurrency、request rate、輸入/輸出長度、gpu_memory_utilization、max_model_len、max_num_seqs、max_num_batched_tokens。' },
      { id: 'd5', p: 'P0', text: '在相同 workload、模型與硬體下比較 baseline 與至少一組調校設定；報告 TTFT、ITL、吞吐量與錯誤。' },
      { id: 'd6', p: 'P1', text: '比較量化模型與 baseline，註明準確度限制與模型差異。' },
      { id: 'd7', p: 'P1', text: 'Chunked prefill；運算、記憶體、通訊瓶頸；CPU tokenization 與排隊。' },
    ],
  },
  {
    slug: 'e-autoscaling-cost', letter: 'E', title: 'Autoscaling and cost', titleZh: '自動擴縮與成本',
    summary: 'SLI/SLO、擴縮訊號選擇、KEDA + Karpenter 串接、冷啟動分解、每百萬 token 成本。',
    labs: ['09', '10'],
    objectives: [
      { id: 'e1', p: 'P0', text: '定義延遲 SLI/SLO（如 p95 TTFT 與 ITL）、錯誤率與 workload 假設；分清 SLO 與合約 SLA。' },
      { id: 'e2', p: 'P0', text: '比較 queue depth / running requests 與 GPU utilization 作為擴縮訊號。' },
      { id: 'e3', p: 'P0', text: '用 Prometheus 實作 KEDA 或 HPA custom metrics；讓 Pending 的 GPU Pod 觸發 Karpenter 佈建。' },
      { id: 'e4', p: 'P0', text: '量測冷啟動：節點啟動、driver ready、image pull、模型下載/載入、readiness。' },
      { id: 'e5', p: 'P0', text: '調整門檻、min/max replicas、cooldown 與 stabilization；驗證負載下擴容與縮容。' },
      { id: 'e6', p: 'P0', text: '計算每百萬 output token 成本，以及滿足延遲目標的最大吞吐量。' },
      { id: 'e7', p: 'P1', text: 'Warm capacity、Spot 與 On-demand、scale-to-zero 的啟動與 routing 取捨、容量規劃。' },
    ],
  },
  {
    slug: 'f-observability', letter: 'F', title: 'Observability and reliability', titleZh: '可觀測性與可靠性',
    summary: 'DCGM 與 vLLM 指標、histogram quantile、告警設計、排查工具、受控故障與 RCA。',
    labs: ['06', '11'],
    objectives: [
      { id: 'f1', p: 'P0', text: 'DCGM exporter：GPU 使用率、framebuffer 記憶體、溫度、功耗、XID 錯誤（硬體支援時）。' },
      { id: 'f2', p: 'P0', text: 'vLLM 指標：KV cache 佔用、TTFT、ITL、TPOT、E2E 延遲、queue depth、token 吞吐、錯誤與 preemption（名稱依版本而異）。' },
      { id: 'f3', p: 'P0', text: 'Grafana dashboard：基礎設施、推論效能、成本；正確使用 histogram quantile。' },
      { id: 'f4', p: 'P0', text: '告警：延遲 SLO 違反、CUDA OOM 跡象、Kubernetes OOMKilled、GPU 錯誤、長時間 Pending。CUDA OOM 可能要靠 log 偵測。' },
      { id: 'f5', p: 'P0', text: '用 nvidia-smi、node/pod events、driver/runtime/device plugin log 與推論指標排查。' },
      { id: 'f6', p: 'P0', text: '從受控故障中復原；記錄 RCA、緩解與驗證。' },
    ],
  },
  {
    slug: 'g-iac-delivery', letter: 'G', title: 'IaC and delivery', titleZh: 'IaC 與交付',
    summary: 'Terraform 模組、Terragrunt 環境、Helm values 分層、GitOps 版本鎖定與 rollback、GKE 對照。',
    labs: ['01', '05'],
    objectives: [
      { id: 'g1', p: 'P0', text: '可重用的 GPU 基礎設施 Terraform 模組；不重複熟悉的 AWS 基礎。' },
      { id: 'g2', p: 'P0', text: 'Terragrunt 環境設定、相依關係與模組重用。' },
      { id: 'g3', p: 'P0', text: 'Serving 元件的 Helm chart；環境與模型 values 分開。' },
      { id: 'g4', p: 'P0', text: 'GitOps 部署、版本鎖定、驗證與 rollback。' },
      { id: 'g5', p: 'P1', text: '把 AWS EKS 概念對照到 GCP GKE：GPU node pool、身分與擴縮。' },
    ],
  },
];

export const BONUS: Objective[] = [
  { id: 'x1', p: 'P2', text: 'LoRA / PEFT 基礎與 adapter 生命週期。' },
  { id: 'x2', p: 'P2', text: 'Multi-LoRA serving 與共用 base model。' },
  { id: 'x3', p: 'P2', text: 'MLflow tracking、registry 與 adapter 部署。' },
  { id: 'x4', p: 'P2', text: 'Adapter CI/CD：training → registry → serving。' },
  { id: 'x5', p: 'P2', text: 'SGLang 與 NVIDIA NIM 等替代方案。' },
  { id: 'x6', p: 'P2', text: 'Speculative decoding：draft model、verification、acceptance rate。' },
];

export const ALL_OBJECTIVES: Objective[] = [...CHAPTERS.flatMap((c) => c.objectives), ...BONUS];

export function chapterBySlug(slug: string) {
  return CHAPTERS.find((c) => c.slug === slug);
}
