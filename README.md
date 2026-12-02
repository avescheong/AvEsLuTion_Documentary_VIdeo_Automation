# AvEsLuTion Documentary Studio

End-to-end documentary pre-production, script pacing, voiceover handoff, live multi-layer evidence-board animatic preview, and self-contained MP4 render bundle builder.

Built to pair with **[AvEsLution_Voice](https://avescheong.github.io/AvEsLution_Voice/)** for clean, broadcast-ready voiceover generation—online or 100% offline on Windows.

---

## Key Capabilities

### 1. 4-Step Guided Production Workflow
1. **Format (`1. Format`)** — Choose the **AvEsLuTion Master Cinema (Original Skill Pack)** hero preset or lightweight **Quick Board** engine, plus `16:9 YouTube` (`1920x1080`), `9:16 Shorts` (`1080x1920`), or `1:1 Square` (`1080x1080`), preset or custom runtime (`15–1800s`), and one-click Quick Presets (`YouTube Doc`, `Viral Shorts`, `Deep Dive`).
2. **Topic & AI Pack (`2. Topic & AI Pack`)** — Browse 5 curated tracks (**Recent News**, **Malaysian Historical**, **Biological & Animal**, **World Historical**, **UFO / UAP**), or copy a single-shot **Autonomous 6-Topic Prompt** calibrated to your Page 1 format settings, paste it into Gemini or any AI chat, and import all 6 recent topics + clean spoken scripts back via **Paste from Clipboard & Import**, `.json` upload, or text box.
3. **Voice & Beats (`3. Voice & Beats`)** — Immediately displays the clean spoken script ready to copy into **[AvEsLution_Voice](https://avescheong.github.io/AvEsLution_Voice/)** (or synthesize via optional Gemini TTS API / drop local `vo.mp3` or `vo.wav`). Includes a default-on **Autonomous Gemini Beat Direction** toggle, or uncheck to unlock the manual **Editable Beat & Timing Sheet**.
4. **Export (`4. Export`)** — Pre-flight readiness checks, bundle file inspector, and one-click `.zip` render bundle export (**14-file Master Cinema** bundle with the full Original Skill Pack, or **7-file Quick Board** bundle).

### 2. Simple vs. Advanced Mode
- **Simple (Default)**: Streamlined autopilot workflow—automates WPM, closing taglines, voice parameters, and Gemini beat direction so you move from Format → Topic → Voice → ZIP in minimal clicks.
- **Advanced**: Unlocks Narrator Speaking Pace (`110–180 WPM`), Closing Title Tagline, custom Episode Title & Premise inputs, Narrator Voice & Delivery selectors, live script rewrites, single-VO JSON override, and full beat-by-beat timing/SFX editing.

### 3. Five Distinct Evidence-Board Themes
Each theme applies distinct backdrops, vector surface textures, card palettes, accent pins, and `render_all.py` Python render motifs:
- **Map Board** (`map_board`): Ocean navy cartography grid with compass crosshairs and parchment dossier cards.
- **Paper Press** (`paper_press`): Newsprint broadsheet columns with crisp off-white editorial cards.
- **Scrapbook Dossier** (`scrapbook_dossier`): Warm corkboard with red evidence yarn and aged manila cards.
- **Chalk Case Board** (`chalk_case_board`): Precinct slate-green board with chalk underlines and amber accents.
- **Digital Coda** (`digital_coda`): Cyber midnight HUD with cyan radar/viewfinder overlays and dark glass cards.

### 4. Live Documentary Stage & Per-Beat Asset Compositor
- **2-Pane Layered Preview**: Renders procedural visual plates tailored to all 10 beat recipes (`REVEAL_PHOTO`, `YEAR_CARD`, `NAME_TAG`, `DOC_FOCUS`, `THESIS`, `STAMP`, `CONNECT`, `NETWORK_REVEAL`, `VINTAGE_2D_INSERT`, `TITLE_GLITCH`) alongside editorial dossier metadata and camera motion.
- **Pin Real Beat Images**: Drag-and-drop images onto the monitor (or click **Pin Beat #N Image**) to preview custom archival photos live AND automatically pack them into the Export ZIP as `assets/beat_01.png`, `assets/beat_02.jpg`, etc.
- **Word-Highlighted Subtitles & Browser Narration**: Highlights spoken words as the animatic plays and offers an opt-in **Narrate** toggle (Web Speech API) before your final voiceover file is attached.

---

## Quick Start

### Option A: Windows Offline Edition (Zero Dependencies)
No Node.js, Bun, Python, or internet connection required to run the Studio UI:
1. Build the Windows offline package (or extract `release/AvEsLuTion_Documentary_Studio_Windows_Offline.zip`):
   ```powershell
   bun run build:win-offline
   ```
2. On Windows, if downloaded as a `.zip`, right-click the `.zip` → **Properties** → check **Unblock** → **Apply** before extracting.
3. Double-click **`Start_Studio.bat`** to start the local PowerShell server (`http://localhost:4173+`) and launch your browser, **or** open **`AvEsLuTion_Documentary_Studio_Offline.html`** directly in Chrome/Edge.

### Option B: Developer & Full API Mode (Bun / Node)
Includes live `/api/topics`, `/api/script`, and `/api/tts` Gemini endpoints when `GEMINI_API_KEY` is configured:
```powershell
bun install
cp .env.example .env   # Add GEMINI_API_KEY=...
bun run dev            # Starts Express + Vite on http://localhost:3000
```

---

## Export Bundle Structure & Local MP4 Render
- **Master Cinema Mode (Default — 14 Core Files)**: Packs `aveslution_<slug>_brief.json`, `cues.json` (with `film`, `engine`, `scratch`, `shot` cues), `gemini_webchat_prompt.txt` (`# **PIPELINE POWERED BY AvEsLuTion**`), `vo.mp3`/`vo.wav` (or script fallback), `README_RENDER.txt`, and the full `aveslution-documentary/` skill pack (`SKILL.md`, `references/style-guide.md`, `references/engine-guide.md`, `scripts/board_engine.py`, `scripts/vintage_engine.py`, `scripts/sound_bed.py`, `scripts/align_timing.py`, `scripts/splice.sh`, `scripts/mix_and_mux.sh`), plus any pinned `assets/beat_NN.*` images. Upload the `.zip` to Gemini Task / Code Interpreter to render the full `5000x4100` continuous-camera + Vintage 2D Silent-Film MP4.
- **Quick Board Mode (7 Core Files)**: Packs `aveslution_<slug>_brief.json`, `cues.json`, `gemini_webchat_prompt.txt`, `vo.mp3`/`vo.wav` (or script fallback), `render_all.py`, `sound_bed.py`, and `README_RENDER.txt`, plus any pinned `assets/beat_NN.*` images. To render locally (requires Python 3, `pillow`, `numpy`, and `ffmpeg`):
  ```bash
  pip install pillow numpy
  python3 render_all.py
  ```

---

## Verification & Build Commands
```powershell
bun run lint                                              # TypeScript check (tsc --noEmit)
bun x tsx --test src/utils/documentary.test.ts src/utils/zip.test.ts  # Unit tests
bun run build                                             # Vite production build -> dist/
bun run build:win-offline                                 # Windows Offline folder + .zip -> release/
```
