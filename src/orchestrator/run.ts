// Execute a storyboard: generate every shot through the router, poll to done,
// collect the output urls. Optional best-effort stitch if ffmpeg is present.

import { generate, waitFor } from "../router.js";
import type { Storyboard } from "./plan.js";
import { reviewShot, reviewStoryboard, type ShotQualityResult } from "../director/production.js";

export interface ShotResult {
  index: number;
  subject: string;
  presets: string[];
  status: "queued" | "succeeded" | "failed";
  quality?: ShotQualityResult;
  output?: string[];
  error?: string;
}

export interface RunResult {
  title: string;
  model: string;
  provider?: string;
  shots: ShotResult[];
  sequenceQuality: ReturnType<typeof reviewStoryboard>;
}

export async function runStoryboard(
  sb: Storyboard,
  opts: { character?: string; wait?: boolean; onProgress?: (msg: string) => void } = {},
): Promise<RunResult> {
  const log = opts.onProgress ?? (() => {});
  const shots: ShotResult[] = [];
  const sequenceQuality = reviewStoryboard(sb.shots.map((shot) => ({ subject: shot.subject, presets: shot.presets, cinema: shot.cinema, durationSec: shot.durationSec, continuity: shot.continuity, transition: shot.cinema?.transition })));
  log(`sequence quality ${sequenceQuality.score}/100${sequenceQuality.issues.length ? ": " + sequenceQuality.issues.join(" ") : ""}`);
  let provider: string | undefined;

  for (let i = 0; i < sb.shots.length; i++) {
    const s = sb.shots[i];
    log(`shot ${i + 1}/${sb.shots.length}: ${s.subject}`);
    const quality = reviewShot({ subject: s.subject, presets: s.presets, cinema: s.cinema, durationSec: s.durationSec, continuity: s.continuity, transition: s.cinema?.transition });
    if (!quality.passed) log(`  preflight ${quality.score}/100: ${quality.issues.join(" ")}`);
    try {
      const { job, provider: prov } = await generate({
        subject: [s.subject, s.continuity ? "Continuity locks: " + s.continuity : "", s.audioNotes ? "Sound direction: " + s.audioNotes : "", s.narration ? "Narration: " + s.narration : ""].filter(Boolean).join("\n"),
        presets: s.presets,
        cinema: s.cinema,
        model: sb.model,
        character: opts.character,
        durationSec: s.durationSec,
        negativePrompt: s.negativePrompt,
        withAudio: Boolean(s.audioNotes && /generate|native|synchronized|sync audio/i.test(s.audioNotes)),
      });
      provider = prov;
      if (job.status === "failed") {
        shots.push({ index: i, subject: s.subject, presets: s.presets, status: "failed", error: job.error, quality });
        continue;
      }
      if (job.status === "succeeded") {
        shots.push({ index: i, subject: s.subject, presets: s.presets, status: "succeeded", output: job.output, quality });
        log(`  succeeded${job.output?.[0] ? " " + job.output[0] : ""}`);
      } else if (opts.wait !== false) {
        const done = await waitFor(prov, job.id);
        shots.push({
          index: i,
          subject: s.subject,
          presets: s.presets,
          status: done.status === "succeeded" ? "succeeded" : "failed",
          output: done.output,
          error: done.error,
          quality,
        });
        log(`  ${done.status}${done.output?.[0] ? " " + done.output[0] : ""}`);
      } else {
        shots.push({ index: i, subject: s.subject, presets: s.presets, status: "queued", output: [job.id], quality });
        log(`  queued job ${job.id}`);
      }
    } catch (e: any) {
      shots.push({ index: i, subject: s.subject, presets: s.presets, status: "failed", error: e.message, quality });
      log(`  failed: ${e.message}`);
    }
  }

  return { title: sb.title, model: sb.model, provider, shots, sequenceQuality };
}
