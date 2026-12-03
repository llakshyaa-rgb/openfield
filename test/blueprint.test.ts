import { describe, expect, it } from "vitest";
import { applyProductionBlueprint } from "../src/director/blueprint.js";
import { PRESETS } from "../src/presets/index.js";

describe("production blueprint", () => {
  it("fills missing shot direction, continuity, transitions and negative prompts", () => {
    const result = applyProductionBlueprint({
      title: "Test",
      model: "seedance-2.0",
      shots: [
        { subject: "A courier enters a rain-soaked station.", presets: [] },
        { subject: "The courier finds a sealed envelope.", presets: ["neo-noir"] },
      ],
    });
    expect(result.shots).toHaveLength(2);
    for (const shot of result.shots) {
      expect(shot.cinema?.shotSize).toBeTruthy();
      expect(shot.cinema?.angle).toBeTruthy();
      expect(shot.cinema?.lens).toBeTruthy();
      expect(shot.cinema?.lighting).toBeTruthy();
      expect(shot.cinema?.composition).toBeTruthy();
      expect(shot.cinema?.movement).toBeTruthy();
      expect(shot.continuity).toBeTruthy();
      expect(shot.negativePrompt).toContain("flicker");
      expect(shot.presets.some((id) => PRESETS.some((preset) => preset.id === id && preset.category === "camera"))).toBe(true);
    }
    expect(result.shots[0].cinema?.transition).toBeTruthy();
    expect(result.shots[1].cinema?.transition).toContain("final frame");
  });

  it("preserves deliberate shot choices and preset selections", () => {
    const result = applyProductionBlueprint({
      title: "Test",
      model: "seedance-2.0",
      shots: [{
        subject: "A pilot closes the cockpit canopy.",
        presets: ["handheld"],
        cinema: { shotSize: "tight close-up", lighting: "blue instrument glow", movement: "locked-off" },
        continuity: "left hand on the latch",
        negativePrompt: "no text",
      }],
    });
    expect(result.shots[0].cinema?.shotSize).toBe("tight close-up");
    expect(result.shots[0].cinema?.lighting).toBe("blue instrument glow");
    expect(result.shots[0].cinema?.movement).toBe("locked-off");
    expect(result.shots[0].presets).toContain("handheld");
    expect(result.shots[0].continuity).toBe("left hand on the latch");
    expect(result.shots[0].negativePrompt).toBe("no text");
  });
});
