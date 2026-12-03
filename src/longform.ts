// Long-form pipeline: five free six-second NovAI shots, then one JSON2Video render.
import { novai } from "./providers/novai.js";
import type { Job } from "./providers/types.js";

type LongformStatus = "queued" | "generating" | "assembling" | "succeeded" | "failed";
interface LongformJob {
  id: string;
  status: LongformStatus;
  prompt: string;
  completedClips: number;
  totalClips: 10;
  clipUrls: string[];
  outputUrl?: string;
  error?: string;
  createdAt: number;
}
const jobs = new Map<string, LongformJob>();

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
function id() { return `lf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`; }
async function json(response: Response): Promise<any> {
  const raw = await response.text();
  try { return raw ? JSON.parse(raw) : {}; }
  catch { return { message: raw || response.statusText }; }
}
function errorMessage(data: any) {
  return data?.error?.message ?? data?.message ?? data?.msg ?? data?.error ?? JSON.stringify(data);
}

async function waitForClip(task: Job): Promise<string> {
  if (!task.id) throw new Error(task.error || "NovAI did not return a task ID.");
  let current = task;
  const deadline = Date.now() + 8 * 60_000;
  while (Date.now() < deadline) {
    if (current.status === "failed") throw new Error(current.error || "NovAI clip generation failed.");
    if (current.status === "succeeded" && current.output?.[0]) return current.output[0];
    await wait(7_000);
    current = await novai.get(task.id);
  }
  throw new Error("Timed out waiting for a NovAI clip.");
}

async function assemble(urls: string[], aspect: string): Promise<string> {
  const key = process.env.JSON2VIDEO_API_KEY?.trim();
  if (!key) throw new Error("Missing JSON2VIDEO_API_KEY.");
  const resolution = aspect === "9:16" ? "full-hd-portrait" : "full-hd";
  const response = await fetch("https://api.json2video.com/v2/movies", {
    method: "POST",
    headers: { "x-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      resolution,
      scenes: urls.map((src, index) => ({
        comment: `OpenField shot ${index + 1}`,
        duration: 6,
        elements: [{ type: "video", src, duration: 6, resize: "cover", position: "center-center" }],
      })),
    }),
    signal: AbortSignal.timeout(60_000),
  });
  const data = await json(response);
  if (!response.ok) throw new Error(errorMessage(data));
  const project = String(data.project ?? data.id ?? "");
  if (!project) throw new Error("JSON2Video returned no render project ID.");
  const deadline = Date.now() + 10 * 60_000;
  while (Date.now() < deadline) {
    await wait(5_000);
    const poll = await fetch(`https://api.json2video.com/v2/movies?project=${encodeURIComponent(project)}`, {
      headers: { "x-api-key": key },
      signal: AbortSignal.timeout(30_000),
    });
    const result = await json(poll);
    if (!poll.ok) throw new Error(errorMessage(result));
    const movie = result.movie ?? result;
    if (movie.status === "error" || movie.status === "timeout") throw new Error(movie.message || "JSON2Video render failed.");
    if (movie.status === "done" && typeof movie.url === "string") return movie.url;
  }
  throw new Error("Timed out waiting for JSON2Video to finish rendering.");
}

async function run(job: LongformJob, aspect: string) {
  try {
    const shotPrompts = [
      "Opening wide establishing shot",
      "Slowly move closer to the main subject, medium shot",
      "Show the main action from a new camera angle",
      "A detailed close-up of the action and environment",
      "A smooth tracking shot that develops the action",
      "A wider environmental shot showing the surroundings",
      "A low-angle cinematic shot of the main subject",
      "A close detail shot that advances the same moment",
      "A moving perspective shot building toward the climax",
      "Closing cinematic shot that resolves the moment",
    ];
    job.status = "generating";
    for (let i = 0; i < shotPrompts.length; i++) {
      const task = await novai.create({
        prompt: `${job.prompt}. ${shotPrompts[i]}. Maintain the same subject, visual style, location, lighting and time of day as the other shots. Cinematic, coherent motion.`,
        model: "novai-cogvideox-flash",
        providerModel: "cogvideox-flash",
        durationSec: 6,
        aspectRatio: aspect,
        resolution: "720p",
      });
      const url = await waitForClip(task);
      job.clipUrls.push(url);
      job.completedClips = job.clipUrls.length;
    }
    job.status = "assembling";
    job.outputUrl = await assemble(job.clipUrls, aspect);
    job.status = "succeeded";
  } catch (error) {
    job.status = "failed";
    job.error = error instanceof Error ? error.message : String(error);
  }
}

export function startLongform(prompt: string, aspect = "16:9") {
  if (!process.env.NOVAI_API_KEY?.trim()) throw new Error("Configure NOVAI_API_KEY in Settings first.");
  if (!process.env.JSON2VIDEO_API_KEY?.trim()) throw new Error("Configure JSON2VIDEO_API_KEY in Settings first.");
  if (!prompt.trim()) throw new Error("Enter a prompt before building a long video.");
  const job: LongformJob = {
    id: id(), status: "queued", prompt: prompt.trim(), completedClips: 0,
    totalClips: 10, clipUrls: [], createdAt: Date.now(),
  };
  jobs.set(job.id, job);
  void run(job, aspect);
  return publicJob(job);
}

export function getLongform(jobId: string) {
  const job = jobs.get(jobId);
  return job ? publicJob(job) : null;
}

function publicJob(job: LongformJob) {
  return {
    id: job.id, status: job.status, completedClips: job.completedClips,
    totalClips: job.totalClips, outputUrl: job.outputUrl, error: job.error,
  };
}
