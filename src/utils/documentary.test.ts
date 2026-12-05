import test from 'node:test';
import assert from 'node:assert/strict';
import { SURFACE_CONFIG, VOICE_REPO_URL } from '../data/curatedTopics';
import { ORIGINAL_SKILL_PACK_FILES } from '../data/originalSkillPack';
import { detectPausesFromPcm } from './audioAlign';
import {
  addCustomBeat,
  alignBeatsToPauseTimestamps,
  applySmartRecipeVariety,
  buildBrief,
  buildBundleManifest,
  buildCues,
  buildMasterPrompt,
  buildReadinessChecks,
  buildRenderAllPy,
  buildSoundBedPy,
  buildTopicsBridgePrompt,
  cleanVoScript,
  countWords,
  createInitialProject,
  DEFAULT_VIDEO_SETTINGS,
  deleteBeat,
  deriveBeatLabel,
  duplicateBeat,
  evaluatePacing,
  getActiveCaptionChunk,
  lintVoScript,
  mergeBeatWithNext,
  moveBeat,
  parseTopicPackPayload,
  rebuildBeatsFromScript,
  recalculateBeatTimings,
  splitBeatAt,
  splitCaptionChunks,
  unpackVoPayload,
} from './documentary';

test('lintVoScript detects timestamps, beat tags, stage cues, and markdown', () => {
  const dirty = '[00:00 - 00:12] BEAT 1: **Sarajevo** (dramatic pause) changed everything.';
  const issues = lintVoScript(dirty);
  const types = issues.map((i) => i.type);
  assert.ok(types.includes('timestamp'));
  assert.ok(types.includes('beat_tag'));
  assert.ok(types.includes('stage_direction'));
  assert.ok(types.includes('markdown'));

  const cleaned = cleanVoScript(dirty);
  assert.equal(cleaned, 'Sarajevo changed everything.');
  assert.equal(lintVoScript(cleaned).length, 0);
});

test('rebuildBeatsFromScript produces continuous 0 -> duration timings and preserves custom recipes', () => {
  const script = 'First investigative sentence here. Second archival clue appears in 1980. Final closing twist changes everything.';
  const beats = rebuildBeatsFromScript(script, 'Test Doc', 60);

  assert.equal(beats.length, 3);
  assert.equal(beats[0].t_start, 0);
  assert.equal(beats[beats.length - 1].t_end, 60);
  assert.equal(beats[beats.length - 1].recipe, 'TITLE_GLITCH');

  // Customize beat 1 recipe and ensure recalculation keeps continuity
  const customized = beats.map((b, i) => (i === 0 ? { ...b, recipe: 'STAMP' as const, weight: 40 } : b));
  const retimed = recalculateBeatTimings(customized, 90);
  assert.equal(retimed[0].recipe, 'STAMP');
  assert.equal(retimed[0].t_start, 0);
  assert.equal(retimed[retimed.length - 1].t_end, 90);
  assert.ok(retimed[0].t_end > 30);
});

test('evaluatePacing flags short, optimal, and long word counts accurately', () => {
  assert.equal(evaluatePacing(0, 90, 140).status, 'empty');
  assert.equal(evaluatePacing(100, 90, 140).status, 'short');
  assert.equal(evaluatePacing(210, 90, 140).status, 'optimal');
  assert.equal(evaluatePacing(320, 90, 140).status, 'long');
});

test('unpackVoPayload parses fenced JSON, nested brief JSON, and plain text', () => {
  const fenced = '```json\n{"title":"USS Nimitz","aspect_ratio":"9:16","duration_seconds":60,"voScript":"[00:05] Radar drops fast."}\n```';
  const res1 = unpackVoPayload(fenced);
  assert.equal(res1.mode, 'json');
  assert.equal(res1.patch.title, 'USS Nimitz');
  assert.equal(res1.patch.aspect, '9:16');
  assert.equal(res1.patch.duration, 60);
  assert.equal(res1.patch.voScript, 'Radar drops fast.');

  const res2 = unpackVoPayload('Just a plain narration sentence (pause).');
  assert.equal(res2.mode, 'plain_text');
  assert.equal(res2.patch.voScript, 'Just a plain narration sentence.');
  assert.equal(countWords(res2.patch.voScript || ''), 5);
});

