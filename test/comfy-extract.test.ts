import { describe, expect, it } from "vitest";
import { comfyFailure, extractComfyMedia } from "../src/providers/comfy-extract.js";

describe("Comfy Router result extraction", () => {
  it("extracts Seedance video URLs and ignores poster/thumbnail assets", () => {
    const result = extractComfyMedia({
      content: { video_url: "https://cdn.example/video.mp4", poster: "https://cdn.example/poster.jpg" },
    }, "video");
    expect(result).toEqual(["https://cdn.example/video.mp4"]);
  });

  it("extracts OpenAI-style base64 image results", () => {
    const result = extractComfyMedia({
      data: [{ b64_json: "A".repeat(256), mime_type: "image/png" }],
    }, "image");
    expect(result[0]).toMatch(/^data:image\/png;base64,/);
  });

  it("extracts Gemini inline image data and ignores reasoning parts", () => {
    const result = extractComfyMedia({
      candidates: [{ content: { parts: [
        { thought: true, text: "internal" },
        { inlineData: { mimeType: "image/png", data: "B".repeat(256) } },
      ] } }],
    }, "image");
    expect(result[0]).toMatch(/^data:image\/png;base64,/);
  });

  it("surfaces moderation and model failure messages", () => {
    expect(comfyFailure({ promptFeedback: { blockReason: "SAFETY" } })).toBe("SAFETY");
    expect(comfyFailure({ task: { error: { message: "generation failed" } } })).toBe("generation failed");
  });
});
