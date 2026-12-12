// The eighteen hands-on labs. Code, manifests and runbooks live in the k8s-inference-lab repository;
// this site explains the concepts and links to each lab's folder.

export const LAB_REPO = 'https://github.com/w22116972/k8s-inference-lab';

export interface Lab {
  id: string;
  slug: string;
  title: string;
  deliverable: string;
  hardware: string;
  chapter: string; // chapter slug
  evidence: string[];
  week: 1 | 2 | 3 | 4 | 5 | 6 | 7; // 7 = optional, after the 6-week plan
}

export const LABS: Lab[] = [
  { id: '01', slug: '01-gpu-provisioning', title: 'GPU provisioning', deliverable: 'Karpenter 依需求建立 GPU 節點', hardware: '1 GPU', chapter: 'b-k8s-gpu', week: 1,
    evidence: ['NodeClaim 從建立到 Ready 的時間', 'GPU 節點的 labels / taints', '沒有 GPU Pod 時節點被回收'] },
  { id: '02', slug: '02-gpu-operator', title: 'GPU Operator', deliverable: '驗證過的主機與容器 GPU 堆疊', hardware: '1 GPU', chapter: 'b-k8s-gpu', week: 1,
    evidence: ['ClusterPolicy ready', 'validator Pod 成功', 'node allocatable 出現 nvidia.com/gpu', '容器內 nvidia-smi 輸出'] },
  { id: '03', slug: '03-scheduling', title: 'Scheduling', deliverable: 'GPU 分配與隔離；可選 time-slicing', hardware: '1 GPU', chapter: 'b-k8s-gpu', week: 1,
    evidence: ['沒有 toleration 的 Pod 不會落在 GPU 節點', 'GPU 型號 nodeAffinity 生效', 'time-slicing 前後 allocatable 數字'] },
  { id: '04', slug: '04-vllm', title: 'vLLM', deliverable: 'Streaming endpoint', hardware: '1 GPU', chapter: 'c-llm-serving', week: 2,
    evidence: ['/v1/chat/completions streaming 回應', '模型 revision 與 image tag 已鎖定', 'startup → ready 時間'] },
  { id: '05', slug: '05-multi-model', title: 'Multi-model', deliverable: '兩個 endpoint，各自部署', hardware: '1–2 GPU', chapter: 'c-llm-serving', week: 2,
    evidence: ['兩個 Helm release、不同 values', '依路徑 routing 到各自模型', '只更新其中一個模型時另一個不受影響'] },
  { id: '06', slug: '06-monitoring', title: 'Monitoring', deliverable: 'Grafana dashboard 與告警', hardware: '1 GPU', chapter: 'f-observability', week: 2,
    evidence: ['GPU / 推論 / 成本三個 dashboard 截圖', 'PrometheusRule 已載入', '至少一個告警實際觸發過'] },
  { id: '07', slug: '07-baseline', title: 'Baseline benchmark', deliverable: '可重現的負載測試與原始資料', hardware: '1 GPU', chapter: 'd-performance', week: 3,
    evidence: ['benchmark 原始 JSON', '固定的版本、模型 revision、workload 參數', 'p50/p95 TTFT、ITL、吞吐量'] },
  { id: '08', slug: '08-tuning', title: 'Tuning', deliverable: 'Baseline 與調校後結果比較', hardware: '1 GPU', chapter: 'd-performance', week: 3,
    evidence: ['一次只改一個參數', '相同 workload 的比較表', '取捨說明（延遲換吞吐量或反之）'] },
  { id: '09', slug: '09-autoscaling', title: 'Autoscaling', deliverable: '負載 → Pod → 節點 → ready', hardware: '2 個 GPU 節點', chapter: 'e-autoscaling-cost', week: 4,
    evidence: ['ScaledObject 觸發時間線', '冷啟動各階段時間', '負載停止後縮容'] },
  { id: '10', slug: '10-cost', title: 'Cost', deliverable: '符合 SLO 下的每 token 成本報告', hardware: '重用 benchmark 資料', chapter: 'e-autoscaling-cost', week: 3,
    evidence: ['每百萬 output token 成本', '符合 SLO 的最大吞吐量', '價格來源與日期'] },
  { id: '11', slug: '11-reliability', title: 'Reliability', deliverable: '受控故障、RCA 與 runbook', hardware: '1 GPU', chapter: 'f-observability', week: 4,
    evidence: ['至少 3 個（完整版 6 個）故障案例', '每個案例的 RCA 與驗證', '對應的告警或指標'] },
  { id: '12', slug: '12-multi-gpu', title: 'Multi-GPU', deliverable: '同模型同 workload 的 TP=1 與 TP=2 比較', hardware: '多 GPU 節點', chapter: 'c-llm-serving', week: 7,
    evidence: ['TP=1 與 TP=2 的延遲與吞吐量', 'nvidia-smi topo -m 輸出', '解釋為何變快或變慢'] },
  { id: '13', slug: '13-inference-routing', title: 'Inference routing', deliverable: '同兩個 replica：Service vs llm-d router', hardware: '2 GPU', chapter: 'h-routing-disaggregation', week: 5,
    evidence: ['共用前綴 workload 下的 p50/p95 TTFT 與吞吐量', '兩種路由的 prefix cache 命中率', 'EPP log 顯示的 endpoint 選擇', '刪掉一個 replica 時的錯誤數與恢復時間'] },
  { id: '14', slug: '14-pd-disaggregation', title: 'P/D disaggregation', deliverable: '1 prefill + 1 decode（NIXL）vs 2 個一般 replica', hardware: '4×L4 節點（用 2 張）', chapter: 'h-routing-disaggregation', week: 6,
    evidence: ['prefill / decode Pod 的角色與位置', '一個請求經過 sidecar → prefill → decode 的 log', '兩種輸入形狀下的 TTFT、ITL 比較', '用頻寬解釋結果'] },
  { id: '15', slug: '15-quantization', title: 'Quantization', deliverable: 'BF16 vs FP8 vs AWQ INT4（同一張 L4）', hardware: '1 GPU', chapter: 'i-parallelism-quantization', week: 5,
    evidence: ['weights 大小與 KV cache token 數', 'p50/p95 TTFT、ITL、吞吐量', '各自用了哪個 kernel', '品質抽查筆記'] },
  { id: '16', slug: '16-moe-expert-parallel', title: 'MoE expert parallel', deliverable: 'MoE 模型在 TP=4、TP=4+EP、DP=4+EP 的比較', hardware: '4×L4 節點', chapter: 'i-parallelism-quantization', week: 6,
    evidence: ['每張 GPU 的記憶體與 KV cache', '三種配置的延遲與吞吐量', 'nvidia-smi topo -m', '用通訊模式與 batch 大小解釋'] },
  { id: '17', slug: '17-dra-kueue', title: 'DRA and Kueue', deliverable: 'ResourceClaim 分配 GPU；Kueue 配額讓 batch Job 排隊', hardware: '1–2 GPU', chapter: 'j-gpu-scheduling', week: 6,
    evidence: ['ResourceSlice 屬性與已分配的 ResourceClaim', 'DRA 節點沒有 nvidia.com/gpu allocatable', '第三個 Job 等待時沒有 Pod 也沒有新節點'] },
  { id: '18', slug: '18-spec-decoding-engines', title: 'Spec decoding and engines', deliverable: 'Speculative decoding 對並發的影響；SGLang vs vLLM', hardware: '1 GPU', chapter: 'd-performance', week: 7,
    evidence: ['各並發下的 ITL 與吞吐量、acceptance rate', 'SGLang 與 vLLM 在兩種 workload 的比較', 'KV cache 大小與版本'] },
];

export function labUrl(l: Lab) {
  return `${LAB_REPO}/tree/main/labs/${l.slug}`;
}
