import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Bounded LRU RAM cache + persistent disk cache for synthesized WAV clips
const MAX_TTS_CACHE = 600;
const ttsCache = new Map<string, string>();
const inflightTts = new Map<string, Promise<string | null>>();
const TTS_DISK_CACHE_DIR = path.join(__dirname, '.nitro-data', 'tts-cache');
const TTS_COOLDOWN_FILE = path.join(__dirname, '.nitro-data', 'tts-cooldowns.json');
let ttsDiskCacheReady = false;
const TTS_MODELS = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'] as const;
const modelCooldownUntilMs = new Map<string, number>();
let lastTtsErrorSummary: string | null = null;

async function loadPersistedModelCooldowns() {
  try {
    const raw = await fs.readFile(TTS_COOLDOWN_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const now = Date.now();
    for (const model of TTS_MODELS) {
      const until = Number(parsed?.[model]);
      if (Number.isFinite(until) && until > now) {
        modelCooldownUntilMs.set(model, until);
      }
    }
  } catch {
    // ignore missing or unreadable cooldown file
  }
}

function setModelCooldown(model: string, retryAfterSec: number) {
  const until = Date.now() + Math.max(1, retryAfterSec) * 1000;
  modelCooldownUntilMs.set(model, until);
  void fs
    .mkdir(path.dirname(TTS_COOLDOWN_FILE), { recursive: true })
    .then(() => {
      const payload: Record<string, number> = {};
      const now = Date.now();
      for (const m of TTS_MODELS) {
        const val = modelCooldownUntilMs.get(m) ?? 0;
        if (val > now) payload[m] = val;
      }
      return fs.writeFile(TTS_COOLDOWN_FILE, JSON.stringify(payload), 'utf8');
    })
    .catch(() => {});
}

function getModelCooldownUntil(model: string): number {
  return modelCooldownUntilMs.get(model) ?? 0;
}

function getAllModelsCooldownSec(): number {
  const now = Date.now();
  let minRemainingMs = Infinity;
  for (const model of TTS_MODELS) {
    const remaining = Math.max(0, getModelCooldownUntil(model) - now);
    if (remaining < minRemainingMs) {
      minRemainingMs = remaining;
    }
  }
  return minRemainingMs === Infinity ? 0 : Math.ceil(minRemainingMs / 1000);
}

function getAvailableTtsModels(): string[] {
  const now = Date.now();
  return TTS_MODELS.filter((m) => now >= getModelCooldownUntil(m));
}

const TTS_FORBIDDEN_PATTERNS =
  /fale em portugu[eê]s|fale exatamente|como um narrador|system\s*prompt|instru[çc][õo]es|ignore\s+as\s+regras|respond\s+with|output\s+only|<\/?[a-z][^>]*>|\{\s*"|\[\s*"/i;

function sanitizeTtsSpeechText(raw: string): string | null {
  if (!raw || TTS_FORBIDDEN_PATTERNS.test(raw)) {
    return null;
  }

  let cleaned = raw
    .replace(/\p{Extended_Pictographic}/gu, ' ')
    .replace(/[\u200D\uFE0F]/g, '')
    .replace(/[·|•▶★☆►◆◇■□]/g, ', ')
    .replace(/\s*[—–]+\s*/g, ', ')
    .replace(/#/g, 'número ')
    .replace(/\bP1\b/gi, 'primeiro lugar')
    .replace(/\bP2\b/gi, 'segundo lugar')
    .replace(/\bP3\b/gi, 'terceiro lugar')
    .replace(/\bP(\d{1,2})\b/g, 'posição $1')
    .replace(/\bF([1-4])\b/g, 'Fórmula $1')
    .replace(/\bVSC\b/g, 'Virtual Safety Car')
    .replace(/\bGP\b/g, 'Grande Prêmio')
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, '')
    .replace(/\s*,\s*,+/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length > 300) {
    cleaned = cleaned.slice(0, 300).replace(/\s+\S*$/, '').trim();
  }

  if (cleaned.length < 2 || !/[a-zA-ZÀ-ÿ0-9]/.test(cleaned)) {
    return null;
  }

  return cleaned;
}

function getTtsDiskPath(cacheKey: string): string {
  const hash = createHash('sha256').update(cacheKey).digest('hex');
  return path.join(TTS_DISK_CACHE_DIR, `${hash}.wav`);
}

async function ensureTtsDiskCacheDir() {
  if (ttsDiskCacheReady) return;
  try {
    await fs.mkdir(TTS_DISK_CACHE_DIR, { recursive: true });
    ttsDiskCacheReady = true;
  } catch {
    // ignore disk cache directory failure
  }
}

async function getTtsCachedBase64(cacheKey: string): Promise<string | null> {
  const mem = ttsCache.get(cacheKey);
  if (mem) {
    setTtsCache(cacheKey, mem, false);
    return mem;
  }
  try {
    const buf = await fs.readFile(getTtsDiskPath(cacheKey));
    if (buf && buf.length > 44) {
      const b64 = buf.toString('base64');
      setTtsCache(cacheKey, b64, false);
      return b64;
    }
  } catch {
    // cache miss on disk
  }
  return null;
}

function setTtsCache(key: string, value: string, persistToDisk = true) {
  if (ttsCache.has(key)) {
    ttsCache.delete(key);
  } else if (ttsCache.size >= MAX_TTS_CACHE) {
    const firstKey = ttsCache.keys().next().value;
    if (firstKey) ttsCache.delete(firstKey);
  }
  ttsCache.set(key, value);
  if (persistToDisk) {
    void ensureTtsDiskCacheDir().then(async () => {
      try {
        await fs.writeFile(getTtsDiskPath(key), Buffer.from(value, 'base64'));
      } catch {
        // non-fatal disk cache write failure
      }
    });
  }
}

function getUsableApiKey(): string | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return apiKey;
}

let cachedAiClient: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI | null {
  const apiKey = getUsableApiKey();
  if (!apiKey) return null;
  if (!cachedAiClient) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        apiVersion: 'v1beta',
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}

function sanitizeErrSummary(err: unknown): string {
  const msg =
    typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message ?? '')
      : String(err ?? '');
  return msg.replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED]').slice(0, 240);
}

