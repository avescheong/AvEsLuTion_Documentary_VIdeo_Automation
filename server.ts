import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const TEXT_MODEL = 'gemini-4-hydrogen';
const TTS_MODEL = 'gemini-3.8-flash-lite-tts';

function getApiKey(): string | null {
  const raw = process.env.GEMINI_API_KEY?.trim();
  if (!raw || raw === 'MY_GEMINI_API_KEY') return null;
  return raw;
}

function createAiClient(): GoogleGenAI {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Add a Gemini API key in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiError(err: unknown, fallback: string): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : fallback;
  if (raw.includes('GEMINI_API_KEY')) {
    return { status: 503, message: raw };
  }
  try {
    const parsed = JSON.parse(raw);
    const code = Number(parsed?.error?.code) || 500;
    const msg = String(parsed?.error?.message || fallback);
    if (code === 503) {
      return { status: 503, message: 'Gemini is temporarily experiencing high demand. Please retry in a few seconds.' };
    }
    if (code === 429) {
      return { status: 429, message: 'Rate limit reached. Wait a few seconds and try again.' };
    }
    return { status: code >= 400 && code < 600 ? code : 500, message: msg };
  } catch {
    return { status: 500, message: raw || fallback };
  }
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : '';
      const isTransient = /503|UNAVAILABLE|429|RESOURCE_EXHAUSTED|high demand|overloaded/i.test(msg);
      if (!isTransient || attempt === maxAttempts) break;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1100));
    }
  }
  throw lastErr;
}

function extractJsonBlock(text: string): unknown {
  const trimmed = (text || '').trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fence ? fence[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const a0 = candidate.indexOf('[');
    const a1 = candidate.lastIndexOf(']');
    const o0 = candidate.indexOf('{');
    const o1 = candidate.lastIndexOf('}');
    if (a0 !== -1 && (o0 === -1 || a0 < o0) && a1 > a0) {
      return JSON.parse(candidate.slice(a0, a1 + 1));
    }
    if (o0 !== -1 && o1 > o0) {
      return JSON.parse(candidate.slice(o0, o1 + 1));
    }
    throw new Error('Model returned an unexpected response format.');
  }
}

const VALID_SURFACES = new Set([
  'map_board',
  'paper_press',
  'scrapbook_dossier',
  'chalk_case_board',
  'digital_coda',
]);

