// Comfy Router adapter, based on Comfield's MIT-licensed Comfy Router integration.
// BYOK: COMFY_API_KEY. The SDK owns queue polling, retries and result collection.

import { comfy } from "@comfyorg/sdk";
import type { GenerateParams, Job, JobStatus, Provider } from "./types.js";

type Json = Record<string, any>;

function statusOf(status: string): JobStatus {
  if (status === "COMPLETED") return "succeeded";
  if (status === "IN_PROGRESS") return "running";
  return "queued";
}


async function normalizeImage(value: string): Promise<string> {
  if (value.startsWith("data:image/")) return value;
  if (!/^https?:\/\//i.test(value)) throw new Error("Comfy Router image inputs must be image data URLs or public HTTP(S) URLs.");
  const response = await fetch(value, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error("Could not download a reference image for Comfy Router (" + response.status + ").");
  const mime = response.headers.get("content-type")?.split(";")[0] ?? "application/octet-stream";
  if (!mime.startsWith("image/")) throw new Error("Comfy Router reference URL did not return an image.");
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength > 12 * 1024 * 1024) throw new Error("Comfy Router reference images must be no larger than 12 MB.");
  return "data:" + mime + ";base64," + Buffer.from(bytes).toString("base64");
}

async function normalizeImages(params: GenerateParams): Promise<GenerateParams> {
  const [image, endImage, ...references] = await Promise.all([
    params.image ? normalizeImage(params.image) : Promise.resolve(undefined),
    params.endImage ? normalizeImage(params.endImage) : Promise.resolve(undefined),
    ...(params.references ?? []).map(normalizeImage),
  ]);
  return { ...params, image, endImage, references };
}

function imageData(value: string): { bytesBase64Encoded: string; mimeType: string } {
  const match = /^data:(image\/[\w.+-]+);base64,(.+)$/s.exec(value);
  if (!match) throw new Error("Comfy Router frame inputs must be image data URLs or public image URLs.");
  return { bytesBase64Encoded: match[2], mimeType: match[1] };
}

function compact(value: Json): Json {
  for (const key of Object.keys(value)) if (value[key] === undefined) delete value[key];
  return value;
}

/** Native Comfy Router request schemas, kept model-specific as Router forwards them unchanged. */
export function buildComfyInput(params: GenerateParams): Json {
  const refs = params.references ?? [];
  const start = params.image;
  const end = params.endImage;
  const seed = typeof params.extra?.seed === "number" ? params.extra.seed : undefined;
  const duration = params.durationSec ?? 5;
  const ratio = params.aspectRatio ?? "16:9";
  const resolution = params.resolution ?? "720p";
  const audio = Boolean(params.withAudio);

  switch (params.providerModel) {
    case "bfl/flux-3-image":
      return compact({ prompt: params.prompt, aspect_ratio: ratio, resolution, images: refs.length ? refs.map((url) => imageData(url).bytesBase64Encoded) : undefined });
    case "vertexai/gemini-nano-banana-2.1":
    case "vertexai/gemini-3-pro-image": {
      const parts: Json[] = refs.slice(0, 8).map((url) => { const img = imageData(url); return { inlineData: { mimeType: img.mimeType, data: img.bytesBase64Encoded } }; });
      parts.push({ text: params.prompt });
      return { contents: [{ role: "user", parts }], generationConfig: { responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio: ratio, imageSize: resolution }, seed }, uploadImagesToStorage: true };
    }
    case "qwen/qwen-image-3.0": {
      const parts: Json[] = refs.slice(0, 3).map((url) => ({ image: url }));
      parts.push({ text: params.prompt });
      return { input: { messages: [{ role: "user", content: parts }] }, parameters: compact({ n: 1, size: ratio, seed, negative_prompt: params.negativePrompt, prompt_extend: true, watermark: false }) };
    }
    case "byteplus/seedream-5-0-flash-260915":
    case "byteplus/seedream-5-0-pro-260628":
      return compact({ prompt: params.prompt, size: resolution, image: refs.length ? refs.map((url) => imageData(url).bytesBase64Encoded) : undefined, seed, watermark: false, response_format: "url" });
    case "kling/kling-image-o1":
      return compact({ prompt: params.prompt, aspect_ratio: ratio, resolution, n: 1, image_list: refs.length ? refs.slice(0, 6).map((url) => ({ image: imageData(url).bytesBase64Encoded })) : undefined });
    case "openai/gpt-image-2":
      return compact({ prompt: params.prompt, size: ratio === "3:2" ? "1536x1024" : ratio === "2:3" ? "1024x1536" : "1024x1024", quality: resolution, n: 1, image: refs.length ? refs : undefined });
    case "xai/grok-imagine-image-2.0":
      return compact({ prompt: params.prompt, aspect_ratio: ratio, resolution, n: 1 });
    case "byteplus/dreamina-seedance-2-5-260628": {
      const content: Json[] = [{ type: "text", text: params.prompt }];
      if (start) content.push({ type: "image_url", image_url: { url: start }, role: "first_frame" });
      if (end) content.push({ type: "image_url", image_url: { url: end }, role: "last_frame" });
      if (!start && !end) for (const url of refs.slice(0, 4)) content.push({ type: "image_url", image_url: { url }, role: "reference_image" });
      return compact({ content, duration, resolution, ratio: start ? "adaptive" : ratio, generate_audio: audio, seed, watermark: false });
    }
    case "kling/kling-v3-omni": {
      const image_list: Json[] = [];
      if (start) image_list.push({ image_url: imageData(start).bytesBase64Encoded, type: "first_frame" });
      if (end && start) image_list.push({ image_url: imageData(end).bytesBase64Encoded, type: "end_frame" });
      if (!start && refs.length) for (const url of refs.slice(0, 4)) image_list.push({ image_url: imageData(url).bytesBase64Encoded });
      return compact({ prompt: params.prompt, duration: String(duration), mode: resolution === "720p" ? "std" : "pro", aspect_ratio: start ? undefined : ratio, sound: audio ? "on" : "off", image_list: image_list.length ? image_list : undefined });
    }
    case "veo/veo-3.1-generate-001": {
      const instance = compact({
        prompt: params.prompt,
        image: start ? imageData(start) : undefined,
        lastFrame: start && end ? imageData(end) : undefined,
        referenceImages: !start && refs.length ? refs.slice(0, 3).map((url) => ({ image: imageData(url), referenceType: "asset" })) : undefined,
      });
      return { instances: [instance], parameters: compact({ aspectRatio: ratio, durationSeconds: duration, generateAudio: audio, resolution, sampleCount: 1, seed, negativePrompt: params.negativePrompt, personGeneration: "allow_adult" }) };
    }
    case "wan/wan3.0-video": {
      const media: Json[] = [];
      if (start) media.push({ type: "first_frame", url: start });
      if (end) media.push({ type: "last_frame", url: end });
      for (const url of refs.slice(0, 4)) media.push({ type: "reference_image", url });
      return {
        input: compact({ prompt: params.prompt, negative_prompt: params.negativePrompt, media: media.length ? media : undefined }),
        parameters: compact({ resolution: resolution.toUpperCase(), ratio: start || end ? "adaptive" : ratio, duration, audio, seed, prompt_extend: true, watermark: false }),
      };
    }
    case "ltx/ltx-2-5-pro": {
      const width = ratio === "9:16" ? 720 : 1280;
      const height = ratio === "9:16" ? 1280 : 720;
      return compact({ prompt: params.prompt, duration, fps: 25, generate_audio: audio, resolution: `${width}x${height}` });
    }
    case "minimax/minimax-h3": {
      const content: Json[] = [{ type: "text", text: params.prompt }];
      if (start) content.push({ type: "image_url", image_url: { url: start }, role: "first_frame" });
      if (end) content.push({ type: "image_url", image_url: { url: end }, role: "last_frame" });
      if (!start && !end) for (const url of refs.slice(0, 4)) content.push({ type: "image_url", image_url: { url }, role: "reference_image" });
      return compact({ content, duration, resolution: resolution.toUpperCase(), ratio: start || end ? undefined : ratio, seed });
    }
    default:
      throw new Error(`Unsupported Comfy Router model schema: ${params.providerModel}`);
  }
}

