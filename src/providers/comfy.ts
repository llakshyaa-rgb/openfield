// Comfy Router provider adapter. Request schemas follow Comfield's MIT-licensed
// model builders; queue, sync fallback and result handling use the official SDK.
import { comfy, routerErrors, type RequestHandle, type RunResult } from "@comfyorg/sdk";
import type { GenerateParams, Job, JobStatus, Provider } from "./types.js";

type Json = Record<string, any>;
const active = new Map<string, Job>();
const handles = new Map<string, RequestHandle>();
const monitors = new Map<string, Promise<void>>();

function compact<T extends Json>(value: T): T {
  for (const key of Object.keys(value)) if (value[key] === undefined) delete value[key];
  return value;
}
function imageData(value: string): { bytesBase64Encoded: string; mimeType: string } {
  const match = /^data:(image\/[\w.+-]+);base64,(.+)$/s.exec(value);
  if (!match) throw new Error("Comfy Router image inputs must be valid image data URLs.");
  return { bytesBase64Encoded: match[2], mimeType: match[1] };
}
async function normalizeImage(value: string): Promise<string> {
  if (value.startsWith("data:image/")) return value;
  if (!/^https?:\/\//i.test(value)) throw new Error("Comfy Router image inputs must be data URLs or public HTTP(S) URLs.");
  const response = await fetch(value, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`Could not download reference image (HTTP ${response.status}).`);
  const mime = response.headers.get("content-type")?.split(";")[0] ?? "";
  if (!mime.startsWith("image/")) throw new Error("Reference URL did not return an image.");
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength > 12 * 1024 * 1024) throw new Error("Reference images must be no larger than 12 MB.");
  return `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
}
async function normalizeImages(params: GenerateParams): Promise<GenerateParams> {
  const [image, endImage, ...references] = await Promise.all([
    params.image ? normalizeImage(params.image) : Promise.resolve(undefined),
    params.endImage ? normalizeImage(params.endImage) : Promise.resolve(undefined),
    ...(params.references ?? []).map(normalizeImage),
  ]);
  return { ...params, image, endImage, references };
}
function imageRefs(params: GenerateParams): string[] {
  return [...new Set([...(params.image ? [params.image] : []), ...(params.references ?? [])])];
}
function withKlingRefs(prompt: string, count: number): string {
  if (!count || /<<<image_\d+>>>/.test(prompt)) return prompt;
  return `${prompt} (References: ${Array.from({ length: count }, (_, i) => `<<<image_${i + 1}>>>`).join(", ")})`;
}

function nearest(value: number, allowed: number[], fallback: number): number {
  return allowed.reduce((best, candidate) => Math.abs(candidate - value) < Math.abs(best - value) ? candidate : best, fallback);
}
function dimensions(ratio: string, pixels: number): string {
  const [rw, rh] = ratio.split(":").map(Number);
  const aspect = Number.isFinite(rw / rh) && rw > 0 && rh > 0 ? rw / rh : 16 / 9;
  const width = Math.max(256, Math.round(Math.sqrt(pixels * aspect) / 16) * 16);
  const height = Math.max(256, Math.round((width / aspect) / 16) * 16);
  return width + "*" + height;
}
function imageResolution(providerModel: string, value: string): string {
  const lower = value.toLowerCase();
  if (providerModel === "bfl/flux-3-image") return lower === "4k" ? "4k" : lower === "1080p" || lower === "2k" ? "2k" : lower === "1.5k" ? "1.5k" : "1k";
  if (providerModel === "openai/gpt-image-2") return lower === "4k" || lower === "high" ? "high" : lower === "720p" || lower === "low" ? "low" : "medium";
  if (providerModel.includes("gemini-")) return lower === "4k" ? "4K" : lower === "720p" ? "1K" : "2K";
  if (providerModel === "kling/kling-image-o1") return lower === "4k" ? "4k" : lower === "720p" ? "1k" : "2k";
  return value;
}
function videoDuration(providerModel: string, value: number): number {
  const allowed: Record<string, number[]> = {
    "byteplus/dreamina-seedance-2-5-260628": [5, 8, 10, 15],
    "kling/kling-v3-omni": [5, 10, 15],
    "veo/veo-3.1-generate-001": [4, 6, 8],
    "wan/wan3.0-video": [5, 10, 15, 30],
    "ltx/ltx-2-5-pro": [4, 6, 8, 10],
    "minimax/minimax-h3": [5, 10, 15],
    "xai/grok-imagine-video-1.5": [5, 8, 10, 15],
    "bfl/flux-3-video": [5, 8, 10, 15, 20],
  };
  const values = allowed[providerModel];
  return values ? nearest(value, values, values[0]) : value;
}
function videoResolution(providerModel: string, value: string): string {
  const lower = value.toLowerCase();
  if (providerModel === "minimax/minimax-h3") return lower === "4k" || lower === "2k" ? "2K" : "768P";
  if (providerModel === "wan/wan3.0-video") return lower === "4k" ? "1080P" : lower.toUpperCase();
  if (providerModel === "byteplus/dreamina-seedance-2-5-260628") return lower === "4k" ? "1080p" : lower;
  if (providerModel === "ltx/ltx-2-5-pro") return lower === "4k" ? "1080p" : lower;
  if (providerModel === "kling/kling-v3-omni") return lower === "4k" ? "1080p" : lower;
  if (providerModel === "veo/veo-3.1-generate-001" || providerModel === "veo/veo-3.1-fast-generate-001") return lower === "4k" ? "1080p" : lower;
  if (providerModel === "wan/wan3.0-video") return lower === "4k" ? "1080P" : lower.toUpperCase();
  if (providerModel === "bfl/flux-3-video") return lower === "720p" ? "hd" : "fhd";
  return value;
}

/** Exact native request envelopes for Comfy Router models. */
export function buildComfyInput(params: GenerateParams): Json {
  const refs = imageRefs(params);
  const start = params.image;
  const end = params.endImage;
  const seed = typeof params.extra?.seed === "number" ? params.extra.seed : undefined;
  const duration = videoDuration(params.providerModel, params.durationSec ?? 5);
  const ratio = params.aspectRatio ?? "16:9";
  const resolution = params.resolution ?? "720p";
  const imgResolution = imageResolution(params.providerModel, resolution);
  const vidResolution = videoResolution(params.providerModel, resolution);
  const audio = Boolean(params.withAudio);
  switch (params.providerModel) {
    case "bfl/flux-3-image":
      return compact({ prompt: params.prompt, aspect_ratio: ratio, resolution: imgResolution, images: refs.length ? refs.map(imageData).map(x => x.bytesBase64Encoded) : undefined });
    case "vertexai/gemini-nano-banana-2.1":
    case "vertexai/gemini-3-pro-image": {
      const parts: Json[] = refs.slice(0, 8).map(value => { const img = imageData(value); return { inlineData: { mimeType: img.mimeType, data: img.bytesBase64Encoded } }; });
      parts.push({ text: params.prompt });
      return { contents: [{ role: "user", parts }], generationConfig: compact({ responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio: ratio, imageSize: imgResolution }, seed }), uploadImagesToStorage: true };
    }
    case "qwen/qwen-image-3.0":
      return { input: { messages: [{ role: "user", content: [...refs.slice(0, 3).map(url => ({ image: url })), { text: params.prompt }] }] }, parameters: compact({ n: 1, size: dimensions(ratio, imgResolution === "2K" ? 4_000_000 : 1_050_000), seed, negative_prompt: params.negativePrompt, prompt_extend: true, watermark: false }) };
    case "byteplus/seedream-5-0-flash-260915":
    case "byteplus/seedream-5-0-pro-260628":
      return compact({ prompt: params.prompt, size: dimensions(ratio, resolution.toLowerCase() === "4k" ? 4_100_000 : resolution.toLowerCase() === "720p" ? 1_100_000 : 2_400_000).replace("*", "x"), image: refs.length ? refs.map(imageData).map(x => `data:${x.mimeType};base64,${x.bytesBase64Encoded}`) : undefined, seed, watermark: false, response_format: "url" });
    case "kling/kling-image-o1":
      return compact({ prompt: withKlingRefs(params.prompt, refs.length), aspect_ratio: ratio, resolution: imgResolution, n: 1, image_list: refs.length ? refs.slice(0, 6).map(url => ({ image: imageData(url).bytesBase64Encoded })) : undefined });
    case "openai/gpt-image-2":
      return compact({ prompt: params.prompt, size: ratio === "3:2" ? "1536x1024" : ratio === "2:3" ? "1024x1536" : "1024x1024", quality: imgResolution, n: 1, image: refs.length ? refs : undefined });
    case "xai/grok-imagine-image-2.0":
      return { prompt: params.prompt, aspect_ratio: ratio, resolution, n: 1 };
    case "byteplus/dreamina-seedance-2-5-260628": {
      const content: Json[] = [{ type: "text", text: params.prompt }];
      if (start) content.push({ type: "image_url", image_url: { url: start }, role: "first_frame" });
      if (end) content.push({ type: "image_url", image_url: { url: end }, role: "last_frame" });
      if (!start && !end) for (const url of (params.references ?? []).slice(0, 4)) content.push({ type: "image_url", image_url: { url }, role: "reference_image" });
      return compact({ content, duration, resolution: vidResolution, ratio: start ? "adaptive" : ratio, generate_audio: audio, seed, watermark: false });
    }
    case "kling/kling-v3-omni": {
      const image_list: Json[] = [];
      if (start) image_list.push({ image_url: imageData(start).bytesBase64Encoded, type: "first_frame" });
      if (end && start) image_list.push({ image_url: imageData(end).bytesBase64Encoded, type: "end_frame" });
      if (!start && !end) for (const url of (params.references ?? []).slice(0, 4)) image_list.push({ image_url: imageData(url).bytesBase64Encoded });
      return compact({ prompt: !start && params.references?.length ? withKlingRefs(params.prompt, params.references.length) : params.prompt, duration: String(duration), mode: vidResolution === "720p" ? "std" : "pro", aspect_ratio: start ? undefined : ratio, sound: audio ? "on" : "off", image_list: image_list.length ? image_list : undefined });
    }
    case "veo/veo-3.1-generate-001":
    case "veo/veo-3.1-fast-generate-001": {
      const img = (url: string) => imageData(url);
      const instance = compact({ prompt: params.prompt, image: start ? img(start) : undefined, lastFrame: start && end ? img(end) : undefined, referenceImages: !start && params.references?.length ? params.references.slice(0, 3).map(url => ({ image: img(url), referenceType: "asset" })) : undefined });
      return { instances: [instance], parameters: compact({ aspectRatio: ratio, durationSeconds: duration, generateAudio: audio, resolution: vidResolution, sampleCount: 1, seed, negativePrompt: params.negativePrompt, personGeneration: "allow_adult" }) };
    }
    case "wan/wan3.0-video": {
      const media: Json[] = [];
      if (start) media.push({ type: "first_frame", url: start });
      if (end) media.push({ type: "last_frame", url: end });
      for (const url of (params.references ?? []).slice(0, 4)) media.push({ type: "reference_image", url });
      return { input: compact({ prompt: params.prompt, negative_prompt: params.negativePrompt, media: media.length ? media : undefined }), parameters: compact({ resolution: vidResolution, ratio: start || end ? "adaptive" : ratio, duration, audio, seed, prompt_extend: true, watermark: false }) };
    }
    case "ltx/ltx-2-5-pro":
    case "ltx/ltx-2-5-fast": {
      const sizes: Record<string, [number, number]> = { "720p": [1280, 720], "1080p": [1920, 1080], "1440p": [2560, 1440], "4k": [3840, 2160] };
      const [width, height] = sizes[resolution.toLowerCase()] ?? sizes["1080p"];
      const portrait = ratio === "9:16";
      return compact({ prompt: params.prompt, duration, fps: 25, generate_audio: audio, resolution: `${portrait ? height : width}x${portrait ? width : height}` });
    }
    case "bfl/flux-3-video": {
      const keyframes = start ? (end ? [imageData(start).bytesBase64Encoded, imageData(end).bytesBase64Encoded] : imageData(start).bytesBase64Encoded) : undefined;
      return compact({ mode: start ? "i2v" : "t2v", prompt: params.prompt, aspect_ratio: start ? "auto" : ratio, duration, resolution: vidResolution, generate_audio: audio, keyframes });
    }
    case "xai/grok-imagine-video-1.5":
      return compact({ prompt: params.prompt, duration, aspect_ratio: ratio, image: start ? { type: "image_url", url: start } : undefined, reference_images: !start && params.references?.length ? params.references.map(url => ({ url })) : undefined });
    case "minimax/minimax-h3": {
      const content: Json[] = [{ type: "text", text: params.prompt }];
      if (start) content.push({ type: "image_url", image_url: { url: start }, role: "first_frame" });
      if (end) content.push({ type: "image_url", image_url: { url: end }, role: "last_frame" });
      if (!start && !end) for (const url of (params.references ?? []).slice(0, 4)) content.push({ type: "image_url", image_url: { url }, role: "reference_image" });
      return compact({ content, duration, resolution: vidResolution, ratio: start || end ? undefined : ratio, seed });
    }
    default: throw new Error(`Unsupported Comfy Router model schema: ${params.providerModel}`);
  }
}
function collectUrls(value: unknown, urls: string[] = [], seen = new Set<object>()): string[] {
  if (typeof value === "string") {
    if (/^https?:\/\//i.test(value) || value.startsWith("data:image/") || value.startsWith("data:video/")) urls.push(value);
    return urls;
  }
  if (!value || typeof value !== "object" || seen.has(value as object)) return urls;
  seen.add(value as object);
  if (Array.isArray(value)) { for (const item of value) collectUrls(item, urls, seen); return urls; }
  const obj = value as Json;
  const mime = obj.mimeType ?? obj.mime_type ?? obj.contentType ?? obj.content_type;
  for (const key of ["url", "video_url", "image_url", "output_url", "sample", "download_url", "uri"]) {
    const candidate = obj[key];
    if (typeof candidate === "string" && (/^https?:\/\//i.test(candidate) || candidate.startsWith("data:"))) urls.push(candidate);
  }
  for (const key of ["b64_json", "bytesBase64Encoded", "base64", "b64"]) {
    const encoded = obj[key];
    if (typeof encoded === "string" && encoded.length > 100 && typeof mime === "string" && /^(image|video)\//.test(mime)) urls.push("data:" + mime + ";base64," + encoded);
  }
  if (typeof obj.data === "string" && obj.data.length > 100 && typeof mime === "string" && /^(image|video)\//.test(mime)) urls.push("data:" + mime + ";base64," + obj.data);
  for (const [key, child] of Object.entries(obj)) if (!["input", "prompt", "negative_prompt", "thought"].includes(key)) collectUrls(child, urls, seen);
  return [...new Set(urls)];
}
function modelKind(providerModel: string): "image" | "video" {
  return /flux-3-image|gemini-nano-banana|gemini-3-pro-image|qwen-image|seedream-5|kling-image-o1|gpt-image|grok-imagine-image/.test(providerModel) ? "image" : "video";
}
function configure(): void {
  const key = process.env.COMFY_API_KEY?.trim();
  if (!key) throw new Error("Comfy Router: missing COMFY_API_KEY.");
  comfy.config({ credentials: key });
}
function statusOf(status: string): JobStatus {
  if (status === "COMPLETED" || status === "succeeded") return "succeeded";
  if (status === "IN_PROGRESS" || status === "running") return "running";
  if (status === "FAILED" || status === "CANCELLED" || status === "failed" || status === "canceled") return "failed";
  return "queued";
}
function dataUrl(bytes: Uint8Array, mime: string): string {
  return `data:${mime || "application/octet-stream"};base64,${Buffer.from(bytes).toString("base64")}`;
}
async function monitor(id: string, model: string, handle: RequestHandle, kind: "image" | "video"): Promise<void> {
  try {
    for await (const update of handle.events({ timeoutMs: null })) {
      const current = active.get(id);
      if (!current || current.status === "failed" || current.status === "succeeded") return;
      active.set(id, { ...current, status: statusOf(update.status), raw: update });
      if (update.completed) break;
      if (statusOf(update.status) === "failed") throw new Error("Comfy Router generation failed.");
    }
    const result: RunResult = await handle.get({ timeoutMs: null });
    let output: string[] = [];
    if (result.kind === "binary") output = [dataUrl(result.data, result.contentType)];
    else output = collectUrls(result.data);
    if (!output.length) throw new Error("Comfy Router completed but returned no downloadable media.");
    active.set(id, { id, status: "succeeded", output, raw: result.kind === "json" ? result.data : undefined });
  } catch (error) {
    active.set(id, { id, status: "failed", error: error instanceof Error ? error.message : String(error), raw: error });
  } finally {
    monitors.delete(id);
    handles.delete(id);
  }
}
function attach(id: string, model: string, requestId: string, kind: "image" | "video"): void {
  if (monitors.has(id)) return;
  configure();
  const handle = comfy.models.handle(model, requestId);
  handles.set(id, handle);
  const task = monitor(id, model, handle, kind);
  monitors.set(id, task);
}
export const comfyRouter: Provider = {
  id: "comfy", keyEnv: "COMFY_API_KEY", configured: () => Boolean(process.env.COMFY_API_KEY?.trim()),
  async create(params: GenerateParams): Promise<Job> {
    try {
      configure();
      const normalized = await normalizeImages(params);
      const body = buildComfyInput(normalized);
      let handle: RequestHandle;
      try {
        handle = await comfy.models.submit(params.providerModel, body);
      } catch (error) {
        if (!(error instanceof routerErrors.NotEnabled)) throw error;
        const result = await comfy.models.run(params.providerModel, body, { maxBytes: 512 * 1024 * 1024 });
        const output = result.kind === "binary" ? [dataUrl(result.data, result.contentType)] : collectUrls(result.data);
        if (!output.length) throw new Error("Comfy Router returned no downloadable media.");
        const id = `sync::${Date.now()}::${Math.random().toString(36).slice(2)}`;
        const completed: Job = { id, status: "succeeded", output, raw: result.kind === "json" ? result.data : undefined };
        active.set(id, completed);
        return completed;
      }
      const id = `${params.providerModel}::${handle.requestId}`;
      handles.set(id, handle);
      const kind = modelKind(params.providerModel);
      const initial: Job = { id, status: "queued", raw: { requestId: handle.requestId, model: params.providerModel } };
      active.set(id, initial);
      const task = monitor(id, params.providerModel, handle, kind);
      monitors.set(id, task);
      return initial;
    } catch (error) {
      return { id: "", status: "failed", error: error instanceof Error ? error.message : String(error), raw: error };
    }
  },
  async get(id: string): Promise<Job> {
    const current = active.get(id);
    if (current) return current;
    const separator = id.lastIndexOf("::");
    if (separator <= 0) return { id, status: "failed", error: "Invalid Comfy Router job id." };
    const model = id.slice(0, separator);
    const requestId = id.slice(separator + 2);
    try {
      attach(id, model, requestId, modelKind(model));
      return { id, status: "queued", raw: { requestId, model, resumed: true } };
    } catch (error) {
      return { id, status: "failed", error: error instanceof Error ? error.message : String(error), raw: error };
    }
  },
};