test('buildBundleManifest packs 14 core files for Master Cinema and 7 core files for Quick Board', () => {
  const masterProj = createInitialProject();
  assert.equal(masterProj.productionEngine, 'master_cinema');
  const masterNoAudio = buildBundleManifest(masterProj, null);
  assert.equal(masterNoAudio.length, 14);
  assert.ok(masterNoAudio.some((f) => f.name === 'aveslution-documentary/SKILL.md'));
  assert.ok(masterNoAudio.some((f) => f.name === 'aveslution-documentary/scripts/board_engine.py'));
  assert.ok(masterNoAudio.some((f) => f.name === 'aveslution-documentary/scripts/vintage_engine.py'));
  assert.ok(masterNoAudio.some((f) => f.name === 'aveslution-documentary/scripts/sound_bed.py'));
  assert.ok(masterNoAudio.some((f) => f.name === 'aveslution-documentary/scripts/splice.sh'));
  assert.ok(masterNoAudio.some((f) => f.name === 'aveslution-documentary/scripts/mix_and_mux.sh'));
  assert.ok(masterNoAudio.some((f) => f.name === 'vo_script_for_AvEsLution_Voice.txt' && f.status === 'fallback'));

  const masterPrompt = buildMasterPrompt(masterProj, false);
  assert.ok(masterPrompt.startsWith('# **PIPELINE POWERED BY AvEsLuTion**'));
  assert.ok(masterPrompt.includes('board_engine.py'));
  assert.ok(masterPrompt.includes('vintage_engine.py'));
  assert.ok(masterPrompt.includes('card_anchor'));
  assert.ok(masterPrompt.includes('mix_and_mux.sh'));

  const quickProj = { ...masterProj, productionEngine: 'quick_board' as const };
  const manifestNoAudio = buildBundleManifest(quickProj, null);
  assert.equal(manifestNoAudio.length, 7);
  assert.ok(manifestNoAudio.some((f) => f.name === 'render_all.py'));
  assert.ok(manifestNoAudio.some((f) => f.name === 'sound_bed.py'));
  assert.ok(manifestNoAudio.some((f) => f.name === 'README_RENDER.txt'));
  assert.ok(manifestNoAudio.some((f) => f.name === 'vo_script_for_AvEsLution_Voice.txt' && f.status === 'fallback'));

  const fakeWav = new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0]);
  const manifestWithAudio = buildBundleManifest({ ...quickProj, voFilename: 'vo.wav' }, fakeWav);
  assert.equal(manifestWithAudio.length, 7);
  assert.ok(manifestWithAudio.some((f) => f.name === 'vo.wav' && f.isBinary && f.sizeBytes === 8));

  const checksWithAudio = buildReadinessChecks(masterProj, true);
  assert.equal(checksWithAudio.find((c) => c.id === 'audio')?.status, 'ok');
});

test('buildCues emits film, engine, scratch, and shot cues for Vintage 2D & Stamp beats', () => {
  const proj = createInitialProject();
  proj.beats[0].sfxThud = true;
  const cues = buildCues(proj);
  assert.ok(cues.thud.length >= 1);
  assert.ok(cues.film.length >= 1);
  assert.ok(cues.engine.length >= 1);
  assert.ok(cues.shot.length >= 1);
  assert.ok(cues.scratch.length >= 1);

  const py = buildRenderAllPy();
  assert.ok(py.includes('IS_PORTRAIT = H > W'));
  assert.ok(py.includes('wrap_text_px'));
  assert.ok(py.includes('build_timed_caption_chunks'));
  assert.ok(py.includes('subtitles.srt'));
  assert.ok(py.includes('"-ar", "48000"'));
  assert.ok(py.includes('PAD = int(W * 0.055)'));
  assert.ok(py.includes('assets'));
});

