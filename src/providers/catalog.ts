// Canonical model catalog. Each model can be reached through several providers;
// the router picks the first route whose key is configured. Add rows freely —
// this is where "hella options" lives.

export interface Route {
  provider: "fal" | "replicate" | "custom" | "comfy" | "agnes" | "zhipu" | "novai";
  providerModel: string;
}

export type ModelKind = "t2v" | "i2v" | "both" | "image" | "upscale" | "lipsync" | "v2v";

export interface ModelEntry {
  id: string; // canonical, what users type
  label: string;
  kind: ModelKind;
  routes: Route[];
}

export const CATALOG: ModelEntry[] = [
  {
    id: "agnes-video-flash",
    label: "Agnes Video 2.5 Flash (720p)",
    kind: "t2v",
    routes: [{ provider: "agnes", providerModel: "agnes-video-2.5-flash" }],
  },
  {
    id: "cogvideox-flash",
    label: "Zhipu CogVideoX-Flash (Free API)",
    kind: "both",
    routes: [{ provider: "zhipu", providerModel: "cogvideox-flash" }],
  },
  {
    id: "novai-cogvideox-flash",
    label: "NovAI CogVideoX-Flash (6s clips)",
    kind: "t2v",
    routes: [{ provider: "novai", providerModel: "cogvideox-flash" }],
  },
  { id: "flux-3-image-comfy", label: "FLUX 3 Image (Comfy Router)", kind: "image", routes: [{ provider: "comfy", providerModel: "bfl/flux-3-image" }] },
  { id: "nano-banana-2.1-comfy", label: "Nano Banana 2.1 (Comfy Router)", kind: "image", routes: [{ provider: "comfy", providerModel: "vertexai/gemini-nano-banana-2.1" }] },
  { id: "nano-banana-pro-comfy", label: "Nano Banana Pro (Comfy Router)", kind: "image", routes: [{ provider: "comfy", providerModel: "vertexai/gemini-3-pro-image" }] },
  { id: "qwen-image-3-comfy", label: "Qwen Image 3.0 (Comfy Router)", kind: "image", routes: [{ provider: "comfy", providerModel: "qwen/qwen-image-3.0" }] },
  { id: "seedream-5-flash-comfy", label: "Seedream 5.0 Flash (Comfy Router)", kind: "image", routes: [{ provider: "comfy", providerModel: "byteplus/seedream-5-0-flash-260915" }] },
  { id: "seedream-5-pro-comfy", label: "Seedream 5.0 Pro (Comfy Router)", kind: "image", routes: [{ provider: "comfy", providerModel: "byteplus/seedream-5-0-pro-260628" }] },
  { id: "kling-image-o1-comfy", label: "Kling Image O1 (Comfy Router)", kind: "image", routes: [{ provider: "comfy", providerModel: "kling/kling-image-o1" }] },
  { id: "gpt-image-2-comfy", label: "GPT Image 2 (Comfy Router)", kind: "image", routes: [{ provider: "comfy", providerModel: "openai/gpt-image-2" }] },
  { id: "grok-imagine-image-comfy", label: "Grok Imagine Image 2.0 (Comfy Router)", kind: "image", routes: [{ provider: "comfy", providerModel: "xai/grok-imagine-image-2.0" }] },

  {
    id: "seedance-2.5",
    label: "ByteDance Seedance 2.5 (Comfy Router)",
    kind: "both",
    routes: [{ provider: "comfy", providerModel: "byteplus/dreamina-seedance-2-5-260628" }],
  },
  {
    id: "kling-3-omni",
    label: "Kling 3.0 Omni (Comfy Router)",
    kind: "both",
    routes: [{ provider: "comfy", providerModel: "kling/kling-v3-omni" }],
  },
  {
    id: "veo-3.1-comfy",
    label: "Google Veo 3.1 (Comfy Router)",
    kind: "both",
    routes: [{ provider: "comfy", providerModel: "veo/veo-3.1-generate-001" }],
  },
  {
    id: "wan-3.0-comfy",
    label: "Alibaba Wan 3.0 (Comfy Router)",
    kind: "both",
    routes: [{ provider: "comfy", providerModel: "wan/wan3.0-video" }],
  },
  {
    id: "ltx-2.5-pro-comfy",
    label: "LTX 2.5 Pro (Comfy Router, text-to-video)",
    kind: "t2v",
    routes: [{ provider: "comfy", providerModel: "ltx/ltx-2-5-pro" }],
  },
  { id: "veo-3.1-fast-comfy", label: "Google Veo 3.1 Fast (Comfy Router)", kind: "both", routes: [{ provider: "comfy", providerModel: "veo/veo-3.1-fast-generate-001" }] },
  { id: "ltx-2.5-fast-comfy", label: "LTX 2.5 Fast (Comfy Router)", kind: "t2v", routes: [{ provider: "comfy", providerModel: "ltx/ltx-2-5-fast" }] },
  { id: "flux-3-video-comfy", label: "FLUX 3 Video (Comfy Router)", kind: "both", routes: [{ provider: "comfy", providerModel: "bfl/flux-3-video" }] },
  { id: "grok-imagine-video-comfy", label: "Grok Imagine Video 1.5 (Comfy Router)", kind: "both", routes: [{ provider: "comfy", providerModel: "xai/grok-imagine-video-1.5" }] },
  {
    id: "minimax-h3-comfy",
    label: "MiniMax H3 (Comfy Router)",
    kind: "both",
    routes: [{ provider: "comfy", providerModel: "minimax/minimax-h3" }],
  },

  {
    id: "seedance-2.0",
    label: "ByteDance Seedance 2.0",
    kind: "both",
    routes: [
      { provider: "fal", providerModel: "fal-ai/bytedance/seedance/v1/pro/text-to-video" },
      { provider: "replicate", providerModel: "bytedance/seedance-1-pro" },
    ],
  },
  {
    id: "kling-2.5",
    label: "Kuaishou Kling 2.5",
    kind: "both",
    routes: [
      { provider: "fal", providerModel: "fal-ai/kling-video/v2.5-turbo/pro/text-to-video" },
      { provider: "replicate", providerModel: "kwaivgi/kling-v2.5-turbo-pro" },
    ],
  },
  {
    id: "veo-3.1",
    label: "Google Veo 3.1",
    kind: "both",
    routes: [
      { provider: "fal", providerModel: "fal-ai/veo3.1" },
      { provider: "replicate", providerModel: "google/veo-3.1" },
    ],
  },
  {
    id: "wan-2.2",
    label: "Alibaba Wan 2.2 (open weights)",
    kind: "both",
    routes: [
      { provider: "fal", providerModel: "fal-ai/wan/v2.2-a14b/text-to-video" },
      { provider: "replicate", providerModel: "wan-video/wan-2.2-t2v-a14b" },
      { provider: "custom", providerModel: "wan-2.2" },
    ],
  },
  {
    id: "hunyuan",
    label: "Tencent HunyuanVideo (open weights)",
    kind: "t2v",
    routes: [
      { provider: "fal", providerModel: "fal-ai/hunyuan-video" },
      { provider: "replicate", providerModel: "tencent/hunyuan-video" },
      { provider: "custom", providerModel: "hunyuan" },
    ],
  },
  {
    id: "ltx",
    label: "Lightricks LTX-Video (open weights, fast)",
    kind: "both",
    routes: [
      { provider: "fal", providerModel: "fal-ai/ltx-video" },
      { provider: "custom", providerModel: "ltx" },
    ],
  },
  {
    id: "minimax-hailuo",
    label: "MiniMax Hailuo 02",
    kind: "both",
    routes: [
      { provider: "fal", providerModel: "fal-ai/minimax/hailuo-02/standard/text-to-video" },
      { provider: "replicate", providerModel: "minimax/hailuo-02" },
    ],
  },

  // --- Operations (everything Higgsfield does beyond plain t2v) ---
  {
    id: "image", // start-frame / poster generation for image-to-video
    label: "FLUX.1 image (start frames)",
    kind: "image",
    routes: [
      { provider: "fal", providerModel: "fal-ai/flux/dev" },
      { provider: "replicate", providerModel: "black-forest-labs/flux-dev" },
    ],
  },
  {
    id: "upscale", // enhance / upres a generated clip
    label: "Video upscaler",
    kind: "upscale",
    routes: [
      { provider: "fal", providerModel: "fal-ai/topaz/upscale/video" },
      { provider: "replicate", providerModel: "topazlabs/video-upscale" },
    ],
  },
  {
    id: "lipsync", // Speak / LipSync Studio
    label: "LipSync (talking video)",
    kind: "lipsync",
    routes: [
      { provider: "fal", providerModel: "fal-ai/sync-lipsync" },
      { provider: "replicate", providerModel: "bytedance/latentsync" },
    ],
  },
  {
    id: "restyle", // video-to-video restyle
    label: "Restyle (video-to-video)",
    kind: "v2v",
    routes: [
      { provider: "fal", providerModel: "fal-ai/wan/v2.2-a14b/video-to-video" },
      { provider: "custom", providerModel: "restyle" },
    ],
  },
];

export function findModel(id: string): ModelEntry | undefined {
  return CATALOG.find((m) => m.id === id);
}
