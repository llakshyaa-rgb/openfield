// Agnes AI video provider. Flash access is currently advertised as a free promotion;
// it still requires an Agnes Platform account/API key and may have queue/rate limits.
// Keep the key server-side in AGNES_API_KEY.

import type { GenerateParams, Job, JobStatus, Provider } from "./types.js";

const BASE = (process.env.AGNES_BASE_URL ?? "https://apihub.agnes-ai.com").replace(/\/$/, "");
const MODEL = "agnes-video-2.5-flash";

function statusOf(value: unknown): JobStatus {
  const s = String(value ?? "").toLowerCase();
  if (["completed", "complete", "succeeded", "success"].includes(s)) return "succeeded";
  if (["failed", "error", "cancelled", "canceled"].includes(s)) return "failed";
  if (["processing", "running", "in_progress"].includes(s)) return "running";
  return "queued";
}

async function responseJson(response: Response): Promise<any> {
  const body = await response.text();
  try { return body ? JSON.parse(body) : {}; }
  catch { return { message: body || response.statusText }; }
}

export const agnes: Provider = {
  id: "agnes",
  keyEnv: "AGNES_API_KEY",
  configured: () => Boolean(process.env.AGNES_API_KEY?.trim()),

  async create(params: GenerateParams): Promise<Job> {
    const key = process.env.AGNES_API_KEY?.trim();
    if (!key) throw new Error("Agnes AI: missing AGNES_API_KEY. Create an account and API key at https://platform.agnes-ai.com/.");

    const seconds = Math.min(12, Math.max(4, Math.round(params.durationSec ?? 8)));
    const ratio = params.aspectRatio ?? "16:9";
    const hasImage = Boolean(params.image || params.references?.length);
    const mode = params.image ? "keyframe" : hasImage ? "reference" : "text";
    const body: Record<string, unknown> = {
      model: MODEL,
      prompt: params.prompt,
      mode,
      size: "720P",
      seconds: String(seconds),
      n: 1,
      aspect_ratio: ratio,
    };
    if (params.image) body.first_frame = params.image;
    else if (params.references?.length) body.images = params.references.slice(0, 5);

    const response = await fetch(`${BASE}/v1/videos`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    });
    const data = await responseJson(response);
    if (!response.ok) {
      return { id: "", status: "failed", error: data.message ?? data.error ?? JSON.stringify(data), raw: data };
    }
    const id = String(data.video_id ?? data.task_id ?? data.id ?? "");
    if (!id) return { id: "", status: "failed", error: "Agnes AI returned no video_id or task_id.", raw: data };
    return { id, status: statusOf(data.status ?? "queued"), raw: data };
  },

  async get(jobId: string): Promise<Job> {
    const key = process.env.AGNES_API_KEY?.trim();
    if (!key) throw new Error("Agnes AI: missing AGNES_API_KEY.");
    const url = new URL(`${BASE}/agnesapi`);
    url.searchParams.set("video_id", jobId);
    url.searchParams.set("model_name", MODEL);
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(30_000),
    });
    const data = await responseJson(response);
    if (!response.ok) {
      return { id: jobId, status: "failed", error: data.message ?? data.error ?? JSON.stringify(data), raw: data };
    }
    const status = statusOf(data.status);
    const outputUrl = data.url ?? data.video_url ?? data.metadata?.url;
    const output = typeof outputUrl === "string" && outputUrl ? [outputUrl] : [];
    return {
      id: jobId,
      status: status === "succeeded" && !output.length ? "running" : status,
      output: output.length ? output : undefined,
      error: data.error ?? data.message ?? undefined,
      raw: data,
    };
  },
};