test('buildTopicsBridgePrompt captures Page 1 format, duration, WPM, surface, tagline, category, and 6-topic pack schema', () => {
  const proj = {
    ...createInitialProject(),
    aspect: '9:16' as const,
    duration: 180,
    wpm: 150,
    surface: 'paper_press' as const,
    subtitle: 'SILICON TRAIL',
  };
  const prompt = buildTopicsBridgePrompt(proj, 'recent_news', 'AI chips');
  assert.ok(prompt.includes("aspect_ratio '9:16'"));
  assert.ok(prompt.includes('1080x1920'));
  assert.ok(prompt.includes('duration_seconds 180'));
  assert.ok(prompt.includes('~450 words at 150 WPM'));
  assert.ok(prompt.includes("surface 'paper_press'"));
  assert.ok(prompt.includes('SILICON TRAIL'));
  assert.ok(prompt.includes('Category: recent_news, Focus: AI chips'));
  assert.ok(prompt.includes('6 recent, high-retention investigative documentary topics'));
  assert.ok(prompt.includes('aveslution_topics_pack.json'));
});

test('parseTopicPackPayload parses {topics:[...]}, top-level arrays, single objects, and cleans dirty voScripts', () => {
  const wrapped = JSON.stringify({
    topics: [
      {
        title: 'Topic One',
        subtitle: 'TAG ONE',
        category: 'recent_news',
        surface: 'paper_press',
        premise: 'First premise.',
        voScript: '[00:00] BEAT 1: Clean narration **here** (pause).',
      },
      {
        title: 'Topic Two',
        subtitle: 'TAG TWO',
        category: 'malaysian_historical',
        surface: 'invalid_surface',
        premise: 'Second premise.',
        vo_script: 'Second clean voiceover.',
      },
      {
        title: 'Topic Three',
        subtitle: 'TAG THREE',
        category: 'biological_animal',
        surface: 'chalk_case_board',
        premise: 'Third premise.',
        voScript: 'Third clean voiceover.',
      },
    ],
  });
  const res1 = parseTopicPackPayload(`\`\`\`json\n${wrapped}\n\`\`\``, 'map_board');
  assert.equal(res1.importedCount, 3);
  assert.equal(res1.topics[0].starterScript, 'Clean narration here.');
  assert.equal(res1.topics[0].surface, 'paper_press');
  assert.equal(res1.topics[1].category, 'malaysian_historical');
  assert.equal(res1.topics[1].surface, 'map_board');
  assert.equal(res1.topics[1].starterScript, 'Second clean voiceover.');
  assert.equal(res1.topics[2].category, 'biological_animal');
  assert.equal(res1.topics[0].source, 'imported');

  const arrRes = parseTopicPackPayload(
    JSON.stringify([{ title: 'Array Story', premise: 'Angle', voScript: 'Spoken text.' }]),
  );
  assert.equal(arrRes.importedCount, 1);
  assert.equal(arrRes.topics[0].title, 'Array Story');

  const singleRes = parseTopicPackPayload(
    JSON.stringify({ title: 'Single Story', voScript: 'Single voiceover.' }),
  );
  assert.equal(singleRes.importedCount, 1);
  assert.equal(singleRes.topics[0].title, 'Single Story');

  assert.throws(() => parseTopicPackPayload('{"topics":[]}'), /No valid topics/);
});

test('autoBeatsForGemini propagates to buildBrief, buildMasterPrompt, and buildReadinessChecks', () => {
  const autoProj = createInitialProject();
  assert.equal(autoProj.autoBeatsForGemini, true);
  assert.equal(buildBrief(autoProj).evidence_board.autonomous_beat_direction, true);
  assert.ok(buildMasterPrompt(autoProj, false).includes('Autonomous Gemini Direction is ENABLED'));
  assert.ok(
    buildReadinessChecks(autoProj, false)
      .find((c) => c.id === 'beats')
      ?.detail.includes('Autonomous Gemini Direction enabled'),
  );

  const manualProj = { ...autoProj, autoBeatsForGemini: false };
  assert.equal(buildBrief(manualProj).evidence_board.autonomous_beat_direction, false);
  assert.ok(buildMasterPrompt(manualProj, false).includes('Manual Beat Sheet LOCKED'));
  assert.ok(
    buildReadinessChecks(manualProj, false)
      .find((c) => c.id === 'beats')
      ?.detail.includes('manual beats'),
  );
});