const VALID_VOICES = new Set(['Charon', 'Kore', 'Fenrir', 'Puck', 'Zephyr']);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(getApiKey()),
      textModel: TEXT_MODEL,
      ttsModel: TTS_MODEL,
    });
  });

  // Live documentary topic generation (6 recent topics + clean VO scripts)
  app.post('/api/topics', async (req, res) => {
    try {
      const category = typeof req.body?.category === 'string' ? req.body.category.trim() : 'mixed';
      const focus = typeof req.body?.focus === 'string' ? req.body.focus.trim().slice(0, 140) : '';
      const durationSeconds = Math.max(15, Math.min(1800, Number(req.body?.durationSeconds) || 90));
      const wpm = Math.max(90, Math.min(200, Number(req.body?.wpm) || 140));
      const requestedSurface =
        typeof req.body?.surface === 'string' && VALID_SURFACES.has(req.body.surface.trim().toLowerCase())
          ? req.body.surface.trim().toLowerCase()
          : 'map_board';
      const targetWords = Math.max(40, Math.round((durationSeconds / 60) * wpm));

      const ai = createAiClient();
      const useSearch = category === 'mixed' || category === 'recent_news';
      const prompt = [
        `Generate 6 compelling, recent investigative documentary video topics for category="${category}"${focus ? ` focused on "${focus}"` : ''}.`,
        'Return STRICT JSON ONLY (an array of 6 objects, no markdown commentary outside the JSON).',
        'Each object must have keys:',
        '- title: sharp documentary headline (6-12 words)',
        '- subtitle: 2-4 uppercase tagline words',
        '- category: one of "recent_news" | "malaysian_historical" | "biological_animal" | "historical" | "ufo"',
        `- surface: one of "map_board" | "paper_press" | "scrapbook_dossier" | "chalk_case_board" | "digital_coda" (prefer "${requestedSurface}" unless another clearly fits better)`,
        '- premise: 1 crisp sentence describing the documentary investigation angle.',
        `- voScript: PURE continuous spoken narration calibrated to ~${targetWords} words (${durationSeconds} seconds at ${wpm} WPM), with ZERO timestamps, ZERO beat labels, ZERO parenthetical stage directions, and ZERO markdown.`,
      ].join('\n');

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: TEXT_MODEL,
          contents: prompt,
          config: useSearch
            ? { tools: [{ googleSearch: {} }] }
            : {
                responseMimeType: 'application/json',
                responseSchema: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      subtitle: { type: Type.STRING },
                      category: { type: Type.STRING },
                      surface: { type: Type.STRING },
                      premise: { type: Type.STRING },
                      voScript: { type: Type.STRING },
                    },
                    required: ['title', 'subtitle', 'category', 'surface', 'premise', 'voScript'],
                  },
                },
              },
        }),
      );

      const rawText = response.text ?? '[]';
      const parsed = extractJsonBlock(rawText);
      const list = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as Record<string, unknown>).topics)
          ? ((parsed as Record<string, unknown>).topics as unknown[])
          : [];
      if (list.length === 0) {
        return res.status(502).json({ error: 'Gemini returned an empty topic list. Please try again.' });
      }

      const VALID_CATS = new Set([
        'recent_news',
        'malaysian_historical',
        'biological_animal',
        'historical',
        'ufo',
      ]);
      const topics = list.slice(0, 6).map((rawItem: unknown, idx: number) => {
        const item = (rawItem && typeof rawItem === 'object' ? rawItem : {}) as Record<string, unknown>;
        const rawCat = String(item.category || '').toLowerCase();
        const safeCat = VALID_CATS.has(rawCat)
          ? rawCat
          : VALID_CATS.has(category)
            ? category
            : 'recent_news';
        const rawSurf = String(item.surface || '').toLowerCase();
        const starterScript = String(item.voScript || item.starterScript || '').trim();
        return {
          id: `live-${Date.now()}-${idx + 1}`,
          title: String(item.title || `Documentary Pitch #${idx + 1}`).trim(),
          subtitle: String(item.subtitle || 'INVESTIGATION').trim().toUpperCase().slice(0, 32),
          category: safeCat,
          surface: VALID_SURFACES.has(rawSurf) ? rawSurf : requestedSurface,
          premise: String(item.premise || '').trim(),
          ...(starterScript ? { starterScript } : {}),
          source: 'live',
        };
      });

      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources = groundingChunks
        .map((chunk) => chunk.web)
        .filter((web): web is { uri: string; title?: string } => Boolean(web?.uri))
        .slice(0, 6)
        .map((web) => ({
          uri: web.uri,
          title: web.title || web.uri,
        }));

      return res.json({ topics, sources, model: TEXT_MODEL });
    } catch (err) {
      const { status, message } = formatGeminiError(err, 'Failed to generate documentary topics.');
      return res.status(status).json({ error: message });
    }
  });

  // Clean documentary voiceover script generation
  app.post('/api/script', async (req, res) => {
    try {
      const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 200) : '';
      const premise = typeof req.body?.premise === 'string' ? req.body.premise.trim().slice(0, 500) : '';
      const durationSeconds = Math.max(15, Math.min(1800, Number(req.body?.durationSeconds) || 90));
      const wpm = Math.max(90, Math.min(200, Number(req.body?.wpm) || 140));
      const aspect = typeof req.body?.aspect === 'string' ? req.body.aspect : '16:9';

      if (!title) {
        return res.status(400).json({ error: 'Please provide a documentary title before generating a script.' });
      }

      const targetWords = Math.max(40, Math.round((durationSeconds / 60) * wpm));
      const ai = createAiClient();

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: TEXT_MODEL,
          contents: [
            `Write a tight, factual documentary voiceover script for "${title}" (${aspect}, ${durationSeconds} seconds, ~${targetWords} words at ${wpm} WPM).`,
            premise ? `Angle / Premise: ${premise}` : '',
            'CRITICAL RULES:',
            '- Return PURE continuous spoken narration ONLY inside voScript.',
            '- ZERO timestamps (no [00:10]), ZERO beat labels (no BEAT 1:), ZERO parenthetical stage directions, ZERO markdown asterisks.',
            '- Write vivid, concise investigative sentences that read naturally aloud and hit close to the target word count.',
          ]
            .filter(Boolean)
            .join('\n'),
          config: {
            systemInstruction:
              'You are a senior investigative documentary scriptwriter crafting crisp, accurate spoken narration ready for voice synthesis.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                subtitle: { type: Type.STRING, description: '2-4 uppercase end-card tagline words' },
                premise: { type: Type.STRING, description: 'One concise sentence summarizing the story hook' },
                voScript: {
                  type: Type.STRING,
                  description: 'Pure spoken narration without timestamps, stage directions, or markdown',
                },
              },
              required: ['subtitle', 'premise', 'voScript'],
            },
          },
        }),
      );

      const parsed = extractJsonBlock(response.text ?? '{}') as Record<string, unknown>;
      const voScript = String(parsed.voScript || '').trim();
      if (!voScript) {
        return res.status(502).json({ error: 'Gemini returned an empty script. Please try again.' });
      }

      return res.json({
        subtitle: String(parsed.subtitle || '').trim().toUpperCase().slice(0, 40),
        premise: String(parsed.premise || premise).trim(),
        voScript,
        model: TEXT_MODEL,
      });
    } catch (err) {
      const { status, message } = formatGeminiError(err, 'Failed to generate voiceover script.');
      return res.status(status).json({ error: message });
    }
  });

  // Built-in Documentary Voiceover Synthesis (Gemini 3.8 Flash Lite TTS -> WAV)
  app.post('/api/tts', async (req, res) => {
    try {
      const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      const requestedVoice = typeof req.body?.voiceName === 'string' ? req.body.voiceName.trim() : 'Charon';
      const style =
        typeof req.body?.style === 'string' && req.body.style.trim()
          ? req.body.style.trim().slice(0, 180)
          : 'Measured, clear, authoritative investigative documentary narrator';

      if (!text) {
        return res.status(400).json({ error: 'Write or paste a narration script before generating voiceover audio.' });
      }
      if (text.length > 8000) {
        return res.status(400).json({ error: 'Script exceeds 8,000 characters for single-pass TTS synthesis.' });
      }

      const voiceName = VALID_VOICES.has(requestedVoice) ? requestedVoice : 'Charon';
      const ai = createAiClient();

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: TTS_MODEL,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text,
                  speechMetadata: { style },
                } as unknown as { text: string },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        }),
      );

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return res.status(502).json({ error: 'TTS model did not return audio data. Please try again.' });
      }

      return res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
        filename: 'vo.wav',
        voiceName,
        model: TTS_MODEL,
      });
    } catch (err) {
      const { status, message } = formatGeminiError(err, 'Failed to synthesize voiceover audio.');
      return res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AvEsLuTion Documentary Studio listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
