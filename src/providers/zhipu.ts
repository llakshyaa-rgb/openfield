// Zhipu BigModel's free CogVideoX-Flash video API.
// Async API: POST /videos/generations, then GET /async-result/:id.

import type { GenerateParams, Job, JobStatus, Provider } from "./types.js";

const BASE = "https://open.bigmodel.cn/api/paas/v4";

function statusOf(value: unknown): JobStatus {
  const s = String(value ?? "").toUpperCase();
  if (["SUCCESS", "SUCCEEDED", "COMPLETED", "COMPLETE"].includes(s)) return "succeeded";
  if (["FAIL", "FAILED", "ERROR", "CANCELLED"].includes(s)) return "failed";
  if (["PROCESSING", "RUNNING", "IN_PROGRESS"].includes(s)) return "running";
  return "queued";
}

async function responseJson(response: Response): Promise<any> {
  const body = await response.text();
  try { return body ? JSON.parse(body) : {}; }
  catch { return { message: body || response.statusText }; }
}

function errorText(data: any): string {
  return data?.error?.message ?? data?.message ?? data?.msg ?? data?.error ?? JSON.stringify(data);
}

export const zhipu: Provider = {
  id: "zhipu",
  keyEnv: "ZHIPU_API_KEY",
  configured: () => Boolean(process.env.ZHIPU_API_KEY?.trim()),

  async create(params: GenerateParams): Promise<Job> {
    const key = process.env.ZHIPU_API_KEY?.trim();
    if (!key) throw new Error("Zhipu BigModel: missing ZHIPU_API_KEY.");
    const ratio = params.aspectRatio ?? "16:9";
    const size = ratio === "9:16" ? "720x1280" : ratio === "1:1" ? "1024x1024" : "1280x720";
    const body: Record<string, unknown> = {
      model: "cogvideox-flash",
      prompt: params.prompt.trim().slice(0, 512),
      size,
      fps: 30,
      duration: (params.durationSec ?? 5) >= 8 ? 10 : 5,
      quality: "speed",
    };
    if (params.image) body.image_url = params.image;

    const response = await fetch(`${BASE}/videos/generations`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    });
    const data = await responseJson(response);
    if (!response.ok) return { id: "", status: "failed", error: errorText(data), raw: data };
    const id = String(data.id ?? data.task_id ?? "");
    if (!id) return { id: "", status: "failed", error: "Zhipu returned no task id.", raw: data };
    return { id, status: statusOf(data.task_status ?? data.status ?? "PROCESSING"), raw: data };
  },

  async get(jobId: string): Promise<Job> {
    const key = process.env.ZHIPU_API_KEY?.trim();
    if (!key) throw new Error("Zhipu BigModel: missing ZHIPU_API_KEY.");
    const response = await fetch(`${BASE}/async-result/${encodeURIComponent(jobId)}`, {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(30_000),
    });
    const data = await responseJson(response);
    if (!response.ok) return { id: jobId, status: "failed", error: errorText(data), raw: data };
    const status = statusOf(data.task_status ?? data.status);
    const url = data.video_result?.[0]?.url ?? data.video_url ?? data.url;
    return {
      id: jobId,
      status: status === "succeeded" && !url ? "running" : status,
      output: typeof url === "string" && url ? [url] : undefined,
      error: data.error?.message ?? data.message,
      raw: data,
    };
  },
};