test('deriveBeatLabel builds concise documentary tags without filler prefixes', () => {
  const tag1 = deriveBeatLabel('Across Penang, a quiet audit is reshaping public housing.', 1);
  assert.equal(tag1, 'PENANG QUIET AUDIT');
  const tag2 = deriveBeatLabel('In late December 1980, security airmen reported lights.', 2);
  assert.equal(tag2, 'LATE DECEMBER 1980');
  const tag3 = deriveBeatLabel('Security airmen reported strange lights near the forest in 1980.', 3);
  assert.equal(tag3, '1980 · SECURITY AIRMEN');
  const tag4 = deriveBeatLabel('How did the assassination of one man help plunge Europe into World War I?', 1);
  assert.ok(!tag4.includes('DID'));
  assert.ok(!tag4.includes('ONE'));
  assert.equal(tag4, 'ASSASSINATION PLUNGE EUROPE');
});

test('VOICE_REPO_URL points to live web app, surfaces are visually distinct, and manifest packs beat images', () => {
  assert.equal(VOICE_REPO_URL, 'https://avescheong.github.io/AvEsLution_Voice/');

  const proj = createInitialProject();
  assert.equal(buildBrief(proj).voice_generator, 'https://avescheong.github.io/AvEsLution_Voice/');

  const surfaceValues = Object.values(SURFACE_CONFIG);
  assert.equal(new Set(surfaceValues.map((s) => s.hex)).size, surfaceValues.length);
  assert.equal(new Set(surfaceValues.map((s) => s.pattern)).size, surfaceValues.length);

  const py = buildRenderAllPy();
  assert.ok(py.includes('PATTERN = str(surf_meta.get("pattern"'));
  assert.ok(py.includes('card_hex'));

  const fakeImg = new Uint8Array([137, 80, 78, 71, 1, 2, 3, 4]);
  const manifestWithImg = buildBundleManifest(proj, null, {
    1: { beatIndex: 1, filename: 'sarajevo.png', ext: 'png', bytes: fakeImg, url: 'blob:mock' },
  });
  assert.equal(manifestWithImg.length, 15);
  assert.ok(
    manifestWithImg.some(
      (f) => f.name === 'assets/beat_01.png' && f.isBinary && f.sizeBytes === 8 && f.status === 'ready',
    ),
  );
});

test('split, merge, move, duplicate, add, and delete beats preserve continuous timings', () => {
  const base = rebuildBeatsFromScript(
    'Some households have surpassed the income ceiling, while others overstayed their allotted tenancy period. Now the state is enforcing eviction notices.',
    'Penang Housing',
    60,
  );
  assert.equal(base.length, 2);

  const split = splitBeatAt(base, base[0].id, 60);
  assert.equal(split.length, 3);
  assert.equal(split[0].t_start, 0);
  assert.equal(split[split.length - 1].t_end, 60);

  const moved = moveBeat(split, split[0].id, 1, 60);
  assert.equal(moved[1].id, split[0].id);
  assert.equal(moved[0].index, 1);
  assert.equal(moved[moved.length - 1].t_end, 60);

  const duped = duplicateBeat(moved, moved[0].id, 60);
  assert.equal(duped.length, 4);

  const merged = mergeBeatWithNext(duped, duped[0].id, 60);
  assert.equal(merged.length, 3);
  assert.equal(merged[merged.length - 1].t_end, 60);

  const added = addCustomBeat(merged, 60, merged[0].id);
  assert.equal(added.length, 4);

  const deleted = deleteBeat(added, added[1].id, 60);
  assert.equal(deleted.length, 3);
  assert.equal(deleted[0].t_start, 0);
  assert.equal(deleted[deleted.length - 1].t_end, 60);
});

