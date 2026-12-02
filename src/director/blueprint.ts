import { PRESETS } from "../presets/index.js";
import { inferPacing, climaxShotIndex } from "./pacing.js";

type PlannedShot = {
  subject: string;
  presets: string[];
  cinema?: Record<string, string>;
  durationSec?: number;
  negativePrompt?: string;
  continuity?: string;
};


const SHOT_SIZES = ["wide establishing", "medium", "medium close-up", "close-up", "wide resolution"];
const ANGLES = ["eye-level", "three-quarter profile", "low angle", "over-shoulder", "eye-level"];
const LENSES = ["24mm wide", "35mm environmental", "50mm natural perspective", "85mm portrait", "35mm wide"];
const DEPTH = ["deep focus for geography", "moderate depth of field", "shallow depth of field on the subject", "shallow depth of field", "deep focus for the final composition"];
const COMPOSITIONS = ["establish screen direction with leading lines", "place the subject on the left third with look room", "use foreground depth and a clean silhouette", "isolate the emotional beat with negative space", "resolve on a balanced, readable composition"];
const MOVES = ["slow motivated dolly-in", "lateral tracking move", "controlled 90-degree orbit", "restrained crane rise", "locked-off resolving frame"];
const LIGHTING = [
  "establish a motivated key light and preserve its direction",
  "continue the established key direction with restrained fill",
  "maintain exposure and color temperature; add a subtle rim only if motivated",
  "preserve the same lighting world through the dramatic peak",
  "hold the established lighting continuity into the final image",
];
const TRANSITIONS = ["cut on movement", "match cut on screen direction", "cut on the subject's reaction", "visual match into the next beat"];

function chooseCameraPreset(index: number): string | undefined {
  const camera = PRESETS.filter((preset) => preset.category === "camera");
  const preferred = ["dolly-in", "tracking", "orbit", "crane-up", "locked-off"];
  const id = preferred[index % preferred.length];
  return camera.some((preset) => preset.id === id) ? id : camera[index % Math.max(1, camera.length)]?.id;
}

/**
 * Completes missing production fields without overwriting deliberate director choices.
 * This is a deterministic safety net after LLM planning, not a replacement for it.
 */
export function applyProductionBlueprint<T extends { shots: PlannedShot[] }>(storyboard: T): T {
  const total = storyboard.shots.length;
  const profile = inferPacing([String((storyboard as { title?: string }).title ?? ""), ...storyboard.shots.map((shot) => shot.subject)].join(" "));
  const climaxIndex = climaxShotIndex(profile, total);
  const shots = storyboard.shots.map((shot, index) => {
    const phase = total <= 1 ? 0 : index / (total - 1);
    const phaseIndex = Math.min(profile.phases.length - 1, Math.round(phase * (profile.phases.length - 1)));
    const cinema = { ...(shot.cinema ?? {}) };
    cinema.shotSize ||= SHOT_SIZES[Math.min(SHOT_SIZES.length - 1, Math.round(phase * (SHOT_SIZES.length - 1)))];
    cinema.angle ||= ANGLES[Math.min(ANGLES.length - 1, Math.round(phase * (ANGLES.length - 1)))];
    cinema.lens ||= LENSES[Math.min(LENSES.length - 1, Math.round(phase * (LENSES.length - 1)))];
    cinema.depthOfField ||= DEPTH[Math.min(DEPTH.length - 1, Math.round(phase * (DEPTH.length - 1)))];
    cinema.composition ||= COMPOSITIONS[Math.min(COMPOSITIONS.length - 1, Math.round(phase * (COMPOSITIONS.length - 1)))];
    cinema.lighting ||= LIGHTING[Math.min(LIGHTING.length - 1, Math.round(phase * (LIGHTING.length - 1)))];
    cinema.movement ||= profile.cameraLanguage[phaseIndex];
    cinema.pacingPhase ||= profile.phases[phaseIndex];
    if (index === climaxIndex) {
      cinema.shotSize ||= "dramatic close-up at the story climax";
      cinema.composition ||= "strong focal hierarchy, decisive silhouette and controlled negative space";
    }
    if (index < total - 1) cinema.transition ||= TRANSITIONS[index % TRANSITIONS.length];
    else cinema.transition ||= "end on a stable final frame";
    const presets = [...shot.presets];
    const cameraPreset = chooseCameraPreset(index);
    if (cameraPreset && !presets.some((id) => PRESETS.find((p) => p.id === id)?.category === "camera")) presets.push(cameraPreset);
    return {
      ...shot,
      presets,
      cinema,
      continuity: shot.continuity?.trim() || (index === 0
        ? "Establish and lock character identity, wardrobe, props, location geometry, weather, time of day, key-light direction and screen direction. Carry these exact states forward."
        : "Carry forward the exact established character identity, wardrobe, prop positions, location geometry, weather, time of day, lighting direction, screen direction and previous action state. Do not reset or redesign them."),
      negativePrompt: shot.negativePrompt?.trim() || "flicker, morphing, identity drift, wardrobe changes, duplicate limbs, broken anatomy, floating objects, inconsistent props, background shifting, exposure flicker, unwanted text, subtitles, logos, watermark",
    };
  });
  return { ...storyboard, shots } as T;
}
