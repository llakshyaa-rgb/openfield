# Production direction integration

This branch adds an OpenField-native production-direction layer informed by the MIT-licensed Comfield and AI Visual Director projects. It keeps OpenField's existing router, Cinema Studio, Soul ID, reference handling, takes, assembly and provider adapters as the execution foundation.

## Added in this branch

- Expanded camera movement presets, including directional orbits, super-dolly, crash zoom out, through-object moves, rack focus and barrel roll.
- Additional visual looks: neo-noir, neon romanticism, symmetrical pastel, gritty realism and epic scope.
- Per-shot creative direction fields: shot size, angle, lens, depth of field, lighting, composition, camera movement and transition.
- AI prompt enhancement through the already configured OpenField LLM backend; no second provider account is needed.
- First-frame and last-frame inputs, plus up to ten extra image references in the Studio. Actual first/last-frame support depends on the selected model and provider route; unsupported models may ignore or reject those fields.
- Optional negative prompts passed through fal and Replicate adapters. Individual model endpoints differ, so support is not universal.
- Shot continuity, sound notes and negative-prompt fields in Director planning.
- Advisory shot preflight and sequence continuity/transition review. The reviewer reports issues; it does not block generation or automatically inspect generated pixels.

## What is intentionally not copied wholesale

Comfield is built around Comfy Router, the Comfy SDK and ComfyUI workflow execution. OpenField currently uses its own BYOK fal, Replicate and custom provider adapters. Adding Comfy Router is a separate provider implementation with its own authentication, model catalog, request schemas, polling, cost estimation and error handling; it should not be emulated by merely copying Comfield's React UI.

AI Visual Director is a large skill/document workflow. This branch ports selected production practices into OpenField's existing planner and agent rather than importing its whole skill repository as runtime dependencies.

## Validation status

New tests cover prompt-control compilation and production-direction checks. The full `npm run check` suite and actual provider-backed generations still need to be run in a Node environment with dependencies installed and appropriate provider credentials. No successful test run or live generation is claimed yet.