test('applySmartRecipeVariety and buildCues emit typewriter + title_bell audio cues', () => {
  const proj = createInitialProject();
  const varied = applySmartRecipeVariety(proj.beats);
  assert.equal(varied[0].recipe, 'REVEAL_PHOTO');
  assert.equal(varied[varied.length - 1].recipe, 'TITLE_GLITCH');
  assert.ok(varied.some((b) => b.recipe === 'YEAR_CARD'));

  const cues = buildCues({ ...proj, beats: varied });
  assert.ok(cues.type.length > 0);
  assert.ok(cues.title_bell.length >= 2);

  const soundPy = buildSoundBedPy();
  assert.ok(soundPy.includes('title_bell'));
  assert.ok(soundPy.includes('jitter'));
});

test('custom Pro videoSettings propagate into brief, cues, render_all.py, and master prompt', () => {
  const base = createInitialProject();
  assert.deepEqual(base.videoSettings, DEFAULT_VIDEO_SETTINGS);

  const customized = {
    ...base,
    subtitle: 'CLASSIFIED ARCHIVE',
    videoSettings: {
      fps: 60 as const,
      quality: 'master_crf18' as const,
      motionIntensity: 'kinetic' as const,
      cardTiltDeg: 3.5,
      filmGrain: 'heavy' as const,
      vignette: 'deep' as const,
      accentOverride: '#f59e0b',
      musicMood: 'newsroom_pulse' as const,
      loudnessLufs: -16 as const,
      enableHeartbeat: false,
      enableProjectorSfx: false,
    },
  };

  const brief = buildBrief(customized);
  assert.equal(brief.schema_version, '6.3.0');
  assert.equal(brief.project.fps, 60);
  assert.equal(brief.project.subtitle, 'CLASSIFIED ARCHIVE');
  assert.equal(brief.render_settings.crf, 18);
  assert.equal(brief.render_settings.motion_intensity, 'kinetic');
  assert.equal(brief.render_settings.film_grain, 'heavy');
  assert.equal(brief.render_settings.vignette, 'deep');
  assert.equal(brief.render_settings.card_tilt_deg, 3.5);
  assert.equal(brief.audio_mastering.music_mood, 'newsroom_pulse');
  assert.equal(brief.audio_mastering.loudness_lufs, -16);
  assert.equal(brief.evidence_board.accent_color_hex, '#f59e0b');

  const cues = buildCues(customized);
  assert.equal(cues.music_mood, 'newsroom_pulse');
  assert.equal(cues.heartbeat, false);
  assert.deepEqual(cues.film, []);

  const prompt = buildMasterPrompt(customized, true);
  assert.ok(prompt.includes('60fps'));
  assert.ok(prompt.includes('CRF 18'));
  assert.ok(prompt.includes('-16 LUFS'));
  assert.ok(prompt.includes('newsroom_pulse'));

  const py = buildRenderAllPy();
  assert.ok(py.includes('brief.get("render_settings", {}).get("crf", 24)'));
  assert.ok(py.includes('brief.get("audio_mastering", {}).get("loudness_lufs", -14)'));
});

test('splitCaptionChunks and getActiveCaptionChunk preserve 100% of spoken words with zero truncation', () => {
  const balticBeat2 =
    'A commercial tanker dragged a multi-ton steel anchor for dozens of kilometers before maritime police finally diverted the vessel away from the corridor.';
  const portraitChunks = splitCaptionChunks(balticBeat2, 58);
  assert.ok(portraitChunks.length >= 2);
  assert.equal(portraitChunks.join(' '), balticBeat2);
  assert.ok(portraitChunks[portraitChunks.length - 1].endsWith('from the corridor.'));

  const early = getActiveCaptionChunk(balticBeat2, 0.05, true);
  const late = getActiveCaptionChunk(balticBeat2, 0.95, true);
  assert.equal(early.chunkIndex, 0);
  assert.equal(late.chunkIndex, late.totalChunks - 1);
  assert.ok(late.chunkText.includes('from the corridor.'));
});

