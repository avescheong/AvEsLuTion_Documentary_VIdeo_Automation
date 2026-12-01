import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addCustomBeat,
  applySmartRecipeVariety,
  buildBundleManifest,
  buildCues,
  buildReadinessChecks,
  buildRenderAllPy,
  buildSoundBedPy,
  buildTopicsBridgePrompt,
  cleanVoScript,
  countWords,
  createInitialProject,
  deleteBeat,
  deriveBeatLabel,
  duplicateBeat,
  evaluatePacing,
  lintVoScript,
  mergeBeatWithNext,
  moveBeat,
  rebuildBeatsFromScript,
  recalculateBeatTimings,
  splitBeatAt,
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

test('buildBundleManifest lists all 7 files accurately and includes binary audio when provided', () => {
  const proj = createInitialProject();
  const manifestNoAudio = buildBundleManifest(proj, null);
  assert.equal(manifestNoAudio.length, 7);
  assert.ok(manifestNoAudio.some((f) => f.name === 'render_all.py'));
  assert.ok(manifestNoAudio.some((f) => f.name === 'sound_bed.py'));
  assert.ok(manifestNoAudio.some((f) => f.name === 'README_RENDER.txt'));
  assert.ok(manifestNoAudio.some((f) => f.name === 'vo_script_for_AvEsLution_Voice.txt' && f.status === 'fallback'));

  const fakeWav = new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0]);
  const manifestWithAudio = buildBundleManifest({ ...proj, voFilename: 'vo.wav' }, fakeWav);
  assert.equal(manifestWithAudio.length, 7);
  assert.ok(manifestWithAudio.some((f) => f.name === 'vo.wav' && f.isBinary && f.sizeBytes === 8));

  const checksWithAudio = buildReadinessChecks(proj, true);
  assert.equal(checksWithAudio.find((c) => c.id === 'audio')?.status, 'ok');
});

test('buildCues reflects custom SFX thud toggles and render_all.py handles portrait wrapping & assets', () => {
  const proj = createInitialProject();
  proj.beats[0].sfxThud = true;
  const cues = buildCues(proj);
  assert.ok(cues.thud.length >= 1);

  const py = buildRenderAllPy();
  assert.ok(py.includes('IS_PORTRAIT = H > W'));
  assert.ok(py.includes('textwrap.wrap'));
  assert.ok(py.includes('assets'));
});

test('buildTopicsBridgePrompt captures Step 1 format, duration, WPM, surface, tagline, category, and focus', () => {
  const proj = {
    ...createInitialProject(),
    aspect: '9:16' as const,
    duration: 180,
    wpm: 150,
    surface: 'paper_press' as const,
    subtitle: 'SILICON TRAIL',
  };
  const prompt = buildTopicsBridgePrompt(proj, 'recent_news', 'AI chips');
  assert.ok(prompt.includes("aspect_ratio ('9:16')"));
  assert.ok(prompt.includes('1080x1920'));
  assert.ok(prompt.includes('duration_seconds (180)'));
  assert.ok(prompt.includes('~450 words at 150 WPM'));
  assert.ok(prompt.includes("surface ('paper_press')"));
  assert.ok(prompt.includes('SILICON TRAIL'));
  assert.ok(prompt.includes('Category: recent_news, Focus: AI chips'));
});

test('deriveBeatLabel builds concise documentary tags without filler prefixes', () => {
  const tag1 = deriveBeatLabel('Across Penang, a quiet audit is reshaping public housing.', 1);
  assert.equal(tag1, 'PENANG QUIET AUDIT');
  const tag2 = deriveBeatLabel('In late December 1980, security airmen reported lights.', 2);
  assert.equal(tag2, 'LATE DECEMBER 1980');
  const tag3 = deriveBeatLabel('Security airmen reported strange lights near the forest in 1980.', 3);
  assert.equal(tag3, '1980 · SECURITY AIRMEN');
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


