// Fourteen troubleshooting scenarios. Each follows the same reasoning chain:
// symptom → hypotheses → evidence (command + what to look for) → cause → mitigation → verification.
// Commands are real; any output shown on the page is illustrative, not captured from a cluster.

export type Layer = 'node' | 'runtime' | 'serving' | 'performance' | 'scaling';
export interface Check { cmd: string; look: string; priv?: boolean }
export interface Scenario {
  slug: string;
  n: number;
  title: string;
  layer: Layer;
  symptom: string;
  hypotheses: string[];
  checks: Check[];
  cause: string;
  fix: string[];
  verify: string;
  signal: string; // metric / alert that should catch it next time
  interview: string; // one-line answer an interviewer wants to hear
  chapter: string;
  core?: boolean; // one of the cases to reproduce first
}

export const LAYER_LABEL: Record<Layer, string> = {
  node: '節點 / 佈建', runtime: 'Driver / Runtime', serving: 'Serving', performance: '效能', scaling: '擴縮 / 容量',
};

export const SCENARIOS: Scenario[] = [
  {
    slug: 'no-allocatable-gpu', n: 1, title: 'GPU 節點 Ready，但沒有可分配的 GPU', layer: 'node', chapter: 'b-k8s-gpu', core: true,
    symptom: '節點已 Ready，但 `kubectl describe node` 的 Allocatable 沒有 `nvidia.com/gpu`（或是 0），GPU Pod 一直 Pending。',
    hypotheses: [
      'Device plugin Pod 沒有排到這個節點（缺 toleration、nodeSelector 不符）。',
      'Driver 沒載入或還在安裝，validator 還沒通過，所以 device plugin 不啟動。',
      'AMI 已內建 driver，GPU Operator 又裝了一次 driver，兩者衝突。',
      'Device plugin 啟動了，但沒有成功向 kubelet 註冊（socket 路徑問題）。',
    ],
    checks: [
      { cmd: 'kubectl describe node <node> | grep -A10 Allocatable', look: '有沒有 `nvidia.com/gpu: 1`。沒有就往下查 device plugin。' },
      { cmd: 'kubectl get pods -n gpu-operator -o wide --field-selector spec.nodeName=<node>', look: 'device-plugin、validator、toolkit Pod 是否存在、是否 Running。' },
      { cmd: 'kubectl logs -n gpu-operator -l app=nvidia-operator-validator -c driver-validation --tail=50', look: '卡在 driver validation 表示 driver 沒準備好。' },
      { cmd: 'kubectl logs -n gpu-operator -l app=nvidia-device-plugin-daemonset --tail=50', look: '是否出現 "Registered device plugin" 之類的訊息，或 NVML 初始化錯誤。' },
      { cmd: 'kubectl get node <node> --show-labels | tr , "\\n" | grep nvidia.com', look: 'NFD/GFD 標籤（gpu.present、gpu.product）是否存在；`nvidia.com/gpu.deploy.*` 控制哪些元件會部署。' },
    ],
    cause: '最常見：device plugin 等 validator，而 validator 等 driver。在 EKS 的 GPU AMI 上，若 ClusterPolicy 仍開著 `driver.enabled=true`，Operator 的 driver 容器會跟 AMI 內建的 driver 衝突，driver validation 一直不過。',
    fix: [
      'AMI 已有 driver 與 toolkit 時，在 GPU Operator values 設 `driver.enabled=false`、`toolkit.enabled=false`。',
      '確認 device plugin DaemonSet 能容忍 GPU 節點的 taint（例如 `nvidia.com/gpu:NoSchedule`）。',
      '修完後刪掉卡住的 validator Pod 讓它重跑，不需要重建節點。',
    ],
    verify: 'Allocatable 出現 `nvidia.com/gpu`，一個只 request 1 GPU、執行 `nvidia-smi` 的測試 Pod 成功完成。',
    signal: '告警：GPU 節點 Ready 超過 N 分鐘，`kube_node_status_allocatable{resource="nvidia_com_gpu"}` 仍為 0。',
    interview: 'Ready 只代表 kubelet 健康；GPU 能不能被排程取決於 device plugin 有沒有向 kubelet 註冊 extended resource，而 device plugin 依賴 driver 與 toolkit。',
  },
  {
    slug: 'gpu-pod-pending', n: 2, title: 'GPU Pod 一直 Pending', layer: 'scaling', chapter: 'b-k8s-gpu', core: true,
    symptom: 'Pod 狀態 Pending，events 出現 `FailedScheduling`，Karpenter 沒有建立新節點，或建立後又刪掉。',
    hypotheses: [
      'Request 寫錯（例如 GPU 寫在 requests 卻沒寫 limits、資源名稱拼錯）。',
      'Pod 缺 toleration，或 nodeAffinity 指定的 GPU 型號沒有任何 NodePool 能提供。',
      'NodePool 的 `limits`（例如 `nvidia.com/gpu: 4`）已經用完。',
      'Namespace ResourceQuota 限制了 `requests.nvidia.com/gpu`。',
      'AWS 端：該 region / AZ 沒有容量（InsufficientInstanceCapacity），或 EC2 G/VT 系列 vCPU quota 不足。',
    ],
    checks: [
      { cmd: 'kubectl describe pod <pod> | sed -n "/Events/,$p"', look: '`Insufficient nvidia.com/gpu`、`untolerated taint`、`didn\'t match Pod\'s node affinity` 分別指向不同原因。' },
      { cmd: 'kubectl get nodeclaims -o wide', look: '是否有 NodeClaim 被建立；卡在 Launched 但沒有 Registered 時看 Karpenter log。' },
      { cmd: 'kubectl logs -n kube-system deploy/karpenter --tail=100 | grep -iE "error|insufficient|could not"', look: '`no instance type satisfied`、`InsufficientInstanceCapacity`、`VcpuLimitExceeded` 等。' },
      { cmd: 'kubectl get resourcequota -A', look: '有沒有 GPU 相關的 quota 已用滿。' },
      { cmd: 'aws service-quotas get-service-quota --service-code ec2 --quota-code L-DB2E81BA', look: 'Running On-Demand G and VT instances 的 vCPU 上限（Spot 有另一個 quota）。' },
    ],
    cause: '排程限制（toleration/affinity/quota）與容量（NodePool limit、EC2 quota、AZ 沒貨）是兩類不同問題。前者 Karpenter 會直接說找不到符合的 instance type，後者是 Karpenter 嘗試 launch 後失敗。',
    fix: [
      'GPU 是 extended resource，不能超賣：在 `limits` 指定 `nvidia.com/gpu`（只寫 requests 時也必須等於 limits）。',
      'NodePool 放寬 instance family 或 AZ、同時允許 Spot 與 On-demand，降低單一容量池缺貨的影響。',
      'GPU quota 要提早申請；quota 單位是 vCPU 不是 GPU 數。',
    ],
    verify: '新的 NodeClaim 進入 Ready，Pod 從 Pending 變為 Running，並記下從 Pending 到 Running 的時間。',
    signal: '告警：Pod 處於 Pending 且 request 了 `nvidia.com/gpu` 超過 10 分鐘。',
    interview: '先看 scheduler events 分辨是「不能排」還是「沒容量」，再看 Karpenter log 分辨是限制條件還是 AWS 容量 / quota。',
  },
  {
    slug: 'container-cannot-see-gpu', n: 3, title: '主機 GPU 正常，容器卻看不到', layer: 'runtime', chapter: 'b-k8s-gpu', core: true,
    symptom: '節點上 `nvidia-smi` 正常，但容器內出現 `Failed to initialize NVML` 或 `no CUDA-capable device is detected`。',
    hypotheses: [
      'Pod 沒有 request `nvidia.com/gpu`，所以 device plugin 沒有把裝置注入容器。',
      'containerd 沒有設定 NVIDIA runtime，或 Pod 需要 `runtimeClassName: nvidia` 卻沒寫。',
      '使用 CDI 時，CDI spec 檔不存在或過期（driver 升級後沒有重新產生）。',
      '容器內 CUDA 版本比 driver 支援的還新。',
    ],
    checks: [
      { cmd: 'kubectl get pod <pod> -o jsonpath="{.spec.containers[*].resources}"', look: '有沒有 `nvidia.com/gpu`。' },
      { cmd: 'kubectl exec <pod> -- env | grep -E "NVIDIA_VISIBLE_DEVICES|CUDA"', look: 'device plugin 分配後通常會設定可見裝置。' },
      { cmd: 'kubectl get runtimeclass', look: '是否有 `nvidia` RuntimeClass，Pod 是否需要指定它。' },
      { cmd: 'nvidia-ctk cdi list', look: '節點上可用的 CDI 裝置名稱（需在節點上執行）。', priv: true },
      { cmd: 'kubectl exec <pod> -- nvidia-smi', look: '右上角 CUDA Version 是 driver 支援的最高版本，容器內 CUDA runtime 不能比它新。' },
    ],
    cause: '容器取得 GPU 需要三件事都成立：Pod request 了 GPU、device plugin 分配裝置、runtime（NVIDIA runtime hook 或 CDI）把裝置節點與 driver 函式庫掛進容器。',
    fix: [
      '補上 `resources.limits.nvidia.com/gpu`。',
      '依叢集設定加上 `runtimeClassName: nvidia`，或讓 toolkit 把 nvidia 設為 containerd 預設 runtime。',
      'Driver 升級後重新產生 CDI spec（GPU Operator 的 toolkit 會處理；AMI 自帶 toolkit 時由 AMI 處理）。',
    ],
    verify: '同一個 Pod 內 `nvidia-smi` 看到 GPU，並能跑一個最小的 CUDA 程式（例如 vLLM 啟動完成）。',
    signal: 'vLLM 啟動失敗會反映在 readiness 與 restart 次數；搭配 log 關鍵字 `NVML` 告警。',
    interview: 'Device plugin 負責「分配」，container runtime（hook 或 CDI）負責「注入」；主機正常代表 driver 正常，問題在分配或注入。',
  },
  {
    slug: 'startup-cuda-oom', n: 4, title: '模型啟動時 CUDA OOM', layer: 'serving', chapter: 'a-gpu-fundamentals', core: true,
    symptom: 'vLLM 載入模型時失敗：`torch.OutOfMemoryError: CUDA out of memory`，或錯誤訊息說 KV cache 放不下 `max_model_len` 長度的序列。',
    hypotheses: [
      'Weights 本身超過可用 VRAM（例如 7B BF16 約 15 GB，再加 overhead）。',
      '`gpu_memory_utilization` 預留給 vLLM 的比例扣掉 weights 後，KV cache 不夠放一條 `max_model_len` 的序列。',
      '同一張 GPU 上還有其他 process（另一個 Pod 用 time-slicing 共用）。',
      'Precision 設錯（例如 FP32 載入）。',
    ],
    checks: [
      { cmd: 'kubectl logs <pod> --previous | grep -iE "memory|kv cache|max_model_len|OutOfMemory"', look: 'vLLM 會印出 weights 佔用、可用 KV cache 容量與能放下的 token 數。' },
      { cmd: 'kubectl exec <pod> -- nvidia-smi --query-gpu=memory.used,memory.total --format=csv', look: '啟動前是否已經有記憶體被佔用。' },
      { cmd: 'kubectl get pod <pod> -o yaml | grep -A20 args', look: '`--dtype`、`--max-model-len`、`--gpu-memory-utilization`、`--tensor-parallel-size` 的實際值。' },
    ],
    cause: '啟動時的 VRAM ≈ weights + activation/CUDA graph 等 overhead + 預配置的 KV cache。vLLM 會依 `gpu_memory_utilization` 先算出能給 KV cache 的空間，放不下最長序列就拒絕啟動。',
    fix: [
      '降低 `--max-model-len`（例如從 32768 降到 8192），這是最直接的方法。',
      '換用量化版本或更小的模型；或用 TP=2 把 weights 分到兩張 GPU。',
      '確認沒有其他 process 共用 GPU；`gpu_memory_utilization` 不要設到 0.98 這種沒有餘裕的值。',
    ],
    verify: '用 [VRAM 計算器](calculators/) 估算後再部署；啟動 log 顯示的 KV cache token 容量 ≥ max_model_len × 預期 concurrency。',
    signal: 'Restart 次數上升 + log 關鍵字 `CUDA out of memory`（CUDA OOM 不會出現在 Kubernetes OOMKilled 指標裡）。',
    interview: '先算 weights，再算每個 token 的 KV cache 大小，乘上 context length 與 concurrency；啟動失敗通常是 max_model_len 太大而不是模型本身放不下。',
  },
  {
    slug: 'concurrency-oom-preemption', n: 5, title: '高並發時 OOM 或 preemption', layer: 'performance', chapter: 'd-performance',
    symptom: '負載上升後延遲突然變長，`vllm:num_preemptions_total` 增加，KV cache 使用率接近 100%，或出現 OOM。',
    hypotheses: [
      'KV cache 被長 context 的請求塞滿，scheduler 只好 preempt（回收）部分序列，之後重新計算。',
      '`max_num_seqs` 太大，同時跑的序列太多。',
      '輸出長度比預期長很多（沒有設定 max_tokens）。',
    ],
    checks: [
      { cmd: 'curl -s localhost:8000/metrics | grep -E "kv_cache_usage|num_preemptions|num_requests_(running|waiting)"', look: 'KV cache 使用率、preemption 次數、running/waiting 數量。指標名稱依 vLLM 版本可能不同。' },
      { cmd: 'kubectl logs <pod> | grep -i preempt', look: 'vLLM 在 preempt 時會印出警告。' },
    ],
    cause: 'KV cache 是有限的 block pool。PagedAttention 讓記憶體不會碎片化，但總量固定；同時進行的 token 總數超過容量時只能 preempt。',
    fix: [
      '降低 `--max-num-seqs`，或在 gateway 端限制每個 replica 的並發。',
      '要求 client 設定合理的 `max_tokens`；長 context 的流量分到專用的 replica。',
      '啟用 prefix caching（共用 system prompt 時有效）；或水平擴展 replica。',
    ],
    verify: '同一個 workload 重跑 benchmark：preemption 接近 0、p95 TTFT 回到 SLO 內，並記下吞吐量的變化。',
    signal: '告警：`rate(vllm:num_preemptions_total[5m]) > 0` 持續 10 分鐘，搭配 KV cache 使用率 > 90%。',
    interview: 'Preemption 是 KV cache 不夠的訊號，不是 bug；解法是限制並發、縮短序列或加容量，並用 benchmark 證明取捨。',
  },
  {
    slug: 'oomkilled-with-free-vram', n: 6, title: 'VRAM 還有空間，Pod 卻 OOMKilled', layer: 'runtime', chapter: 'f-observability', core: true,
    symptom: 'Pod 被重啟，`lastState.terminated.reason: OOMKilled`、exit code 137，但 GPU 記憶體使用率不高。',
    hypotheses: [
      '容器 memory limit（主機 RAM）太小：載入 weights 時會先經過 CPU 記憶體。',
      '`/dev/shm` 太小：PyTorch / NCCL 用 shared memory，TP>1 時特別明顯。',
      'Tokenizer、多個 API server worker 等額外的 CPU 記憶體用量。',
    ],
    checks: [
      { cmd: 'kubectl get pod <pod> -o jsonpath="{.status.containerStatuses[0].lastState}"', look: '`OOMKilled` 是 cgroup 記憶體（主機 RAM），與 VRAM 無關。' },
      { cmd: 'kubectl top pod <pod> --containers', look: '啟動與負載時的 RAM 用量。' },
      { cmd: 'kubectl exec <pod> -- df -h /dev/shm', look: '預設只有 64 MiB。' },
    ],
    cause: 'Kubernetes 的 OOMKilled 只看 cgroup 的主機記憶體。GPU 記憶體不足會是 CUDA OOM（process 自己丟出例外），兩者是不同的指標、不同的解法。',
    fix: [
      '依實測調高 memory request/limit（例如 7B 模型給 24–32 GiB 起跳，再依觀察調整）。',
      '掛載 `emptyDir: { medium: Memory, sizeLimit: ... }` 到 `/dev/shm`，大小要算進 memory limit。',
    ],
    verify: '重跑同樣負載不再 OOMKilled，`container_memory_working_set_bytes` 的高峰低於 limit 並有餘裕。',
    signal: '告警：`kube_pod_container_status_last_terminated_reason{reason="OOMKilled"}` 在 GPU namespace 出現。',
    interview: 'OOMKilled 是主機 RAM 的 cgroup 限制，CUDA OOM 是 GPU 記憶體；先看 terminated reason 再決定調哪個。',
  },
  {
    slug: 'high-util-low-throughput', n: 7, title: 'GPU 使用率很高，吞吐量卻很低', layer: 'performance', chapter: 'd-performance',
    symptom: '`DCGM_FI_DEV_GPU_UTIL` 接近 100%，但 output tokens/sec 遠低於預期。',
    hypotheses: [
      'GPU_UTIL 只代表「這段時間有 kernel 在跑」的比例，不代表 SM 都忙；decode 階段是 memory-bandwidth bound。',
      'Batch 太小：`max_num_seqs` 或 client 並發太低，每次 decode 只服務少數序列。',
      'Preemption 導致重複計算。',
    ],
    checks: [
      { cmd: 'curl -s localhost:8000/metrics | grep -E "num_requests_running|generation_tokens"', look: '同時在跑的序列數；running 很少時 batch 太小。' },
      { cmd: 'kubectl exec -n gpu-operator <dcgm-exporter-pod> -- curl -s localhost:9400/metrics | grep -E "SM_ACTIVE|DRAM_ACTIVE|GPU_UTIL"', look: '`DCGM_FI_PROF_SM_ACTIVE`、`DCGM_FI_PROF_DRAM_ACTIVE` 比 GPU_UTIL 更能說明瓶頸（需要 profiling 指標支援）。' },
    ],
    cause: 'Decode 每產生一個 token 都要讀一次全部 weights，速度受 memory bandwidth 限制；batch 越大，同一次讀取能服務越多序列，吞吐量才會上去。',
    fix: [
      '提高並發（client 端或 `max_num_seqs`），用 benchmark 找出吞吐量與延遲的平衡點。',
      '量化能減少每個 token 要讀的 bytes，對 decode 吞吐量有幫助（要另外驗證準確度）。',
    ],
    verify: '同一 workload 在不同 concurrency 下畫出 throughput–latency 曲線，確認吞吐量隨 batch 增加。',
    signal: 'Dashboard 同時顯示 GPU_UTIL、SM_ACTIVE、num_requests_running 與 tokens/sec，避免只看單一 GPU 使用率。',
    interview: 'GPU utilization 不是效率指標；decode 是 bandwidth bound，要看 batch size 與 tokens/sec。',
  },
  {
    slug: 'low-util-high-ttft', n: 8, title: 'GPU 使用率低，TTFT 卻很高', layer: 'performance', chapter: 'd-performance',
    symptom: 'p95 TTFT 超過 SLO，但 GPU 使用率不高。',
    hypotheses: [
      '請求在 vLLM 內排隊（`num_requests_waiting` 高），受 `max_num_seqs` 或 KV cache 限制。',
      'Prompt 很長，prefill 本身就慢；或 `max_num_batched_tokens` 太小讓 prefill 被切太多次。',
      'CPU 瓶頸：tokenization、API server 被 CPU limit throttle。',
      'Gateway / 網路延遲，或 client 端連線數限制。',
    ],
    checks: [
      { cmd: 'curl -s localhost:8000/metrics | grep -E "num_requests_waiting|time_to_first_token"', look: 'waiting 持續 > 0 代表在 vLLM 內排隊。' },
      { cmd: 'kubectl top pod <pod>', look: 'CPU 是否頂到 limit。' },
      { cmd: 'kubectl exec <pod> -- cat /sys/fs/cgroup/cpu.stat', look: '`nr_throttled` 持續增加代表被 CPU limit 限制。' },
    ],
    cause: 'TTFT = 排隊時間 + prefill 時間 + 網路。GPU 使用率低時通常不是 GPU 算不動，而是請求還沒送到 GPU。',
    fix: [
      '移除或調高 CPU limit，給 API server 足夠的 CPU。',
      '調整 `max_num_seqs` / `max_num_batched_tokens`；共用前綴時啟用 prefix caching。',
      '用 queue depth 當擴縮訊號，在排隊變長前就加 replica。',
    ],
    verify: '分別量測 gateway 延遲與 vLLM 內的 TTFT；修正後 waiting 接近 0、p95 TTFT 回到 SLO。',
    signal: '告警：`vllm:num_requests_waiting` 持續 > 0 且 p95 TTFT 超過 SLO。',
    interview: '把 TTFT 拆成排隊、prefill、網路三段，各自用指標證明，不要直接加 GPU。',
  },
  {
    slug: 'multi-gpu-slower', n: 9, title: '多 GPU 反而比單 GPU 慢', layer: 'performance', chapter: 'c-llm-serving',
    symptom: 'TP=2 的延遲或吞吐量比 TP=1 差。',
    hypotheses: [
      'Tensor parallel 每一層都要 all-reduce；GPU 之間只有 PCIe（例如 L4 沒有 NVLink），通訊成本高。',
      '模型太小，單張 GPU 就放得下，通訊成本大於分攤運算的好處。',
      '`/dev/shm` 太小或 NCCL 走錯傳輸方式。',
    ],
    checks: [
      { cmd: 'kubectl exec <pod> -- nvidia-smi topo -m', look: 'GPU 間是 NV#（NVLink）還是 PHB/PXB/SYS（PCIe 路徑）。' },
      { cmd: 'kubectl logs <pod> | grep -i nccl', look: '設定 `NCCL_DEBUG=INFO` 後可看到 NCCL 使用的傳輸方式。' },
    ],
    cause: 'TP 把每一層的矩陣切開，每層結束都要交換結果；互連頻寬低時，通訊時間可能超過省下的運算時間。',
    fix: [
      '模型放得下單 GPU 時，用多個 TP=1 replica（data parallel）通常吞吐量更好。',
      'TP 留給放不下單 GPU 的模型，或需要降低單請求延遲且有 NVLink 的情況。',
    ],
    verify: '同模型、同 workload、同 revision 下比較 TP=1×2 replicas 與 TP=2×1 replica，記錄延遲與吞吐量。',
    signal: 'Benchmark 結果檔要記錄 TP 設定與 `nvidia-smi topo -m` 的輸出，方便比較。',
    interview: 'TP 解決「放不下」與「單請求延遲」，DP 解決「吞吐量」；要看互連拓撲再決定。',
  },
  {
    slug: 'node-ready-service-not-ready', n: 10, title: '節點 Ready，服務遲遲不 Ready', layer: 'serving', chapter: 'e-autoscaling-cost', core: true,
    symptom: 'GPU 節點已 Ready，vLLM Pod 也 Running，但 readiness 一直失敗，或反覆 CrashLoopBackOff。',
    hypotheses: [
      'Image 很大（vLLM image 數 GB），還在 pull。',
      '模型從 Hugging Face 下載中（速度、rate limit、gated model 缺 token）。',
      '模型載入到 GPU、CUDA graph capture 需要時間，startupProbe 太短把容器殺掉了。',
      'GPU validator 還沒完成，Pod 拿不到 GPU。',
    ],
    checks: [
      { cmd: 'kubectl describe pod <pod> | sed -n "/Events/,$p"', look: 'Pulling / Pulled 的時間差、probe 失敗次數。' },
      { cmd: 'kubectl logs <pod> -f', look: '下載進度、載入 weights、"Application startup complete" 的時間點。' },
      { cmd: 'kubectl get pod <pod> -o jsonpath="{.status.containerStatuses[0].restartCount}"', look: '重啟次數一直增加通常是 probe 太嚴格。' },
    ],
    cause: '冷啟動是好幾段時間的加總：節點啟動 → driver/validator → image pull → 模型下載 → 載入 GPU → ready。只看節點 Ready 會漏掉後面幾段。',
    fix: [
      '用 startupProbe（`failureThreshold × periodSeconds` 涵蓋最壞情況），readinessProbe 打 `/health`。',
      '模型放 PVC 或 S3 快取，避免每次從 Hugging Face 下載；image 預先拉到節點或用較大的 root volume。',
      '鎖定 model revision，避免同一個 tag 下載到不同內容。',
    ],
    verify: '量測並記錄每一段的時間（見 Lab 09 的冷啟動腳本），修正後重啟次數為 0。',
    signal: '指標：Pod 建立到 Ready 的時間（`kube_pod_status_ready` 與建立時間的差）；告警：restart 次數增加。',
    interview: '把冷啟動拆段量測，最長的通常是 image 與模型；這也決定了擴縮時需要多少 warm capacity。',
  },
  {
    slug: 'scaling-oscillation', n: 11, title: '擴縮來回震盪', layer: 'scaling', chapter: 'e-autoscaling-cost',
    symptom: 'Replica 數在短時間內一直上下跳，新 Pod 還沒 Ready 就被縮掉，GPU 節點反覆建立又回收。',
    hypotheses: [
      '用 GPU utilization 當擴縮訊號：新 replica 一加入，平均使用率下降，馬上觸發縮容。',
      'Cooldown / stabilization window 比冷啟動時間短。',
      '指標有延遲（scrape interval + rate window），控制迴圈看到的是舊資料。',
    ],
    checks: [
      { cmd: 'kubectl get hpa -w', look: '目前值與目標值的變化節奏。' },
      { cmd: 'kubectl describe scaledobject <name>', look: 'KEDA 的 trigger、cooldownPeriod、HPA behavior 設定。' },
      { cmd: 'kubectl get events --sort-by=.lastTimestamp | grep -i scaled', look: 'Scale up / down 事件的間隔。' },
    ],
    cause: '控制迴圈的反應時間短於系統的反應時間（冷啟動數分鐘）就會震盪；平均型指標在加減 replica 後會立刻改變，讓問題更嚴重。',
    fix: [
      '用 queue depth（每個 replica 的 waiting + running 請求數）當主要訊號。',
      '縮容的 `stabilizationWindowSeconds` 設得比冷啟動時間長；擴容可以快、縮容要慢。',
      '保留 `minReplicaCount` 作為 warm capacity。',
    ],
    verify: '用階梯式負載重跑：replica 只朝一個方向變化，負載停止後依 stabilization window 緩慢縮容。',
    signal: '告警：1 小時內 replica 數變化超過 N 次。',
    interview: '擴縮訊號要反映「需求」而不是「使用率」；縮容的穩定時間要大於冷啟動時間。',
  },
  {
    slug: 'spot-interruption', n: 12, title: 'Spot 中斷', layer: 'scaling', chapter: 'b-k8s-gpu',
    symptom: 'Spot GPU 節點收到中斷通知，上面的推論 Pod 被驅逐，部分請求失敗，替代容量不一定拿得到。',
    hypotheses: [
      'Karpenter 沒有設定 interruption queue，來不及 cordon/drain。',
      'Pod 沒有足夠的 `terminationGracePeriodSeconds` 完成進行中的請求。',
      '只允許單一 instance type / AZ，替代容量也缺貨。',
    ],
    checks: [
      { cmd: 'kubectl get events -A --field-selector reason=SpotInterrupted', look: 'Karpenter 收到中斷事件的時間（事件名稱依版本而異）。' },
      { cmd: 'kubectl logs -n kube-system deploy/karpenter | grep -i interrupt', look: '是否從 SQS 收到事件並開始 drain。' },
      { cmd: 'kubectl get pdb -A', look: 'PodDisruptionBudget 是否存在、是否過於嚴格。' },
    ],
    cause: 'EC2 Spot 中斷只有約 2 分鐘通知。Karpenter 透過 EventBridge → SQS 接收通知，提前 cordon 並啟動替代節點；但 GPU 冷啟動通常超過 2 分鐘，所以必須有餘裕容量。',
    fix: [
      '設定 Karpenter interruption queue（Terraform 模組已建立 SQS 與 EventBridge 規則）。',
      'NodePool 允許多個 GPU instance family 與 AZ；On-demand NodePool 作為備援（weight 較低）。',
      '對延遲敏感的服務保留 On-demand 的最低 replica，Spot 只承擔額外負載。',
      '設定 PDB 與足夠的 terminationGracePeriodSeconds，讓進行中的 streaming 請求能結束。',
    ],
    verify: '用 AWS FIS 或手動 cordon/drain 模擬：請求錯誤率與恢復時間在可接受範圍內。',
    signal: '指標：中斷事件數、替代節點 Ready 時間、中斷期間的 5xx 比例。',
    interview: 'Spot 適合可以中斷的額外容量；GPU 冷啟動比中斷通知長，所以要用 On-demand 底線加多種 instance type。',
  },
  {
    slug: 'prefix-cache-hit-drop', n: 13, title: '擴容之後 prefix cache 命中率下降、TTFT 變高', layer: 'performance', chapter: 'h-routing-disaggregation',
    symptom: '從 1 個 replica 擴到 2 個以後，GPU 多了一倍，但 p95 TTFT 沒有變好甚至變差；Inference dashboard 的 prefix cache hit rate 明顯下降。',
    hypotheses: [
      '一般 Service 不看請求內容，同一個前綴（system prompt、多輪對話歷史）被分散到兩個 replica，每個 replica 都要各算一次。',
      '前綴的總量超過單一 replica 的 KV cache，快取一直被擠掉，路由再好也沒用。',
      '新 replica 剛啟動、快取是空的，命中率只是暫時下降。',
      'Workload 本身變了（前綴變短或不再共用），不是路由問題。',
    ],
    checks: [
      { cmd: 'kubectl -n models exec <pod> -- curl -s localhost:8000/metrics | grep -E "^vllm:prefix_cache_(hits|queries)_total"', look: '每個 Pod 的 hits / queries。兩個 Pod 都低、而且相近，代表前綴被打散。' },
      { cmd: 'kubectl -n models get svc <service> -o jsonpath="{.spec.sessionAffinity}"', look: '`None` 表示完全沒有親和性，請求隨機分配。' },
      { cmd: 'kubectl -n models logs <vllm-pod> | grep -i "KV cache"', look: '單一 replica 能放多少 token，對照前綴總量（前綴數 × 前綴長度）。' },
      { cmd: 'kubectl -n models logs deploy/<router>-epp -c epp --tail=50', look: '（已用 llm-d router 時）同一個前綴是否固定送到同一個 endpoint。' },
    ],
    cause: '請求路由不考慮 prefix cache：一般 Kubernetes Service（kube-proxy）只做連線層級的負載分散，同一個前綴會落在不同 replica，每個 replica 都重算 prefill，快取也互相擠掉。',
    fix: [
      '改用 InferencePool + endpoint picker（llm-d router）：prefix-cache affinity 把同一前綴留在已有快取的 replica，再用負載分數避免熱點。',
      '不要用 Service 的 `sessionAffinity: ClientIP` 代替：所有流量經過同一個 gateway 或批次 client 時，會全部黏在一個 replica。',
      '如果前綴總量超過單一 replica 的 KV cache，這是容量問題：增加 KV cache（量化、較小的 max_model_len）或依前綴分組部署。',
    ],
    verify: '同一個 workload、同樣的 replica 數，比較 Service 與 router 的 prefix cache 命中率和 p50/p95 TTFT；新 Pod 啟動後命中率要能回升。',
    signal: '`vllm:prefix_cache_hits_total / vllm:prefix_cache_queries_total` 依模型與 Pod 分開看；擴容後下降就要檢查路由。',
    interview: 'Scaling out behind a plain Service can lower the prefix cache hit rate, because requests sharing a prefix land on different replicas and each recomputes it. I route with an InferencePool and an endpoint picker that keeps a prefix on its cache-warm replica and falls back to load when that replica is busy.',
  },
  {
    slug: 'pd-kv-transfer-stall', n: 14, title: 'P/D 分離後請求卡住或失敗', layer: 'serving', chapter: 'h-routing-disaggregation',
    symptom: '改成 prefill/decode 分離後，請求逾時或回錯誤；prefill Pod 的 log 顯示 prompt 已處理，decode Pod 卻一直沒有開始產生 token。',
    hypotheses: [
      'NIXL 的 side channel（預設 TCP 5600）在兩個 Pod 之間不通，例如被 NetworkPolicy 或 security group 擋住。',
      '`VLLM_NIXL_SIDE_CHANNEL_HOST` 不是 Pod IP，對方連到錯的位址。',
      '兩個角色的引擎參數不一致（`--block-size`、模型 revision、dtype），KV block 對不上。',
      'Decode Pod 的 routing sidecar 連不到 prefill Pod，或 router 的 prefill / decode 過濾條件選不到 Pod（label 錯）。',
    ],
    checks: [
      { cmd: 'kubectl -n models get pods -l llm-d.ai/guide=<guide> -L llm-d.ai/role -o wide', look: '兩種角色都 Ready，label 正確，IP 與節點位置。' },
      { cmd: 'kubectl -n models logs -l llm-d.ai/role=decode -c routing-proxy --tail=50', look: 'Sidecar 有沒有呼叫 prefill、有沒有錯誤或逾時。' },
      { cmd: 'kubectl -n models logs -l llm-d.ai/role=decode -c modelserver --tail=50 | grep -i -E "nixl|ucx|kv|timeout"', look: 'KV 傳輸是否開始、選了哪個 UCX transport、有沒有連線錯誤。' },
      { cmd: 'kubectl -n models get networkpolicy', look: '有沒有規則只放行 8000，擋掉 5600 與 UCX 資料連線。' },
    ],
    cause: 'P/D 多了一段網路路徑：decode 要從 prefill 拉 KV cache。這段路徑不通（port 被擋、位址錯）或兩端參數不一致時，請求會停在 prefill 完成、decode 尚未開始的中間狀態。',
    fix: [
      '放行 prefill 與 decode Pod 之間的 TCP 5600 與 UCX 資料連線。',
      '確認兩個角色的 `--block-size`、模型 revision、dtype 一致，`VLLM_NIXL_SIDE_CHANNEL_HOST` 用 `status.podIP`。',
      '正式環境把同一組 prefill/decode 放在同一個高速網路域（EFA、InfiniBand、RoCE），不要走一般 TCP。',
    ],
    verify: '經由 router 送一個請求成功；短 benchmark 錯誤數為 0；decode log 顯示收到 KV。',
    signal: '請求逾時數、decode 端 TTFT 突然變長；P/D 的 TTFT 要拆成 prefill 時間 + KV 傳輸時間 + decode 第一步來看。',
    interview: 'With disaggregation a request depends on a network hop: the decode pod pulls the KV cache from the prefill pod over NIXL. When requests hang after prefill, I check that both roles are ready, that the side-channel port is reachable, that the advertised host is the pod IP, and that both engines use the same block size and model revision.',
  },
];

export function scenarioBySlug(slug: string) {
  return SCENARIOS.find((s) => s.slug === slug);
}
