# AvEsLuTion Documentary Studio

End-to-end documentary pre-production, script pacing, voiceover handoff, live multi-layer evidence-board animatic preview, and self-contained MP4 render bundle builder.

- **GitHub Pages Showcase & In-Page Live App:** [https://avescheong.github.io/AvEsLuTion_Documentary_Video_Automation/](https://avescheong.github.io/AvEsLuTion_Documentary_Video_Automation/) (White/Light theme default with Dark mode toggle + embedded Studio)
- **Fullscreen Web Studio:** [https://avescheong.github.io/AvEsLuTion_Documentary_Video_Automation/studio/](https://avescheong.github.io/AvEsLuTion_Documentary_Video_Automation/studio/)
- **Companion Voiceover Generator:** [AvEsLution_Voice](https://avescheong.github.io/AvEsLution_Voice/)
- **More Projects by Aves Cheong:** [GitHub_Aves_Cheong Portfolio](https://avescheong.github.io/GitHub_Aves_Cheong/)

---

## Key Capabilities

### 1. 4-Step Guided Production Workflow
1. **Format (`1. Format`)** — Choose one-click Format Presets (**YouTube Documentary**, **Viral Shorts / Reels**, **Deep Investigation**), aspect ratios (`16:9`, `9:16`, `1:1`), preset or custom runtime (`15–1800s`), and any of the 5 Evidence-Board surfaces.
2. **Topic & AI Pack (`2. Topic & AI`)** — Browse 14 curated investigations across 5 tracks (**Recent News**, **Malaysian Historical**, **Biological & Animal**, **World Historical**, **UFO / UAP**), or copy a calibrated **Autonomous 6-Topic Prompt** into Gemini or any AI chat and import all 6 freshly researched topics + clean spoken scripts back via **Paste from Clipboard & Import**, `.json` upload, or text input.
3. **Voice & Stage (`3. Voice & Stage`)** — Displays your clean spoken narration ready for **[AvEsLution_Voice](https://avescheong.github.io/AvEsLution_Voice/)** (or built-in Gemini TTS when running the local API server), accepts drag-and-drop `vo.mp3` / `vo.wav` files to sync timings automatically, features a **Storyboard Filmstrip** scrub bar + **Fullscreen Cinema Theater** modal, and defaults to **Autonomous Gemini Beat Direction** (uncheck anytime to unlock the manual Editable Beat & Timing Sheet).
4. **Export (`4. Export`)** — Displays an **SVG Production Readiness Score Ring**, pre-flight verification checks, file inspector, and one-click **`Download ZIP & Copy Gemini Prompt`** launch button (**14-file Master Cinema** bundle or **7-file Quick Board** bundle in Advanced mode).

### 2. Basic Autopilot vs. Advanced Director Mode
- **Basic (Default)**: Streamlined commercial workflow with minimal clicks—automatically enforces the **14-file Master Cinema (Original Skill Pack)** engine so saved drafts never stay stuck on Quick Board.
- **Advanced**: Unlocks the full **Pro Video & Cinema Director Controls** (`24/30/60 fps`, H.264 `CRF 18/24/28`, camera motion intensity, card tilt angle `0°/±4°/±8°`, film grain, lens vignette, accent color override, narrator speaking pace `110–180 WPM`, procedural sound bed mood, `-14`/`-16 LUFS` broadcast loudness target, heartbeat/projector SFX toggles, Visual Script Pacing Meter, Gemini TTS controls, and engine switching between **Master Cinema (14-file)** and **Quick Board (7-file)**).

### 3. Five Distinct Evidence-Board Themes
Each theme applies cohesive backdrops, vector surface motifs, card palettes, accent pins, and `board_engine.py` / `render_all.py` export styling:
- **Map Board** (`map_board`): Ocean navy cartography grid with compass crosshairs and parchment dossier cards.
- **Paper Press** (`paper_press`): Newsprint broadsheet columns with crisp off-white editorial cards.
- **Scrapbook Dossier** (`scrapbook_dossier`): Warm corkboard with red evidence yarn and aged manila cards.
- **Chalk Case Board** (`chalk_case_board`): Precinct slate-green board with chalk underlines and amber accents.
- **Digital Coda** (`digital_coda`): Cyber midnight HUD with cyan radar overlays and dark glass cards.

### 4. Live Stage Monitor, Theater Mode & Per-Beat Asset Compositor
- **2-Pane Layered Preview & Cinema Theater**: Renders all 10 beat recipes (`REVEAL_PHOTO`, `YEAR_CARD`, `NAME_TAG`, `DOC_FOCUS`, `THESIS`, `STAMP`, `CONNECT`, `NETWORK_REVEAL`, `VINTAGE_2D_INSERT`, `TITLE_GLITCH`) with interactive **Storyboard Filmstrip** scrubbing and keyboard-controlled Fullscreen Theater playback (`Space`, `ArrowLeft`, `ArrowRight`, `Escape`).
- **Pin Real Beat Images**: Drag-and-drop images onto the monitor (or click **Pin Beat #N Image**) to preview custom archival photos live AND pack them into your Export ZIP as `assets/beat_01.png`, `assets/beat_02.jpg`, etc.

---

## Quick Start & Hosting Options

### Option A: GitHub Pages Hosting (Landing Showcase + Live Embedded & Fullscreen `/studio/`)
This repo includes a white-default / dark-optional product showcase in `site/` (with an embedded live workspace so visitors can run the Studio directly on the landing page, plus fullscreen `./studio/`) and automated deployment in [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml):
1. Build the static GitHub Pages bundle locally to preview (`dist-pages/` at `/` + Studio app at `/studio/`):
   ```powershell
   bun run build:pages
   ```
2. On GitHub, open **Settings → Pages** and set **Source** to **GitHub Actions**. Every push to `main` deploys the showcase and live web Studio automatically.

### Option B: Windows Offline Edition (Zero Dependencies)
No Node.js, Bun, Python, or internet connection required to run the Studio UI:
1. Build the Windows offline package (or extract `release/AvEsLuTion_Documentary_Studio_Windows_Offline.zip`):
   ```powershell
   bun run build:win-offline
   ```
2. On Windows, if downloaded as a `.zip`, right-click the `.zip` → **Properties** → check **Unblock** → **Apply** before extracting.
3. Double-click **`Start_Studio.bat`** to start the local PowerShell server (`http://localhost:4173+`) and launch your browser, **or** open **`AvEsLuTion_Documentary_Studio_Offline.html`** directly in Chrome/Edge.

### Option C: Developer & Full API Mode (Bun / Node)
Includes live `/api/topics`, `/api/script`, and `/api/tts` Gemini endpoints when `GEMINI_API_KEY` is configured:
```powershell
bun install
cp .env.example .env   # Add GEMINI_API_KEY=...
bun run dev            # Starts Express + Vite on http://localhost:3000
```

---

## Export Bundle Structure & Local MP4 Render
- **Master Cinema Mode (Default — 14 Core Files)**: Packs `aveslution_<slug>_brief.json`, `cues.json` (with `film`, `engine`, `scratch`, `shot` cues), `gemini_webchat_prompt.txt` (`# **PIPELINE POWERED BY AvEsLuTion**`), `vo.mp3`/`vo.wav` (or script fallback), `README_RENDER.txt`, and the full `aveslution-documentary/` skill pack (`SKILL.md`, `references/style-guide.md`, `references/engine-guide.md`, `scripts/board_engine.py`, `scripts/vintage_engine.py`, `scripts/sound_bed.py`, `scripts/align_timing.py`, `scripts/splice.sh`, `scripts/mix_and_mux.sh`), plus any pinned `assets/beat_NN.*` images. Upload the `.zip` to Gemini Task / Code Interpreter to render the full `5000x4100` continuous-camera + Vintage 2D Silent-Film MP4.
- **Quick Board Mode (7 Core Files — Advanced Mode)**: Packs `aveslution_<slug>_brief.json`, `cues.json`, `gemini_webchat_prompt.txt`, `vo.mp3`/`vo.wav` (or script fallback), `render_all.py`, `sound_bed.py`, and `README_RENDER.txt`, plus any pinned `assets/beat_NN.*` images. To render locally (requires Python 3, `pillow`, `numpy`, and `ffmpeg`):
  ```bash
  pip install pillow numpy
  python3 render_all.py
  ```

---

## Verification & Build Commands
```powershell
bun run lint                                                          # TypeScript check (tsc --noEmit)
bun x tsx --test src/utils/documentary.test.ts src/utils/zip.test.ts  # Unit tests (16 specs)
bun run build                                                         # Vite production build -> dist/
bun run build:pages                                                   # GitHub Pages showcase + /studio/ -> dist-pages/
bun run build:win-offline                                             # Windows Offline folder + .zip -> release/
```

---

## Ecosystem
- **[More Projects by Aves Cheong](https://avescheong.github.io/GitHub_Aves_Cheong/)**
- **[AvEsLution_Voice — Broadcast Voiceover Studio](https://avescheong.github.io/AvEsLution_Voice/)**

---

## License
Released under the **MIT License** — see [LICENSE](LICENSE) for full details.

