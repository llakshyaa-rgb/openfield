import { describe, expect, it } from "vitest";
import { buildComfyInput } from "../src/providers/comfy.js";

describe("Comfy Router request mapping", () => {
  it("builds Seedance multi-modal content with both keyframes", () => {
    const input = buildComfyInput({
      prompt: "A cinematic reveal",
      model: "seedance-2.5",
      providerModel: "byteplus/dreamina-seedance-2-5-260628",
      image: "https://example.com/first.png",
      endImage: "https://example.com/last.png",
      durationSec: 8,
      aspectRatio: "16:9",
      withAudio: true,
    });
    expect(input.content).toHaveLength(3);
    expect(input.content[1].role).toBe("first_frame");
    expect(input.content[2].role).toBe("last_frame");
    expect(input.generate_audio).toBe(true);
  });

  it("maps Veo references and negative prompt into its native schema", () => {
    const input = buildComfyInput({
      prompt: "A wide cinematic shot",
      model: "veo-3.1-comfy",
      providerModel: "veo/veo-3.1-generate-001",
      references: ["data:image/png;base64,Zm9v"],
      negativePrompt: "subtitles",
      durationSec: 6,
      aspectRatio: "16:9",
      resolution: "1080p",
    });
    expect(input.instances).toHaveLength(1);
    expect(input.instances[0].referenceImages).toHaveLength(1);
    expect(input.parameters.negativePrompt).toBe("subtitles");
  });

  it("maps Wan first and last frames plus references", () => {
    const input = buildComfyInput({
      prompt: "A continuous action",
      model: "wan-3.0-comfy",
      providerModel: "wan/wan3.0-video",
      image: "data:image/png;base64,Zm9v",
      endImage: "data:image/png;base64,Zm9v",
      references: ["data:image/png;base64,Zm9v"],
      durationSec: 10,
      aspectRatio: "9:16",
      resolution: "720p",
    });
    expect(input.input.media).toHaveLength(3);
    expect(input.input.media[0].url).toMatch(/^data:image\/png;base64,/);
    expect(input.parameters.ratio).toBe("adaptive");
  });

  it("maps FLUX image generation requests", () => {
    const input = buildComfyInput({ prompt: "A character turnaround", model: "flux-3-image-comfy", providerModel: "bfl/flux-3-image", aspectRatio: "3:4", resolution: "2k" });
    expect(input.prompt).toBe("A character turnaround");
    expect(input.aspect_ratio).toBe("3:4");
  });

  it("maps Nano Banana image editing with image references", () => {
    const input = buildComfyInput({ prompt: "Keep the same face", model: "nano-banana-2.1-comfy", providerModel: "vertexai/gemini-nano-banana-2.1", references: ["data:image/png;base64,Zm9v"] });
    expect(input.contents[0].parts[0].inlineData.mimeType).toBe("image/png");
    expect(input.contents[0].parts[1].text).toBe("Keep the same face");
  });

  it("maps LTX 2.5 Fast portrait resolution and audio", () => {
    const input = buildComfyInput({
      prompt: "A cinematic chase",
      model: "ltx-2.5-fast-comfy",
      providerModel: "ltx/ltx-2-5-fast",
      durationSec: 8,
      aspectRatio: "9:16",
      resolution: "720p",
      withAudio: true,
    });
    expect(input.resolution).toBe("720x1280");
    expect(input.duration).toBe(8);
    expect(input.generate_audio).toBe(true);
  });

  it("maps Veo Fast using the same native request envelope", () => {
    const input = buildComfyInput({
      prompt: "A sunrise over the ocean",
      model: "veo-3.1-fast-comfy",
      providerModel: "veo/veo-3.1-fast-generate-001",
      durationSec: 6,
      resolution: "1080p",
    });
    expect(input.instances[0].prompt).toBe("A sunrise over the ocean");
    expect(input.parameters.durationSeconds).toBe(6);
  });

  it("maps FLUX 3 Video start and end keyframes", () => {
    const input = buildComfyInput({
      prompt: "A continuous camera move",
      model: "flux-3-video-comfy",
      providerModel: "bfl/flux-3-video",
      image: "data:image/png;base64,Zm9v",
      endImage: "data:image/png;base64,Zm9v",
      durationSec: 8,
      aspectRatio: "16:9",
      resolution: "1080p",
      withAudio: true,
    });
    expect(input.mode).toBe("i2v");
    expect(input.keyframes).toHaveLength(2);
    expect(input.generate_audio).toBe(true);
  });

  it("maps Grok Imagine Video reference inputs", () => {
    const input = buildComfyInput({
      prompt: "A cinematic aerial",
      model: "grok-imagine-video-comfy",
      providerModel: "xai/grok-imagine-video-1.5",
      image: "data:image/png;base64,Zm9v",
      durationSec: 8,
      aspectRatio: "16:9",
    });
    expect(input.image.url).toMatch(/^data:image\/png;base64,/);
    expect(input.duration).toBe(8);
  });

  it("rejects unsupported Comfy Router models instead of guessing their schema", () => {
    expect(() => buildComfyInput({
      prompt: "test",
      model: "unknown",
      providerModel: "provider/unknown",
    })).toThrow(/Unsupported Comfy Router model schema/);
  });
});
