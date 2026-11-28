// ============================================================
// server.ts
// Express 5 Backend Gateway for CleanAir AI
// Enforces OWASP Top 10, CWE-209 safe error handling,
// SHA-256 LRU cache (100-entries), rate limiting, and server-side AI
// Per docs/DECISIONS.md ADR-003
// ============================================================

import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { insightCache, hashPayload, getCachedEntry, setCachedEntry } from './server/cache';
import {
  validateZone,
  validatePersona,
  isAllowedLanguage,
  type ValidatedZone,
} from './server/validators';
import { helmetMiddleware, corsMiddleware, aiRateLimiter, safeErrorHandler } from './server/middleware';
import { getAiRoutineInsightsWithMeta, getEmergencyAdvisoryWithMeta } from './server/aiService';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Configured Express 5 application instance for CleanAir AI API and SPA hosting.
 */
export const app = express();
const parsedPort = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;
const PORT = Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : 3001;

function resolveTrustProxyHops(): number | false {
  const raw = process.env.TRUST_PROXY_HOPS;
  if (raw) {
    const hops = parseInt(raw, 10);
    if (Number.isInteger(hops) && hops > 0 && hops <= 10) return hops;
  }
  return process.env.VERCEL ? 1 : false;
}

const trustProxyHops = resolveTrustProxyHops();
if (trustProxyHops !== false) {
  app.set('trust proxy', trustProxyHops);
}

function isPlainBody(body: unknown): body is Record<string, unknown> {
  return typeof body === 'object' && body !== null && !Array.isArray(body);
}

type ZoneParseResult =
  | { ok: true; zone: ValidatedZone; cleanLang: 'en' | 'hi' | 'ar' | 'es'; body: Record<string, unknown> }
  | { ok: false; error: string };

function parseZoneRequest(req: Request, invalidZoneMsg: string): ZoneParseResult {
  if (!isPlainBody(req.body)) {
    return { ok: false, error: 'Invalid JSON request body.' };
  }
  const { zone, language = 'en' } = req.body;
  if (!validateZone(zone)) {
    return { ok: false, error: invalidZoneMsg };
  }
  if (!isAllowedLanguage(language)) {
    return { ok: false, error: 'Unsupported language code.' };
  }
  return { ok: true, zone, cleanLang: language, body: req.body };
}

async function withAiCache<T>(
  cachePayload: Record<string, unknown>,
  compute: () => Promise<{ value: T; cacheable: boolean }>,
): Promise<T> {
  const cacheKey = hashPayload(cachePayload);
  const cached = getCachedEntry(cacheKey);
  if (cached) return cached.data as T;

  const { value, cacheable } = await compute();
  if (cacheable) {
    setCachedEntry(cacheKey, value);
  }
  return value;
}

// 1. Defensive Middleware Chain
app.use(helmetMiddleware);
app.use(corsMiddleware);
app.use(express.json({ limit: '15kb' }));

// 2. Health Endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    uptime: Math.round(process.uptime()),
    timestamp: Date.now(),
    cacheEntries: insightCache.size,
  });
});

// 3. Routine Insights Endpoint
app.post('/api/routine-insights', aiRateLimiter, async (req: Request, res: Response) => {
  const parsed = parseZoneRequest(req, 'Invalid zone telemetry payload or out-of-range values.');
  if (!parsed.ok) {
    return res.status(400).json({ error: parsed.error });
  }
  const { persona } = parsed.body;
  if (!validatePersona(persona)) {
    return res.status(400).json({ error: 'Invalid persona profile payload.' });
  }

  const { zone, cleanLang } = parsed;
  const cacheKeyPayload = {
    type: 'routine',
    personaId: persona.id,
    personaName: persona.name,
    subCategory: persona.subCategory,
    sensitivityLevel: persona.sensitivityLevel,
    preferredStartHour: persona.preferredStartHour,
    preferredEndHour: persona.preferredEndHour,
    zoneId: zone.zoneId,
    zoneName: zone.zoneName,
    aqi: zone.aqi,
    pm25: zone.pm25,
    pm10: zone.pm10,
    no2: zone.no2,
    temperatureC: zone.temperatureC,
    windSpeedKmh: zone.windSpeedKmh,
    inversionRisk: zone.inversionRisk,
    cleanLang,
  };

  const result = await withAiCache(cacheKeyPayload, async () => {
    const generated = await getAiRoutineInsightsWithMeta(persona, zone, cleanLang);
    return { value: generated.data, cacheable: generated.isAiGenerated };
  });
  return res.status(200).json(result);
});

// 4. Emergency Advisory Endpoint
app.post('/api/emergency-advisory', aiRateLimiter, async (req: Request, res: Response) => {
  const parsed = parseZoneRequest(req, 'Invalid zone telemetry payload.');
  if (!parsed.ok) {
    return res.status(400).json({ error: parsed.error });
  }

  const { zone, cleanLang } = parsed;
  const cacheKeyPayload = {
    type: 'advisory',
    zoneId: zone.zoneId,
    zoneName: zone.zoneName,
    aqi: zone.aqi,
    pm25: zone.pm25,
    inversionRisk: zone.inversionRisk,
    cleanLang,
  };

  const advisory = await withAiCache(cacheKeyPayload, async () => {
    const generated = await getEmergencyAdvisoryWithMeta(zone, cleanLang);
    return { value: generated.advisory, cacheable: generated.isAiGenerated };
  });
  return res.status(200).json({ advisory });
});

// Reject unknown API endpoints with JSON 404 before SPA fallback
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

// 5. Static Assets & Express 5 Named Splat Fallback
const distPath = path.join(__dirname, 'dist');
app.use(express.static(distPath));

app.get('*splat', (_req: Request, res: Response) => {
  res.sendFile(path.join(distPath, 'index.html'), (err) => {
    if (err) {
      res.status(200).send('CleanAir AI Backend Running. Build frontend with `npm run build` to serve SPA.');
    }
  });
});

// 6. Safe Error Handler
app.use(safeErrorHandler);

// 7. Server Listener
if (process.env.NODE_ENV !== 'test' && !process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`[CleanAir AI] Backend listening on port ${PORT}`);
  });
}

export { insightCache, hashPayload, aiRateLimiter };
