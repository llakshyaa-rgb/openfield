// NovAI's free CogVideoX-Flash endpoint. Generates one six-second clip per task.
import type { GenerateParams, Job, JobStatus, Provider } from "./types.js";

const BASE = "https://aiapi-pro.com/v1";
const MODEL = "cogvideox-flash";

function statusOf(value: unknown): JobStatus {
  const s = String(value ?? "").toLowerCase();
  if (["succeeded", "success", "completed", "complete"].includes(s)) return "succeeded";
  if (["failed", "error", "cancelled", "canceled"].includes(s)) return "failed";
  if (["running", "processing", "in_progress"].includes(s)) return "running";
  return "queued";
}

async function readJson(response: Response): Promise<any> {
  const raw = await response.text();
  try { return raw ? JSON.parse(raw) : {}; }
  catch { return { message: raw || response.statusText }; }
}

function messageOf(data: any): string {
  return data?.error?.message ?? data?.message ?? data?.msg ?? data?.error ?? JSON.stringify(data);
}

export const novai: Provider = {
  id: "novai",
  keyEnv: "NOVAI_API_KEY",
  configured: () => Boolean(process.env.NOVAI_API_KEY?.trim()),

  async create(params: GenerateParams): Promise<Job> {
    const key = process.env.NOVAI_API_KEY?.trim();
    if (!key) throw new Error("NovAI: missing NOVAI_API_KEY.");
    const response = await fetch(`${BASE}/video/generations`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        prompt: params.prompt.trim(),
        duration: 6,
        resolution: params.resolution === "480p" ? "480p" : "720p",
        ...(params.image ? { image: params.image } : {}),
      }),
      signal: AbortSignal.timeout(120_000),
    });
    const data = await readJson(response);
    if (!response.ok) return { id: "", status: "failed", error: messageOf(data), raw: data };
    const id = String(data.id ?? data.task_id ?? "");
    if (!id) return { id: "", status: "failed", error: "NovAI returned no task id.", raw: data };
    return { id, status: statusOf(data.status ?? "queued"), raw: data };
  },

  async get(jobId: string): Promise<Job> {
    const key = process.env.NOVAI_API_KEY?.trim();
    if (!key) throw new Error("NovAI: missing NOVAI_API_KEY.");
    const url = new URL(`${BASE}/video/generations/${encodeURIComponent(jobId)}`);
    url.searchParams.set("model", MODEL);
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(45_000),
    });
    const data = await readJson(response);
    if (!response.ok) return { id: jobId, status: "failed", error: messageOf(data), raw: data };
    const status = statusOf(data.status ?? data.task_status);
    const outputUrl = data.video_url ?? data.video_result?.[0]?.url ?? data.videos?.[0]?.url ?? data.output?.video_url ?? data.url;
    return {
      id: jobId,
      status: status === "succeeded" && !outputUrl ? "running" : status,
      output: typeof outputUrl === "string" && outputUrl ? [outputUrl] : undefined,
      error: data.error?.message ?? data.message,
      raw: data,
    };
  },
};
