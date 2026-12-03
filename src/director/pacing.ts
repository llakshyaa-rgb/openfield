export type PacingId = "fast" | "standard" | "slow" | "suspense" | "comedy" | "epic";

export interface PacingProfile {
  id: PacingId;
  label: string;
  shotCount: Record<10 | 15 | 30 | 60, number>;
  climaxPosition: number;
  phases: string[];
  cameraLanguage: string[];
  cutRhythm: string;
}

const PROFILES: Record<PacingId, PacingProfile> = {
  fast: { id: "fast", label: "Fast-cut action", shotCount: { 10: 7, 15: 9, 30: 15, 60: 25 }, climaxPosition: 0.64, phases: ["establish", "threat", "escalation", "impact", "aftermath"], cameraLanguage: ["wide geography", "forward tracking", "fast lateral move", "controlled crash push", "still aftermath"], cutRhythm: "shortening cuts toward the climax, then a deliberate release" },
  standard: { id: "standard", label: "Standard dramatic arc", shotCount: { 10: 5, 15: 7, 30: 10, 60: 15 }, climaxPosition: 0.62, phases: ["calm", "tension", "confrontation", "release", "resonance"], cameraLanguage: ["wide establishing", "measured push-in", "over-shoulder coverage", "decisive close-up", "slow pull-back"], cutRhythm: "balanced cuts with a clear build and a held final beat" },
  slow: { id: "slow", label: "Slow emotional", shotCount: { 10: 3, 15: 5, 30: 7, 60: 10 }, climaxPosition: 0.58, phases: ["arrival", "observation", "intimacy", "choice", "lingering"], cameraLanguage: ["locked wide", "slow observational pan", "gentle push-in", "still close-up", "long pull-out"], cutRhythm: "long takes, restrained movement and breathing room" },
  suspense: { id: "suspense", label: "Suspense escalation", shotCount: { 10: 5, 15: 7, 30: 10, 60: 13 }, climaxPosition: 0.68, phases: ["normality", "unease", "approach", "reveal", "reversal"], cameraLanguage: ["static wide", "slow creep", "rack focus", "tight pressure frame", "revealing pull-back"], cutRhythm: "progressively tighter coverage with a controlled reveal" },
  comedy: { id: "comedy", label: "Comedic timing", shotCount: { 10: 4, 15: 6, 30: 8, 60: 12 }, climaxPosition: 0.58, phases: ["routine", "surprise", "escalation", "payoff", "button"], cameraLanguage: ["neutral master", "reaction close-up", "quick pan", "held reaction", "clean final wide"], cutRhythm: "clear setup, precise reaction cuts and a held punchline" },
  epic: { id: "epic", label: "Epic scale", shotCount: { 10: 5, 15: 7, 30: 10, 60: 15 }, climaxPosition: 0.68, phases: ["world", "arrival", "rising scale", "spectacle", "aftermath"], cameraLanguage: ["extreme wide aerial", "low-angle reveal", "expanding orbit", "large-scale crane", "quiet distant tableau"], cutRhythm: "broad establishing holds, accelerating into the spectacle" },
};

export function inferPacing(text: string): PacingProfile {
  const value = text.toLowerCase();
  if (/comedy|comic|funny|humou?r|prank|satire|gag/.test(value)) return PROFILES.comedy;
  if (/horror|thriller|mystery|detective|crime|suspense|heist|investigat/.test(value)) return PROFILES.suspense;
  if (/romance|romantic|love|heartbreak|intimate|melanchol|poetic|slice.of.life|drama/.test(value)) return PROFILES.slow;
  if (/war|battle|epic|fantasy|myth|saga|kingdom|giant|massive/.test(value)) return PROFILES.epic;
  if (/action|fight|chase|martial|revenge|explosion|combat|race/.test(value)) return PROFILES.fast;
  return PROFILES.standard;
}

export function shotBudget(profile: PacingProfile, runtimeSeconds: number): { shots: number; segments: number; segmentSeconds: number } {
  const runtime = Math.max(1, runtimeSeconds);
  const tiers = [10, 15, 30, 60] as const;
  const tier = tiers.find((value) => runtime <= value) ?? 60;
  const maxSegment = tier;
  const segments = Math.max(1, Math.ceil(runtime / maxSegment));
  const shots = Math.max(1, Math.round(profile.shotCount[tier] * (runtime / tier)));
  return { shots, segments, segmentSeconds: Math.min(runtime, maxSegment) };
}

export function climaxShotIndex(profile: PacingProfile, shotCount: number): number {
  if (shotCount <= 1) return 0;
  return Math.min(shotCount - 1, Math.max(1, Math.round((shotCount - 1) * profile.climaxPosition)));
}