test('alignBeatsToPauseTimestamps snaps beat boundaries to real spoken pauses monotonically', () => {
  const script = [
    'Beneath the cold water of the Baltic Sea, a single undersea power cable went dark within seconds.',
    'A commercial tanker dragged a multi-ton steel anchor for dozens of kilometers before maritime police finally diverted the vessel away from the corridor.',
    'Investigators compared satellite radar pings, crew radio logs, and sonar scars carved straight across the seabed.',
    'What looked at first like a maritime accident revealed how vulnerable global internet and energy arteries really are.',
    'The Baltic Anchor Trail exposes the invisible battlefield beneath modern infrastructure.',
  ].join(' ');
  const beats = rebuildBeatsFromScript(script, 'The Baltic Anchor Trail', 42.79);
  const realPauses = [9.33, 19.04, 28.2, 36.13];
  const aligned = alignBeatsToPauseTimestamps(beats, realPauses, 42.79);

  assert.equal(aligned.length, 5);
  assert.equal(aligned[0].t_start, 0);
  assert.equal(aligned[1].t_start, 9.33);
  assert.equal(aligned[2].t_start, 19.04);
  assert.equal(aligned[3].t_start, 28.2);
  assert.equal(aligned[4].t_start, 36.13);
  assert.equal(aligned[4].t_end, 42.79);
  for (let i = 1; i < aligned.length; i++) {
    assert.equal(aligned[i].t_start, aligned[i - 1].t_end);
    assert.ok(aligned[i].t_end > aligned[i].t_start);
  }

  // Real 11-pause Baltic Anchor Trail waveform: Beat 2 boundary (~6.72s est) should snap onto 9.07s/9.33s pause
  const balticFullPauses = [3.39, 9.07, 9.33, 14.04, 19.04, 21.87, 24.19, 28.2, 33.2, 36.11, 38.39];
  const alignedFull = alignBeatsToPauseTimestamps(beats, balticFullPauses, 42.79);
  assert.ok(alignedFull[1].t_start === 9.07 || alignedFull[1].t_start === 9.33);
  assert.equal(alignedFull[2].t_start, 19.04);
  assert.equal(alignedFull[3].t_start, 28.2);
  assert.equal(alignedFull[4].t_start, 36.11);
});

test('detectPausesFromPcm detects spoken pauses between audio bursts', () => {
  const sr = 8000;
  const totalSec = 5;
  const samples = new Float32Array(sr * totalSec);
  const fillTone = (startSec: number, endSec: number) => {
    for (let i = Math.floor(startSec * sr); i < Math.floor(endSec * sr); i++) {
      samples[i] = 0.6 * Math.sin((2 * Math.PI * 220 * i) / sr);
    }
  };
  fillTone(0.0, 1.5);
  fillTone(2.0, 3.3);
  fillTone(3.8, 5.0);

  const pauses = detectPausesFromPcm(samples, sr);
  assert.equal(pauses.length, 2);
  assert.ok(Math.abs(pauses[0] - 2.0) <= 0.06);
  assert.ok(Math.abs(pauses[1] - 3.8) <= 0.06);
});

test('ORIGINAL_SKILL_PACK_FILES align_timing.py, mix_and_mux.sh, and engines include dynamic alignment, 48kHz stereo muxing, and font fallbacks', () => {
  const alignFile = ORIGINAL_SKILL_PACK_FILES.find((f) => f.path.endsWith('align_timing.py'));
  const muxFile = ORIGINAL_SKILL_PACK_FILES.find((f) => f.path.endsWith('mix_and_mux.sh'));
  const boardFile = ORIGINAL_SKILL_PACK_FILES.find((f) => f.path.endsWith('board_engine.py'));
  const vintageFile = ORIGINAL_SKILL_PACK_FILES.find((f) => f.path.endsWith('vintage_engine.py'));

  assert.ok(alignFile?.content.includes('ffprobe'));
  assert.ok(alignFile?.content.includes('aveslution_*_brief.json'));
  assert.ok(alignFile?.content.includes('evidence_board'));
  assert.ok(alignFile?.content.includes('clean_script_without_beats'));
  assert.ok(alignFile?.content.includes('--write'));
  assert.ok(muxFile?.content.includes('aresample=48000'));
  assert.ok(muxFile?.content.includes('-ar 48000 -ac 2'));
  assert.ok(muxFile?.content.includes('-shortest'));
  assert.ok(boardFile?.content.includes('DejaVuSansMono-Bold.ttf'));
  assert.ok(vintageFile?.content.includes('DejaVuSansMono-Bold.ttf'));
});