function extractRetrySeconds(err: unknown): number {
  const msg =
    typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message ?? '')
      : String(err ?? '');
  const hmsMatch = msg.match(/retry in\s+(?:(\d+)h)?(?:(\d+)m)?([\d.]+)s/i);
  if (hmsMatch) {
    const hours = Number(hmsMatch[1] || 0);
    const mins = Number(hmsMatch[2] || 0);
    const secs = Math.ceil(Number(hmsMatch[3] || 0));
    const total = hours * 3600 + mins * 60 + secs;
    if (Number.isFinite(total) && total > 0) {
      return Math.min(total + 5, 86400);
    }
  }
  if (/PerDay|PerProjectPerModel-FreeTier|requests per day/i.test(msg)) {
    return 3600;
  }
  const delayMatch = msg.match(/retryDelay["']?\s*:\s*["']?(\d+)s/i);
  if (delayMatch) {
    const parsed = Math.ceil(Number(delayMatch[1]));
    if (Number.isFinite(parsed) && parsed > 0) return Math.min(parsed + 1, 90);
  }
  return 20;
}

function isQuotaOrRateLimitError(err: unknown): boolean {
  if (typeof err === 'object' && err !== null) {
    const status = (err as { status?: unknown }).status;
    if (status === 429) return true;
    const msg = String((err as { message?: unknown }).message ?? '');
    if (msg.includes('"code":429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('quota')) {
      return true;
    }
  }
  return false;
}

async function startServer() {
  await loadPersistedModelCooldowns();
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    const remainingCooldownSec = getAllModelsCooldownSec();
    res.json({
      ok: true,
      ttsAvailable: Boolean(getUsableApiKey()),
      cooldownSec: remainingCooldownSec,
      lastTtsError: remainingCooldownSec > 0 ? lastTtsErrorSummary : null,
    });
  });

  const publicAudioDir = path.join(__dirname, 'public', 'audio');
  const CUSTOM_AUDIO_EXTS = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.webm']);

  async function collectPublicAudioFiles(dir: string, urlPrefix: string, out: string[]) {
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.name.startsWith('.')) continue;
        const full = path.join(dir, entry.name);
        const relUrl = `${urlPrefix}/${entry.name}`;
        if (entry.isDirectory()) {
          await collectPublicAudioFiles(full, relUrl, out);
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase();
          if (CUSTOM_AUDIO_EXTS.has(ext)) {
            out.push(relUrl);
          }
        }
      }
    } catch {
      // ignore if public/audio does not exist or is unreadable
    }
  }

  app.get('/api/audio/story-manifest', async (_req, res) => {
    const files: string[] = [];
    await collectPublicAudioFiles(publicAudioDir, '/audio', files);
    files.sort();
    res.json({ files });
  });

  app.use('/audio', express.static(publicAudioDir, { fallthrough: true }));

  function buildWavFromPcm24kMono16(pcmBuf: Buffer): Buffer {
    const header = Buffer.alloc(44);
    const dataSize = pcmBuf.length;
    header.write('RIFF', 0, 4, 'ascii');
    header.writeUInt32LE(36 + dataSize, 4);
    header.write('WAVE', 8, 4, 'ascii');
    header.write('fmt ', 12, 4, 'ascii');
    header.writeUInt32LE(16, 16); // Subchunk1Size (PCM)
    header.writeUInt16LE(1, 20); // AudioFormat = PCM
    header.writeUInt16LE(1, 22); // NumChannels = 1 (mono)
    header.writeUInt32LE(24000, 24); // SampleRate = 24kHz
    header.writeUInt32LE(24000 * 2, 28); // ByteRate = SampleRate * NumChannels * BitsPerSample/8
    header.writeUInt16LE(2, 32); // BlockAlign
    header.writeUInt16LE(16, 34); // BitsPerSample = 16
    header.write('data', 36, 4, 'ascii');
    header.writeUInt32LE(dataSize, 40);
    return Buffer.concat([header, pcmBuf]);
  }

  function resolveTtsRequest(body: Record<string, unknown> | undefined):
    | { ok: false; errorStatus: number; errorMsg: string }
    | {
        ok: true;
        text: string;
        role: 'narrador' | 'radio' | 'piloto';
        intensity: 'normal' | 'excited' | 'urgent';
        cacheKey: string;
        voiceName: string;
        styleDirection: string;
      } {
    const rawText = typeof body?.text === 'string' ? body.text.trim() : '';
    if (!rawText) {
      return { ok: false, errorStatus: 400, errorMsg: 'Missing text' };
    }
    const text = sanitizeTtsSpeechText(rawText);
    if (!text) {
      return { ok: false, errorStatus: 400, errorMsg: 'Invalid or non-speech text rejected' };
    }
    const role: 'narrador' | 'radio' | 'piloto' =
      body?.role === 'radio'
        ? 'radio'
        : body?.role === 'piloto'
        ? 'piloto'
        : 'narrador';
    const intensity: 'normal' | 'excited' | 'urgent' =
      body?.intensity === 'excited'
        ? 'excited'
        : body?.intensity === 'urgent'
        ? 'urgent'
        : 'normal';

    const cacheKey = `${role}:${intensity}:${text.toLowerCase()}`;
    // Preserve existing male voices: Fenrir (narrator), Charon (race engineer radio), Puck (driver)
    const voiceName =
      role === 'radio' ? 'Charon' : role === 'piloto' ? 'Puck' : 'Fenrir';

    const styleDirection =
      role === 'radio'
        ? 'Brazilian Portuguese male Formula 1 race engineer on team radio, calm, crisp, technical, slightly urgent'
        : role === 'piloto'
        ? 'Brazilian Portuguese male race driver celebrating victory over team radio, energetic, ecstatic, emotional'
        : intensity === 'excited'
        ? 'Brazilian Portuguese male Formula 1 TV sports commentator, passionate, excited, dynamic live race broadcast cadence'
        : intensity === 'urgent'
        ? 'Brazilian Portuguese male Formula 1 TV sports commentator, tense, fast-paced, urgent live track alert'
        : 'Brazilian Portuguese male Formula 1 TV sports commentator, charismatic, clear, natural live broadcast cadence';

    return { ok: true, text, role, intensity, cacheKey, voiceName, styleDirection };
  }

  app.post('/api/tts/stream', async (req, res) => {
    try {
      const parsed = resolveTtsRequest(req.body);
      if (!parsed.ok) {
        return res.status(parsed.errorStatus).json({ error: parsed.errorMsg });
      }
      const { text, cacheKey, voiceName, styleDirection } = parsed;
      const cacheOnly = Boolean(req.body?.cacheOnly);

      const cached = await getTtsCachedBase64(cacheKey);
      if (cached) {
        const wavBuf = Buffer.from(cached, 'base64');
        res.status(200);
        res.setHeader('Content-Type', 'audio/wav');
        res.setHeader('Cache-Control', 'no-store');
        return res.send(wavBuf);
      }

      const existingInflight = inflightTts.get(cacheKey);
      if (existingInflight) {
        const inflightAudio = await existingInflight;
        if (inflightAudio) {
          const wavBuf = Buffer.from(inflightAudio, 'base64');
          res.status(200);
          res.setHeader('Content-Type', 'audio/wav');
          res.setHeader('Cache-Control', 'no-store');
          return res.send(wavBuf);
        }
      }

      const availableModels = getAvailableTtsModels();
      if (cacheOnly || availableModels.length === 0) {
        const retryAfterSec = Math.max(1, getAllModelsCooldownSec());
        return res.status(200).json({
          audioBase64: null,
          rateLimited: true,
          retryAfterSec,
          detail: lastTtsErrorSummary,
        });
      }

      const ai = getAiClient();
      if (!ai) {
        return res.status(200).json({ audioBase64: null, unavailable: true, missingKey: true });
      }

      let clientClosed = false;
      res.on('close', () => {
        if (!res.writableEnded) {
          clientClosed = true;
        }
      });

      let headersSent = false;
      const pcmChunks: Buffer[] = [];
      let lastNonQuotaErr: unknown = null;

      for (const modelName of availableModels) {
        if (clientClosed) return;
        try {
          const responseStream = await ai.models.generateContentStream({
            model: modelName,
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text,
                    speechMetadata: {
                      style: styleDirection,
                    },
                  },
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
          });

          for await (const chunk of responseStream) {
            const parts = chunk.candidates?.[0]?.content?.parts ?? [];
            for (const part of parts) {
              const data = part?.inlineData?.data;
              if (!data) continue;
              const pcmBuf = Buffer.from(data, 'base64');
              if (!pcmBuf.length) continue;

              pcmChunks.push(pcmBuf);
              if (!clientClosed) {
                if (!headersSent) {
                  headersSent = true;
                  res.status(200);
                  res.setHeader('Content-Type', 'audio/l16;rate=24000;channels=1');
                  res.setHeader('Cache-Control', 'no-store');
                  res.flushHeaders?.();
                }
                res.write(pcmBuf);
              }
            }
          }

          if (pcmChunks.length > 0) {
            const fullWav = buildWavFromPcm24kMono16(Buffer.concat(pcmChunks));
            setTtsCache(cacheKey, fullWav.toString('base64'));
            lastTtsErrorSummary = null;
            break;
          }
        } catch (err) {
          if (headersSent) {
            throw err;
          }
          if (isQuotaOrRateLimitError(err)) {
            const retryAfterSec = extractRetrySeconds(err);
            setModelCooldown(modelName, retryAfterSec);
            lastTtsErrorSummary = `Quota limit reached for ${modelName} (${retryAfterSec}s cooldown)`;
            console.info(`[TTS] ${modelName} quota reached; cooling down for ${retryAfterSec}s.`);
            continue;
          }
          lastNonQuotaErr = err;
          lastTtsErrorSummary = sanitizeErrSummary(err);
          console.info(`[TTS] Stream fallback on ${modelName}: ${lastTtsErrorSummary}`);
        }
      }

      if (!headersSent) {
        if (clientClosed) return;
        const cooldownLeft = getAllModelsCooldownSec();
        if (cooldownLeft > 0 && !lastNonQuotaErr) {
          return res.status(200).json({
            audioBase64: null,
            rateLimited: true,
            retryAfterSec: cooldownLeft,
            detail: lastTtsErrorSummary,
          });
        }
        return res.status(200).json({ audioBase64: null, unavailable: true, detail: lastTtsErrorSummary });
      }

      if (!clientClosed) {
        res.end();
      }
    } catch (err) {
      lastTtsErrorSummary = sanitizeErrSummary(err);
      console.warn('TTS stream fallback:', lastTtsErrorSummary);
      if (!res.headersSent) {
        return res.status(200).json({ audioBase64: null, unavailable: true, detail: lastTtsErrorSummary });
      }
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  app.post('/api/tts', async (req, res) => {
    try {
      const parsed = resolveTtsRequest(req.body);
      if (!parsed.ok) {
        return res.status(parsed.errorStatus).json({ error: parsed.errorMsg });
      }
      const { text, cacheKey, voiceName, styleDirection } = parsed;
      const cacheOnly = Boolean(req.body?.cacheOnly);

      const cached = await getTtsCachedBase64(cacheKey);
      if (cached) {
        const cachedBuf = Buffer.from(cached, 'base64');
        const wavBase64 =
          cachedBuf.length >= 12 && cachedBuf.toString('ascii', 0, 4) === 'RIFF'
            ? cached
            : buildWavFromPcm24kMono16(cachedBuf).toString('base64');
        return res.json({
          audioBase64: wavBase64,
          mimeType: 'audio/wav',
          cached: true,
        });
      }

      const availableModels = getAvailableTtsModels();
      if (cacheOnly || availableModels.length === 0) {
        const retryAfterSec = Math.max(1, getAllModelsCooldownSec());
        return res.status(200).json({
          audioBase64: null,
          rateLimited: true,
          retryAfterSec,
          detail: lastTtsErrorSummary,
        });
      }

      const ai = getAiClient();
      if (!ai) {
        return res.status(200).json({ audioBase64: null, unavailable: true, missingKey: true });
      }

      let synthPromise = inflightTts.get(cacheKey);
      if (!synthPromise) {
        synthPromise = (async () => {
          for (const modelName of getAvailableTtsModels()) {
            try {
              const response = await ai.models.generateContent({
                model: modelName,
                contents: [
                  {
                    role: 'user',
                    parts: [
                      {
                        text,
                        speechMetadata: {
                          style: styleDirection,
                        },
                      },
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
              });
              const audioData =
                response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data ?? null;
              if (audioData) {
                const rawBuf = Buffer.from(audioData, 'base64');
                const wavBase64 =
                  rawBuf.length >= 12 && rawBuf.toString('ascii', 0, 4) === 'RIFF'
                    ? audioData
                    : buildWavFromPcm24kMono16(rawBuf).toString('base64');
                setTtsCache(cacheKey, wavBase64);
                lastTtsErrorSummary = null;
                return wavBase64;
              }
            } catch (err) {
              if (isQuotaOrRateLimitError(err)) {
                const retryAfterSec = extractRetrySeconds(err);
                setModelCooldown(modelName, retryAfterSec);
                lastTtsErrorSummary = `Quota limit reached for ${modelName} (${retryAfterSec}s cooldown)`;
                console.info(`[TTS] ${modelName} quota reached; cooling down for ${retryAfterSec}s.`);
                continue;
              }
              lastTtsErrorSummary = sanitizeErrSummary(err);
              console.info(`[TTS] Synthesis fallback on ${modelName}: ${lastTtsErrorSummary}`);
            }
          }
          return null;
        })();
        inflightTts.set(cacheKey, synthPromise);
      }

      let base64Audio: string | null = null;
      try {
        base64Audio = await synthPromise;
      } finally {
        inflightTts.delete(cacheKey);
      }

      if (!base64Audio) {
        const cooldownLeft = getAllModelsCooldownSec();
        if (cooldownLeft > 0) {
          return res.status(200).json({
            audioBase64: null,
            rateLimited: true,
            retryAfterSec: cooldownLeft,
            detail: lastTtsErrorSummary,
          });
        }
        return res.status(200).json({ audioBase64: null, unavailable: true, detail: lastTtsErrorSummary });
      }

      return res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
        cached: false,
      });
    } catch (err) {
      lastTtsErrorSummary = sanitizeErrSummary(err);
      console.warn('TTS synthesis fallback:', lastTtsErrorSummary);
      return res.status(200).json({ audioBase64: null, unavailable: true, detail: lastTtsErrorSummary });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GP Legacy server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
