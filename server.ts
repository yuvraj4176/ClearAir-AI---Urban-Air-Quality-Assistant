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
import { validateZone, validatePersona, sanitizeText, type ValidatedZone } from './server/validators';
import { helmetMiddleware, corsMiddleware, aiRateLimiter, safeErrorHandler } from './server/middleware';
import { getAiRoutineInsights, getEmergencyAdvisoryText } from './server/aiService';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Configured Express 5 application instance for CleanAir AI API and SPA hosting.
 */
export const app = express();
const parsedPort = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;
const PORT = Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : 3001;

function parseZoneRequest(req: Request): { zone: ValidatedZone; cleanLang: string } | null {
  const { zone, language = 'en' } = req.body;
  if (!validateZone(zone)) return null;
  return { zone, cleanLang: sanitizeText(language, 10) || 'en' };
}

async function withZoneCache(cachePayload: Record<string, unknown>, compute: () => Promise<unknown>): Promise<unknown> {
  const cacheKey = hashPayload(cachePayload);
  const cached = getCachedEntry(cacheKey);
  if (cached) return cached.data;

  const result = await compute();
  setCachedEntry(cacheKey, result);
  return result;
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
  const parsed = parseZoneRequest(req);
  if (!parsed) {
    return res.status(400).json({ error: 'Invalid zone telemetry payload or out-of-range values.' });
  }
  const { persona } = req.body;
  if (!validatePersona(persona)) {
    return res.status(400).json({ error: 'Invalid persona profile payload.' });
  }

  const { zone, cleanLang } = parsed;
  const result = await withZoneCache(
    {
      personaId: persona.id,
      sensitivityLevel: persona.sensitivityLevel,
      zoneId: zone.zoneId,
      aqi: zone.aqi,
      pm25: zone.pm25,
      no2: zone.no2,
      temperatureC: zone.temperatureC,
      windSpeedKmh: zone.windSpeedKmh,
      inversionRisk: zone.inversionRisk,
      cleanLang,
    },
    () => getAiRoutineInsights(persona, zone, cleanLang),
  );
  return res.status(200).json(result);
});

// 4. Emergency Advisory Endpoint
app.post('/api/emergency-advisory', aiRateLimiter, async (req: Request, res: Response) => {
  const parsed = parseZoneRequest(req);
  if (!parsed) {
    return res.status(400).json({ error: 'Invalid zone telemetry payload.' });
  }

  const { zone, cleanLang } = parsed;
  const advisory = await withZoneCache(
    {
      type: 'advisory',
      zoneId: zone.zoneId,
      aqi: zone.aqi,
      pm25: zone.pm25,
      inversionRisk: zone.inversionRisk,
      cleanLang,
    },
    () => getEmergencyAdvisoryText(zone, cleanLang),
  );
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