function collectUrls(value: unknown, urls: string[] = [], seen = new Set<object>()): string[] {
  if (!value || typeof value !== "object" || seen.has(value as object)) return urls;
  seen.add(value as object);
  if (Array.isArray(value)) {
    for (const item of value) collectUrls(item, urls, seen);
    return urls;
  }
  const obj = value as Json;
  for (const key of ["url", "video_url", "image_url", "output_url"]) {
    const candidate = obj[key];
    if (typeof candidate === "string" && /^https?:\/\//i.test(candidate)) urls.push(candidate);
  }
  for (const [key, child] of Object.entries(obj)) {
    if (["input", "prompt", "negative_prompt"].includes(key)) continue;
    collectUrls(child, urls, seen);
  }
  return [...new Set(urls)];
}

function configure(): void {
  const key = process.env.COMFY_API_KEY?.trim();
  if (!key) throw new Error("Comfy Router: missing COMFY_API_KEY.");
  comfy.config({ credentials: key });
}

type RouterHandle = ReturnType<typeof comfy.models.handle>;
const jobs = new Map<string, Job>();
const monitors = new Map<string, Promise<void>>();

async function monitor(jobId: string, handle: RouterHandle): Promise<void> {
  try {
    for await (const update of handle.events({ timeoutMs: null })) {
      const current = jobs.get(jobId);
      if (!current || current.status === "failed" || current.status === "succeeded") return;
      if (update.completed) {
        jobs.set(jobId, { ...current, status: "running", raw: update });
        break;
      }
      jobs.set(jobId, { ...current, status: statusOf(update.status), raw: update });
    }
    const result = await handle.get({ timeoutMs: null });
    if (result.kind !== "json") {
      jobs.set(jobId, { id: jobId, status: "failed", error: "Comfy Router returned binary output; this adapter currently supports URL-based media results only.", raw: result });
      return;
    }
    const output = collectUrls(result.data);
    if (!output.length) {
      jobs.set(jobId, { id: jobId, status: "failed", error: "Comfy Router completed but returned no downloadable media URL.", raw: result.data });
      return;
    }
    jobs.set(jobId, { id: jobId, status: "succeeded", output, raw: result.data });
  } catch (error) {
    jobs.set(jobId, { id: jobId, status: "failed", error: error instanceof Error ? error.message : String(error), raw: error });
  } finally {
    monitors.delete(jobId);
  }
}

function attach(jobId: string, model: string, requestId: string): void {
  if (monitors.has(jobId)) return;
  configure();
  const handle = comfy.models.handle(model, requestId);
  const task = Promise.resolve().then(() => monitor(jobId, handle));
  monitors.set(jobId, task);
}

export const comfyRouter: Provider = {
  id: "comfy",
  keyEnv: "COMFY_API_KEY",
  configured: () => Boolean(process.env.COMFY_API_KEY?.trim()),

  async create(params: GenerateParams): Promise<Job> {
    try {
      configure();
      const normalized = await normalizeImages(params);
      const handle = await comfy.models.submit(params.providerModel, buildComfyInput(normalized));
      const id = params.providerModel + "::" + handle.requestId;
      const initial: Job = { id, status: "queued", raw: { requestId: handle.requestId, model: params.providerModel } };
      jobs.set(id, initial);
      const task = Promise.resolve().then(() => monitor(id, handle));
      monitors.set(id, task);
      return initial;
    } catch (error) {
      return { id: "", status: "failed", error: error instanceof Error ? error.message : String(error), raw: error };
    }
  },

  async get(jobId: string): Promise<Job> {
    const current = jobs.get(jobId);
    if (current) return current;
    const separator = jobId.lastIndexOf("::");
    if (separator <= 0) return { id: jobId, status: "failed", error: "Invalid Comfy Router job id." };
    const model = jobId.slice(0, separator);
    const requestId = jobId.slice(separator + 2);
    try {
      attach(jobId, model, requestId);
      return { id: jobId, status: "queued", raw: { requestId, model, resumed: true } };
    } catch (error) {
      return { id: jobId, status: "failed", error: error instanceof Error ? error.message : String(error), raw: error };
    }
  },
};
