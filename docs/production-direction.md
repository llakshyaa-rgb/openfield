# Production direction integration

This branch adds an OpenField-native production-direction layer informed by the MIT-licensed Comfield and AI Visual Director projects. It keeps OpenField's existing router, Cinema Studio, Soul ID, reference handling, takes, assembly and provider adapters as the execution foundation.

## Added in this branch

- Expanded camera movement presets to 66 techniques, covering foundational, advanced, aerial, tracking, reveal, focus and expressive moves.
- Deterministic storyboard completion: fills missing shot size, angle, lens, depth of field, composition, lighting, camera movement, transitions, continuity locks and negative constraints while preserving choices made by the Director.
- Production preflight and sequence review for missing shot direction, continuity and transitions.
- Additional visual looks: neo-noir, neon romanticism, symmetrical pastel, gritty realism and epic scope.
- Per-shot creative direction fields: shot size, angle, lens, depth of field, lighting, composition, camera movement and transition.
- AI prompt enhancement through the already configured OpenField LLM backend; no second provider account is needed.
- First-frame and last-frame inputs, plus up to ten extra image references in the Studio. Actual first/last-frame support depends on the selected model and provider route; unsupported models may ignore or reject those fields.
- Optional negative prompts passed through fal and Replicate adapters. Individual model endpoints differ, so support is not universal.
- Shot continuity, sound notes and negative-prompt fields in Director planning.
- Advisory shot preflight and sequence continuity/transition review. The reviewer reports issues; it does not block generation or automatically inspect generated pixels.

## What is intentionally not copied wholesale

Comfield is built around Comfy Router, the Comfy SDK and ComfyUI workflow execution. This branch now adds an OpenField Comfy Router provider using the official `@comfyorg/sdk`, with model-specific request builders, keyframe/reference image normalization, queue-event monitoring and restart reattachment. It exposes Seedance 2.5, Kling 3 Omni, Veo 3.1 and Fast, Wan 3.0, LTX 2.5 Pro and Fast, MiniMax H3, FLUX 3 Video, and Grok Imagine Video 1.5, plus nine image-model routes as separate catalog entries. Configure `COMFY_API_KEY` to use them. Comfy controls model availability, pricing, workspace access and queue entitlements. The adapter handles both JSON media URLs/base64 payloads and binary SDK results. Live model-schema compatibility and account entitlements still require provider-backed testing. Comfy's full React UI, local ComfyUI workflow manager, asset download manager and catalog synchronization are not copied.

AI Visual Director is a large skill/document workflow. This branch ports selected production practices into OpenField's existing planner and agent rather than importing its whole skill repository as runtime dependencies.

## Validation status

Tests cover prompt-control compilation, production-direction checks, deterministic storyboard completion, Comfy Router request mapping and provider selection. The full `npm run check` suite and actual provider-backed generations still need to be run in a Node environment with dependencies installed and appropriate provider credentials. No successful test run or live generation is claimed yet.
