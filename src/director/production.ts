/** Provider-agnostic production direction and advisory shot preflight. */
export const DIRECTOR_ENHANCEMENTS = [
  "PRODUCTION DIRECTION: choose framing, angle, focal length, camera height, depth of field and one motivated camera movement for every shot.",
  "CAMERA: use one primary move per shot (dolly, truck, pan, tilt, crane, pedestal, orbit/arc, tracking, handheld, FPV, whip-pan or locked-off). Never combine physically incompatible translations.",
  "COMPOSITION: use thirds, symmetry, leading lines, frame-within-frame, foreground depth, diagonals or negative space. State subject placement and preserve eyeline and screen direction across cuts.",
  "LIGHTING: name the motivated key source and direction; specify fill or rim only when useful. Keep key direction, color temperature and exposure coherent across adjacent shots.",
  "COLOR: define a restrained dominant / secondary / accent palette. Change it only when motivated by the story.",
  "PERFORMANCE AND PHYSICS: describe visible behavior, not abstract emotion. Respect weight, inertia, contact, foot placement, object continuity and action direction. Break complex actions into readable beats.",
  "CONTINUITY LEDGER: carry character identity, face, hair, wardrobe, props, injuries or wetness, location geometry, weather, time of day, light direction, screen direction and last action state into the next shot. Use locked references when available; never invent handles.",
  "STORY RHYTHM: establish geography before rapid coverage; reserve the strongest framing or move for the dramatic peak; use visual or action matches to bridge scenes.",
  "AUDIO: specify dialogue, ambience, foley and music separately. Do not imply synchronized generated audio unless the selected model supports it.",
  "PLATFORM DISCIPLINE: keep prompts model-agnostic unless a provider requires specific syntax. Never claim every model supports every control.",
  "PRE-GENERATION QUALITY GATE: check clear subject/action, readable framing, one coherent camera move, motivated lighting, intentional composition, physical plausibility, reference availability, continuity and useful transitions. Repair contradictions before returning.",
  "POST-GENERATION REVIEW: inspect identity/wardrobe drift, scene geometry, lighting/color jumps, prop changes, broken motion/physics, framing drift, flicker/warping, transitions, dialogue/audio mismatch and unwanted text/logos. Keep takes separate; regenerate failed shots while preserving approved shots and references."
].join("\n");

export interface ShotQualityInput {
  subject?: string;
  presets?: string[];
  cinema?: Record<string, string>;
  durationSec?: number;
  continuity?: string;
  transition?: string;
}
export interface ShotQualityResult { score: number; passed: boolean; issues: string[]; }

/** Advisory preflight. It deliberately never blocks the existing generation path. */
export function reviewShot(input: ShotQualityInput): ShotQualityResult {
  const issues: string[] = [];
  if ((input.subject?.trim().length ?? 0) < 12) issues.push("Describe a specific visible subject and action.");
  const cinema = input.cinema ?? {};
  const hasCameraPreset = (input.presets ?? []).some((id) => /dolly|zoom|orbit|tracking|pan|tilt|crane|handheld|fpv|arc|truck|pedestal|snorricam|whip|static|top-down|dutch|through-object|rack-focus|barrel-roll/.test(id));
  if (!cinema.movement && !hasCameraPreset) issues.push("Choose a camera movement or explicitly specify a locked-off camera.");
  if (!cinema.shotSize) issues.push("Specify a shot size to make framing predictable.");
  if (!cinema.lighting) issues.push("Specify a motivated lighting setup.");
  if (!cinema.composition) issues.push("Specify a composition strategy.");
  if (input.durationSec !== undefined && (input.durationSec <= 0 || input.durationSec > 30)) issues.push("Check shot duration against the selected model's supported range.");
  return { score: Math.max(0, 100 - issues.length * 15), passed: issues.length === 0, issues };
}

export interface StoryboardQualityInput extends ShotQualityInput {
  continuity?: string;
  transition?: string;
}

export interface StoryboardQualityResult {
  score: number;
  passed: boolean;
  shotResults: ShotQualityResult[];
  issues: string[];
}

/** Cross-shot review for continuity and sequence-level direction. Advisory only. */
export function reviewStoryboard(shots: StoryboardQualityInput[]): StoryboardQualityResult {
  const shotResults = shots.map((shot) => reviewShot(shot));
  const issues: string[] = [];
  if (shots.length > 1) {
    shots.forEach((shot, index) => {
      if (!shot.continuity?.trim()) issues.push(`Shot ${index + 1}: continuity state is not explicitly carried forward.`);
      if (index < shots.length - 1 && !shot.transition?.trim()) {
        issues.push(`Shot ${index + 1}: transition into the next shot is not described.`);
      }
    });
  }
  const weakShots = shotResults.filter((result) => !result.passed).length;
  const score = Math.max(0, Math.round(100 - weakShots * 8 - issues.length * 4));
  return { score, passed: score >= 75 && weakShots === 0 && issues.length === 0, shotResults, issues };
}
