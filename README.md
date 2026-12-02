# openfield

**Open-source Higgsfield. Bring your own video-model keys — get the cinematic preset library, character consistency, an AI director, and a desktop app for free.**

![openfield Studio demo](site/demo.gif)

**[▶ Live landing page](https://vedsoni-dev.github.io/openfield/)**

Higgsfield is really four things: (1) a router that resells Seedance / Kling / Veo / Wan behind one subscription, (2) a paywalled library of "camera control" presets that is just prompt engineering, (3) *Soul ID* character consistency, and (4) *Hermes*, an agent that orchestrates the whole pipeline. openfield gives you all four with **your own keys** and no markup.

## Why

You already pay ByteDance / fal / Replicate for the actual model. Higgsfield charges you again for the buttons on top. The buttons are prompt templates. They live in [`src/presets/`](src/presets/) — MIT, readable, extend them.

## Install

```bash
npm install && npm run build
cp .env.example .env    # add ONE key to start (FAL_KEY is highest leverage)
```

Node ≥ 22 (required by the Comfy TypeScript SDK).

### The Director's brain — two ways, both free

- **OpenRouter** — `OPENROUTER_API_KEY=…` runs the real Nous Hermes 3 (free tier).
- **Your existing agent (no API key)** — already signed into **Claude Code** or
  **Codex**? Set `OPENFIELD_LLM_BACKEND=claude` (or `codex`) and openfield drives
  the Director through your local agent login. No key at all.

## Use

### CLI

```bash
openfield models                       # models + which key reaches each
openfield presets [query]              # the free preset library (47+)
openfield compose --subject "a lone samurai in the rain" --presets dolly-in,orbit
openfield generate --subject "..." --model seedance-2.0 --presets orbit --wait
openfield soul add nova --name "Nova" --ref <img-url> --traits "red bob, freckles"
openfield generate --subject "..." --character nova --presets tracking --wait
openfield auto "a moody 3-shot ad for a coffee brand" --model wan-2.2 --wait
openfield ui                           # local web app (mac + windows + linux)
```

`compose` and `auto --dry` make no API call — inspect before you spend credits.

### Desktop app

```bash
npm run build && openfield ui          # → http://localhost:4317
# or the native Electron app:
cd app && npm install && npm start
```

Tabs: Studio · Presets · Soul ID · Director. See [docs/desktop.md](docs/desktop.md).

### MCP (generate from Claude Code / any agent)

Point your MCP client at `openfield-mcp`. Tools: `list_presets`, `list_models`,
`compose_prompt`, `generate_video`, `check_status`, `list_characters`,
`save_character`, `direct_video`. See [docs/mcp.md](docs/mcp.md).

## Architecture

```
subject + presets ──▶ compose() ──▶ router ──▶ provider adapter ──▶ backend model
   + Soul ID          (free IP)     (pick by    (BYOK)              (Seedance/Kling/
   + Director                        key)                            Veo/Wan/...)
```

- **Providers** ([`src/providers/`](src/providers/)) — `fal`, `replicate`, `custom` (self-host), and Comfy Router via the official Comfy SDK. Each reads its own key; OpenField never proxies it.
- **Comfy Router models** — image routes for FLUX 3, Nano Banana 2.1/Pro, Qwen Image 3, Seedream 5 Flash/Pro, Kling Image O1, GPT Image 2 and Grok Imagine; video routes for Seedance 2.5, Kling 3 Omni, Veo 3.1/Fast, Wan 3.0, LTX 2.5 Pro/Fast, MiniMax H3, FLUX 3 Video and Grok Imagine Video 1.5. Set `COMFY_API_KEY` in `.env` to enable these routes. Model access, pricing and availability are controlled by Comfy.
- **Catalog** ([`src/providers/catalog.ts`](src/providers/catalog.ts)) — model id ➜ multiple provider routes; first configured key wins.
- **Presets** ([`src/presets/`](src/presets/)) — 66 camera-movement techniques plus lens / lighting / style / vfx / mood / transition fragments. Stackable, model-agnostic.
- **Soul ID** ([`src/soul.ts`](src/soul.ts)) — character store + reference threading. [docs](docs/soul-id.md).
- **Orchestrator** ([`src/orchestrator/`](src/orchestrator/)) — LLM director, brief ➜ storyboard ➜ shots. [docs](docs/orchestrator.md).
- **Server + UI** ([`src/server.ts`](src/server.ts), [`src/ui/`](src/ui/)) — zero-dep local app.

## Feature status

- [x] BYOK provider router (fal, Replicate, self-host and Comfy Router) + expanded multi-provider model catalog
- [x] Expanded preset library across 7 categories (camera, lens, lighting, style, vfx, mood, transition)
- [x] Cinema Studio — camera body / lens / focal / aperture / shot / angle ([docs](docs/cinema-studio.md))
- [x] Recipes — one-click template gallery ([docs](docs/recipes.md))
- [x] Prompt composer with stacking + `{subject}` resolution
- [x] **Cinema Studio workflow** — Projects · Elements/@handle registry (versions, lock, variants, schematics) · full Shotlist Director · Takes economy · Assembly + FCPXML/MP4 export. Real reference-image attachment. ([docs](docs/cinema-workflow.md))
- [x] Prompt-first Studio: generation bar with Genre/Style/Camera/Character/Location pills, @-mentions, Image/Video, aspect/res/duration/batch/audio, hero + gallery
- [x] Soul ID character consistency + Locations (consistent settings, `@`-mentioned)
- [x] Operations: image start-frames, upscale, lipsync, video-to-video restyle ([docs](docs/operations.md))
- [x] Video stitching (ffmpeg) for multi-shot exports
- [x] Director: the **real Nous Hermes 3** in a multi-tool agent loop ([docs](docs/orchestrator.md))
- [x] MCP server
- [x] Cross-platform app (local web + Electron for mac/win)
- [x] Comfy Router provider adapter with model-specific request builders, reference/keyframe inputs, queue monitoring, restart reattachment and model-aware result extraction
- [x] Expanded 66-technique camera movement library and additional visual styles
- [x] AI Director production blueprint with shot framing, lens, depth, composition, lighting, continuity, transitions, negative constraints, genre-aware pacing and climax placement
- [ ] Direct Volcengine and local ComfyUI workflow provider

## Contributing

New presets and provider adapters are the easiest, highest-value PRs. See
[CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT.

<!-- integration-ci-validation -->
