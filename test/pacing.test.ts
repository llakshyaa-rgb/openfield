import { describe, expect, it } from "vitest";
import { climaxShotIndex, inferPacing, shotBudget } from "../src/director/pacing.js";

describe("director pacing and shot budget", () => {
  it("selects genre-appropriate pacing profiles", () => {
    expect(inferPacing("A tense detective mystery").id).toBe("suspense");
    expect(inferPacing("A romantic reunion").id).toBe("slow");
    expect(inferPacing("A chaotic comedy prank").id).toBe("comedy");
    expect(inferPacing("An epic fantasy war").id).toBe("epic");
    expect(inferPacing("A martial arts revenge chase").id).toBe("fast");
  });

  it("budgets more shots for faster pacing", () => {
    const fast = shotBudget(inferPacing("high-speed action chase"), 15);
    const slow = shotBudget(inferPacing("quiet romantic drama"), 15);
    expect(fast.shots).toBeGreaterThan(slow.shots);
    expect(fast.segments).toBe(1);
  });

  it("splits runtimes beyond the 60-second planning window", () => {
    const budget = shotBudget(inferPacing("epic fantasy"), 120);
    expect(budget.segments).toBe(2);
    expect(budget.segmentSeconds).toBe(60);
  });

  it("places the climax in the middle-to-late sequence", () => {
    const profile = inferPacing("action battle");
    const index = climaxShotIndex(profile, 9);
    expect(index).toBeGreaterThanOrEqual(4);
    expect(index).toBeLessThanOrEqual(6);
  });
});
