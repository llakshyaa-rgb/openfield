import { describe, expect, it } from "vitest";
import { DIRECTOR_ENHANCEMENTS, reviewShot, reviewStoryboard } from "../src/director/production.js";

describe("production direction", () => {
  it("provides continuity and quality-control guidance", () => {
    expect(DIRECTOR_ENHANCEMENTS).toContain("CONTINUITY LEDGER");
    expect(DIRECTOR_ENHANCEMENTS).toContain("POST-GENERATION REVIEW");
  });

  it("flags incomplete shots without blocking generation", () => {
    const result = reviewShot({ subject: "A person", presets: [] });
    expect(result.passed).toBe(false);
    expect(result.issues.length).toBeGreaterThan(0);
    expect(result.score).toBeGreaterThanOrEqual(0);
  });

  it("flags missing continuity and transitions in a sequence", () => {
    const result = reviewStoryboard([
      { subject: "A detective approaches the apartment door.", presets: ["dolly-in"], continuity: "same dark coat, key in right hand", transition: "cut on key entering lock" },
      { subject: "The detective opens the door and enters.", presets: ["tracking"], continuity: "same dark coat, key returned to pocket" },
    ]);
    expect(result.passed).toBe(false);
    expect(result.issues.some((issue) => issue.includes("transition"))).toBe(true);
  });

  it("does not mark a sequence passed while a QC issue remains", () => {
    const result = reviewStoryboard([
      { subject: "A detective enters the apartment.", presets: ["tracking"], continuity: "same coat" },
      { subject: "The detective looks across the dark room.", presets: ["dolly-in"], continuity: "same coat" },
    ]);
    expect(result.passed).toBe(false);
  });
  it("passes a fully directed shot", () => {
    const result = reviewShot({
      subject: "A detective opens the apartment door and scans the dark room.",
      presets: ["dolly-in"],
      cinema: {
        shotSize: "medium",
        lighting: "motivated hallway practical",
        composition: "frame within frame",
      },
      durationSec: 6,
    });
    expect(result.passed).toBe(true);
    expect(result.score).toBe(100);
  });
});
