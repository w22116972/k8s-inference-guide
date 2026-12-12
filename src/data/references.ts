export interface Ref { title: string; url: string; note: string }
export interface RefGroup { label: string; items: Ref[] }

// Primary sources only. Checked 2026-12; version-specific commands must be verified at implementation time.
export const REFERENCES: RefGroup[] = [
  { label: 'GPU 與 NVIDIA 堆疊', items: [
    { title: 'NVIDIA GPU Operator', url: 'https://docs.nvidia.com/datacenter/cloud-native/gpu-operator/latest/index.html', note: '元件、ClusterPolicy、平台支援矩陣' },
    { title: 'NVIDIA Container Toolkit', url: 'https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/latest/index.html', note: 'runtime 設定與 CDI' },
    { title: 'NVIDIA k8s-device-plugin', url: 'https://github.com/NVIDIA/k8s-device-plugin', note: 'time-slicing 設定' },
    { title: 'DCGM exporter', url: 'https://github.com/NVIDIA/dcgm-exporter', note: '指標清單與預設 counters' },
    { title: 'CUDA compatibility', url: 'https://docs.nvidia.com/deploy/cuda-compatibility/', note: 'driver 與 CUDA runtime 的相容規則' },
  ] },
  { label: 'Kubernetes 與 AWS', items: [
    { title: 'AWS EKS best practices — AI/ML', url: 'https://docs.aws.amazon.com/eks/latest/best-practices/aiml.html', note: 'GPU 節點、儲存、網路建議' },
    { title: 'AWS EKS user guide', url: 'https://docs.aws.amazon.com/eks/latest/userguide/what-is-eks.html', note: 'accelerated AMI、add-ons' },
    { title: 'Karpenter', url: 'https://karpenter.sh/docs/', note: 'NodePool、EC2NodeClass、disruption、interruption' },
    { title: 'Kubernetes — Schedule GPUs', url: 'https://kubernetes.io/docs/tasks/manage-gpus/scheduling-gpus/', note: 'extended resource 規則' },
    { title: 'Kubernetes — Dynamic Resource Allocation', url: 'https://kubernetes.io/docs/concepts/scheduling-eviction/dynamic-resource-allocation/', note: 'ResourceClaim' },
    { title: 'KEDA', url: 'https://keda.sh/docs/', note: 'Prometheus scaler、ScaledObject' },
  ] },
  { label: 'LLM serving', items: [
    { title: 'vLLM documentation', url: 'https://docs.vllm.ai/en/stable/', note: '引擎參數、metrics、benchmark CLI' },
    { title: 'Efficient Memory Management for LLM Serving with PagedAttention', url: 'https://arxiv.org/abs/2309.06180', note: 'vLLM 論文（Kwon et al., SOSP 2023）' },
    { title: 'Orca: A Distributed Serving System for Transformer-Based Generative Models', url: 'https://www.usenix.org/conference/osdi22/presentation/yu', note: 'iteration-level（continuous）batching（OSDI 2022）' },
    { title: 'SGLang', url: 'https://docs.sglang.io/', note: '另一個推論引擎：server arguments、production metrics' },
    { title: 'vLLM — Speculative decoding', url: 'https://docs.vllm.ai/en/latest/features/speculative_decoding/', note: 'draft model、n-gram、EAGLE、MTP 與 acceptance 指標' },
    { title: 'vLLM — Expert parallel deployment', url: 'https://docs.vllm.ai/en/latest/serving/expert_parallel_deployment/', note: '--enable-expert-parallel、EP = TP × DP、all-to-all backend' },
    { title: 'vLLM — FP8 quantization', url: 'https://docs.vllm.ai/en/latest/features/quantization/llm_compressor/fp8/', note: 'compute capability 與 W8A8 / W8A16' },
  ] },
  { label: '路由、分離式服務與排程', items: [
    { title: 'Gateway API Inference Extension', url: 'https://gateway-api-inference-extension.sigs.k8s.io/', note: 'InferencePool API 與 EPP 協定' },
    { title: 'llm-d', url: 'https://llm-d.ai/docs/well-lit-paths', note: 'optimized baseline、P/D 分離、wide EP 等部署路徑' },
    { title: 'llm-d repository', url: 'https://github.com/llm-d/llm-d', note: 'guides/ 下的 router values 與 DisaggregatedSet 範例' },
    { title: 'LeaderWorkerSet', url: 'https://lws.sigs.k8s.io/', note: 'LWS 與 DisaggregatedSet' },
    { title: 'NVIDIA Dynamo', url: 'https://github.com/ai-dynamo/dynamo', note: 'KV-aware 路由、分離式服務' },
    { title: 'NVIDIA DRA driver for GPUs', url: 'https://github.com/kubernetes-sigs/dra-driver-nvidia-gpu', note: 'Helm values、DeviceClass' },
    { title: 'Amazon EKS — NVIDIA DRA driver or device plugin', url: 'https://docs.aws.amazon.com/eks/latest/userguide/device-management-nvidia-dra-device-plugin.html', note: 'EKS 上的 DRA 安裝與限制' },
    { title: 'Kueue', url: 'https://kueue.sigs.k8s.io/docs/', note: 'ClusterQueue、LocalQueue、topology-aware scheduling' },
  ] },
  { label: 'IaC、交付與觀測', items: [
    { title: 'Terragrunt', url: 'https://terragrunt.gruntwork.io/docs/', note: '' },
    { title: 'terraform-aws-modules/eks', url: 'https://github.com/terraform-aws-modules/terraform-aws-eks', note: 'EKS 與 Karpenter 子模組' },
    { title: 'Argo CD', url: 'https://argo-cd.readthedocs.io/en/stable/', note: 'Application、sync、rollback' },
    { title: 'Prometheus — Histograms and summaries', url: 'https://prometheus.io/docs/practices/histograms/', note: 'histogram_quantile 的正確用法' },
    { title: 'Google SRE Workbook — Implementing SLOs', url: 'https://sre.google/workbook/implementing-slos/', note: 'SLI/SLO 與 error budget' },
  ] },
];
