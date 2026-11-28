// server.ts
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

// server/cache.ts
import { createHash } from "crypto";
var insightCache = /* @__PURE__ */ new Map();
var MAX_CACHE_ENTRIES = 100;
function hashPayload(obj) {
  return createHash("sha256").update(JSON.stringify(obj)).digest("hex").slice(0, 16);
}
function pruneCache(maxEntries = MAX_CACHE_ENTRIES) {
  while (insightCache.size >= maxEntries) {
    const firstKey = insightCache.keys().next().value;
    if (firstKey === void 0) break;
    insightCache.delete(firstKey);
  }
}
function getCachedEntry(key) {
  const entry = insightCache.get(key);
  if (!entry) return void 0;
  insightCache.delete(key);
  insightCache.set(key, entry);
  return entry;
}
function setCachedEntry(key, data, maxEntries = MAX_CACHE_ENTRIES) {
  if (insightCache.has(key)) {
    insightCache.delete(key);
  }
  pruneCache(maxEntries);
  insightCache.set(key, { data, cachedAt: Date.now() });
}

// server/validators.ts
var CONTROL_CHAR_PATTERN = new RegExp(
  `[${String.fromCharCode(0)}-${String.fromCharCode(31)}]`,
  "g"
);
function isFiniteNumber(v) {
  return typeof v === "number" && Number.isFinite(v);
}
function isRecord(v) {
  return typeof v === "object" && v !== null;
}
function isNonEmptyString(v, maxLen) {
  if (typeof v !== "string" || v.trim().length === 0) return false;
  return maxLen === void 0 || v.length <= maxLen;
}
function isNumberInRange(v, min, max) {
  return isFiniteNumber(v) && v >= min && v <= max;
}
function sanitizeText(text, maxLen = 2e3) {
  if (typeof text !== "string") return "";
  return text.replace(CONTROL_CHAR_PATTERN, "").trim().slice(0, maxLen);
}
function sanitizePromptField(text, maxLen = 100) {
  if (typeof text !== "string") return "";
  const normalized = text.replace(/[\r\n\t`"{}]+/g, " ");
  return sanitizeText(normalized, maxLen).replace(/\s+/g, " ").trim();
}
function hasValidZoneNumbers(obj) {
  return isNumberInRange(obj.aqi, 0, 2e3) && isNumberInRange(obj.pm25, 0, 2e3) && isNumberInRange(obj.pm10, 0, 2e3) && isNumberInRange(obj.no2, 0, 1e3) && isNumberInRange(obj.temperatureC, -50, 60) && isNumberInRange(obj.windSpeedKmh, 0, 250);
}
function validateZone(z) {
  if (!isRecord(z)) return false;
  if (!isNonEmptyString(z.zoneId, 50) || !isNonEmptyString(z.zoneName, 100)) return false;
  if (typeof z.inversionRisk !== "boolean") return false;
  return hasValidZoneNumbers(z);
}
var ALLOWED_SENSITIVITIES = /* @__PURE__ */ new Set(["high", "moderate", "low"]);
function hasValidPersonaStrings(obj) {
  return isNonEmptyString(obj.id, 50) && isNonEmptyString(obj.name, 100) && isNonEmptyString(obj.subCategory, 50);
}
function validatePersona(p) {
  if (!isRecord(p) || !hasValidPersonaStrings(p)) return false;
  if (typeof p.sensitivityLevel !== "string" || !ALLOWED_SENSITIVITIES.has(p.sensitivityLevel)) {
    return false;
  }
  return isNumberInRange(p.preferredStartHour, 0, 23) && isNumberInRange(p.preferredEndHour, 0, 23);
}
var ALLOWED_RECOMMENDATIONS = /* @__PURE__ */ new Set([
  "safe-outdoor",
  "moderate-caution",
  "indoor-only",
  "mask-required"
]);
var ALLOWED_INVERSIONS = /* @__PURE__ */ new Set(["low", "moderate", "high"]);
function validateOptimalWindow(win) {
  if (!isRecord(win)) return false;
  return isNumberInRange(win.startHour, 0, 23) && isNumberInRange(win.endHour, 0, 23) && typeof win.rationale === "string";
}
function hasValidSlotEnums(slot) {
  return typeof slot.recommendation === "string" && ALLOWED_RECOMMENDATIONS.has(slot.recommendation) && typeof slot.inversionLikelihood === "string" && ALLOWED_INVERSIONS.has(slot.inversionLikelihood);
}
function validateScheduleSlot(slot) {
  if (!isRecord(slot)) return false;
  const hasStrings = [slot.timeLabel, slot.activity, slot.healthImpactNotes].every(
    (v) => typeof v === "string"
  );
  if (!hasStrings) return false;
  if (!isFiniteNumber(slot.hour) || !isFiniteNumber(slot.predictedAQI) || slot.predictedAQI < 0) {
    return false;
  }
  return hasValidSlotEnums(slot);
}
function hasValidPlanMetrics(plan) {
  return isNonEmptyString(plan.persona) && isFiniteNumber(plan.totalExposureScore) && plan.totalExposureScore >= 0 && isFiniteNumber(plan.carbonOffsetKg) && plan.carbonOffsetKg >= 0;
}
function validateRoutinePlan(plan) {
  if (!isRecord(plan) || !hasValidPlanMetrics(plan)) return false;
  if (!validateOptimalWindow(plan.optimalOutdoorWindow)) return false;
  if (!Array.isArray(plan.hourlySchedule) || plan.hourlySchedule.length === 0) return false;
  return plan.hourlySchedule.every(validateScheduleSlot) && Array.isArray(plan.generalAdvice);
}

// server/middleware.ts
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
var ALLOWED_ORIGINS = /* @__PURE__ */ new Set([
  "http://localhost:5173",
  "http://localhost:3001",
  "http://localhost:4173",
  "https://cleanair.web.app",
  "https://cleanair.firebaseapp.com",
  "https://urban-air-quality-assist-d2a64.web.app",
  "https://urban-air-quality-assist-d2a64.firebaseapp.com",
  ...process.env.ALLOWED_ORIGIN ? [process.env.ALLOWED_ORIGIN] : []
]);
function isLocalhostOrigin(origin) {
  try {
    const parsed = new URL(origin);
    return parsed.protocol === "http:" && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
  } catch {
    return false;
  }
}
function isAllowedOrigin(origin) {
  if (ALLOWED_ORIGINS.has(origin)) return true;
  const vercelOrigins = [process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL].filter(Boolean).map((host) => `https://${host}`);
  if (vercelOrigins.includes(origin)) return true;
  return isLocalhostOrigin(origin);
}
var helmetMiddleware = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'", "https://*.googleapis.com", "http://localhost:*"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: process.env.NODE_ENV === "production" && process.env.ENABLE_HTTPS_UPGRADE === "true" ? [] : null
    }
  },
  referrerPolicy: { policy: "strict-origin-when-cross-origin" }
});
var corsMiddleware = cors({
  origin: (origin, callback) => {
    if (!origin || isAllowedOrigin(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`CORS policy violation: ${origin}`), false);
  },
  methods: ["GET", "POST"],
  allowedHeaders: ["Content-Type"],
  credentials: false
});
var aiRateLimiter = rateLimit({
  windowMs: 60 * 1e3,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again in a minute." }
});
function safeErrorHandler(err, _req, res, _next) {
  if (err instanceof Error && err.message.startsWith("CORS policy violation:")) {
    res.status(403).json({ error: "Forbidden: Cross-origin request blocked" });
    return;
  }
  console.error("[SECURITY AUDIT] Internal Server Error:", err);
  res.status(500).json({ error: "Internal Server Error" });
}

// server/aiService.ts
import { GoogleGenerativeAI } from "@google/generative-ai";
var AI_TIMEOUT_MS = 8e3;
var geminiApiKey = process.env.NODE_ENV === "test" ? "" : process.env.GEMINI_API_KEY || "";
var aiClient = geminiApiKey ? new GoogleGenerativeAI(geminiApiKey) : null;
async function generateWithTimeout(prompt) {
  if (!aiClient) throw new Error("Gemini client unavailable");
  const model = aiClient.getGenerativeModel({ model: "gemini-3.1-flash-lite" });
  let timeoutId;
  try {
    const timeoutPromise = new Promise((_resolve, reject) => {
      timeoutId = setTimeout(() => reject(new Error("Gemini API request timed out")), AI_TIMEOUT_MS);
    });
    const result = await Promise.race([model.generateContent(prompt), timeoutPromise]);
    return result.response.text();
  } finally {
    if (timeoutId !== void 0) clearTimeout(timeoutId);
  }
}
function computeSafeWindow(zone) {
  return {
    startHour: zone.inversionRisk ? 13 : 11,
    endHour: zone.inversionRisk ? 16 : 17
  };
}
var PHASE_AQI_MULTIPLIER = {
  "morning-inversion": 1.15,
  "midday-safe": 0.7,
  evening: 1,
  default: 1
};
var PHASE_INVERSION = {
  "morning-inversion": "high",
  "midday-safe": "low",
  evening: "moderate",
  default: "moderate"
};
function classifySlotPhase(hour, zone, safeWindow) {
  if (hour >= 7 && hour <= 10 && zone.inversionRisk) return "morning-inversion";
  if (hour >= safeWindow.startHour && hour <= safeWindow.endHour) return "midday-safe";
  if (hour >= 17) return "evening";
  return "default";
}
function resolveSlotGuidance(phase, aqi, isHighRisk) {
  if (phase === "morning-inversion") {
    return {
      recommendation: "indoor-only",
      activity: "High-efficiency indoor routine (HEPA active)",
      healthNote: `Severe morning inversion: AQI ${aqi}. Alveolar lung irritation risk. Avoid door openings.`
    };
  }
  if (phase === "midday-safe" && aqi < 200) {
    return {
      recommendation: isHighRisk ? "moderate-caution" : "safe-outdoor",
      activity: isHighRisk ? "Gentle outdoor walk with N95" : "Safe outdoor errands / travel window",
      healthNote: "Solar radiation has broken thermal boundary layer. Optimum daily air dispersion."
    };
  }
  if (phase === "evening") {
    return {
      recommendation: isHighRisk ? "indoor-only" : "mask-required",
      activity: "Evening indoor recreation & meal preparation",
      healthNote: "Evening traffic peak and settling cold air elevate surface PM2.5."
    };
  }
  return {
    recommendation: "moderate-caution",
    activity: "Indoor productive work / rest",
    healthNote: "Maintain HEPA filtration and seal drafts."
  };
}
function buildSingleSlot(hour, zone, isHighRisk, safeWindow) {
  const phase = classifySlotPhase(hour, zone, safeWindow);
  const { recommendation, activity, healthNote } = resolveSlotGuidance(phase, zone.aqi, isHighRisk);
  return {
    hour,
    timeLabel: `${hour.toString().padStart(2, "0")}:00`,
    activity,
    recommendation,
    predictedAQI: Math.max(30, Math.round(zone.aqi * PHASE_AQI_MULTIPLIER[phase])),
    smogDispersionFactor: phase === "midday-safe" ? 0.85 : 0.35,
    inversionLikelihood: PHASE_INVERSION[phase],
    healthImpactNotes: healthNote,
    environmentalOffsetNotes: "Shifted travel to public electric transit, avoiding 1.8 kg CO2."
  };
}
function buildHourlySlots(persona, zone) {
  const isHighRisk = persona.sensitivityLevel === "high" || zone.aqi > 150;
  const safeWindow = computeSafeWindow(zone);
  return [7, 8, 9, 12, 14, 17, 19, 21].map((h) => buildSingleSlot(h, zone, isHighRisk, safeWindow));
}
function generateHeuristicRoutine(persona, zone, language) {
  const isHighRisk = persona.sensitivityLevel === "high" || zone.aqi > 150;
  const { startHour, endHour } = computeSafeWindow(zone);
  return {
    generatedAt: Date.now(),
    persona: persona.name,
    language,
    optimalOutdoorWindow: {
      startHour,
      endHour,
      rationale: `Thermal solar convection breaks the smog blanket between ${startHour}:00 and ${endHour}:00. Ground PM2.5 drops by up to 35%.`
    },
    hourlySchedule: buildHourlySlots(persona, zone),
    totalExposureScore: Math.round(zone.pm25 * (isHighRisk ? 2.1 : 4.5)),
    carbonOffsetKg: 3.4,
    generalAdvice: [
      "Equip nursery and bedrooms with CADR-rated HEPA purification (minimum 4 ACH).",
      "Never ventilate rooms during early morning calm winds (6:00 AM - 10:00 AM).",
      "Use N95 / FFP2 respirators if stepping outdoors; simple cloth masks fail against PM2.5.",
      "Check in on elderly neighbors and asthmatic family members when AQI exceeds 150."
    ]
  };
}
async function getAiRoutineInsights(persona, zone, cleanLang) {
  const safeName = sanitizePromptField(persona.name, 100);
  const safeSubCategory = sanitizePromptField(persona.subCategory, 50);
  const safeSensitivity = sanitizePromptField(persona.sensitivityLevel, 20);
  const safeZoneName = sanitizePromptField(zone.zoneName, 100);
  const safeLang = sanitizePromptField(cleanLang, 10) || "en";
  if (!aiClient) {
    return generateHeuristicRoutine(persona, zone, safeLang);
  }
  try {
    const prompt = `You are CleanAir AI, an expert pulmonary health specialist and urban atmospheric scientist.
Generate a structured JSON response for a daily smog defense routine.
Profile: ${safeName} (${safeSubCategory}, Sensitivity: ${safeSensitivity})
Urban Zone: ${safeZoneName}
Telemetry: AQI ${zone.aqi}, PM2.5: ${zone.pm25} ug/m3, NO2: ${zone.no2} ppb, Temp: ${zone.temperatureC}\xB0C, Wind: ${zone.windSpeedKmh} km/h, Inversion Risk: ${zone.inversionRisk}
Language: ${safeLang}
Return ONLY a strict valid JSON object matching this structure:
{"generatedAt": ${Date.now()}, "persona": "${safeName}", "optimalOutdoorWindow": {"startHour": 13, "endHour": 16, "rationale": "Clear scientific explanation"}, "hourlySchedule": [{"hour": 8, "timeLabel": "08:00", "activity": "Activity", "recommendation": "indoor-only", "predictedAQI": ${zone.aqi}, "smogDispersionFactor": 0.4, "inversionLikelihood": "high", "healthImpactNotes": "Impact", "environmentalOffsetNotes": "Offset"}], "totalExposureScore": 120, "carbonOffsetKg": 4.2, "generalAdvice": ["string"]}`;
    const rawText = await generateWithTimeout(prompt);
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    const parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
    if (validateRoutinePlan(parsed)) return parsed;
  } catch (err) {
    console.error("[AI GATEWAY LOG] Routine generation fallback triggered:", err);
  }
  return generateHeuristicRoutine(persona, zone, safeLang);
}
async function getEmergencyAdvisoryText(zone, cleanLang) {
  const safeZoneName = sanitizePromptField(zone.zoneName, 100);
  const safeLang = sanitizePromptField(cleanLang, 10) || "en";
  if (aiClient) {
    try {
      const prompt = `You are CleanAir AI public safety broadcaster. Generate an urgent 2-sentence public safety smog advisory in language "${safeLang}" for ${safeZoneName} reporting AQI ${zone.aqi} (PM2.5: ${zone.pm25} ug/m3, boundary inversion: ${zone.inversionRisk}). Focus on masks, indoor sealing, and vulnerable resident welfare. Return ONLY the advisory text.`;
      const text = (await generateWithTimeout(prompt)).trim();
      if (text) return text;
    } catch (err) {
      console.error("[AI ADVISORY LOG] Falling back to default advisory:", err);
    }
  }
  return `EMERGENCY SMOG ADVISORY: ${safeZoneName} is reporting AQI ${zone.aqi} (PM2.5: ${zone.pm25} \xB5g/m\xB3). Severe boundary layer inversion detected. All schools should suspend outdoor recreation. High-risk residents must seal room perimeters and run HEPA air filtration. Commuters should avoid open-air cycling and switch to underground metro lines.`;
}

// server.ts
dotenv.config();
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var app = express();
var parsedPort = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;
var PORT = Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : 3001;
function parseZoneRequest(req) {
  const { zone, language = "en" } = req.body;
  if (!validateZone(zone)) return null;
  return { zone, cleanLang: sanitizeText(language, 10) || "en" };
}
async function withZoneCache(cachePayload, compute) {
  const cacheKey = hashPayload(cachePayload);
  const cached = getCachedEntry(cacheKey);
  if (cached) return cached.data;
  const result = await compute();
  setCachedEntry(cacheKey, result);
  return result;
}
app.use(helmetMiddleware);
app.use(corsMiddleware);
app.use(express.json({ limit: "15kb" }));
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    uptime: Math.round(process.uptime()),
    timestamp: Date.now(),
    cacheEntries: insightCache.size
  });
});
app.post("/api/routine-insights", aiRateLimiter, async (req, res) => {
  const parsed = parseZoneRequest(req);
  if (!parsed) {
    return res.status(400).json({ error: "Invalid zone telemetry payload or out-of-range values." });
  }
  const { persona } = req.body;
  if (!validatePersona(persona)) {
    return res.status(400).json({ error: "Invalid persona profile payload." });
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
      cleanLang
    },
    () => getAiRoutineInsights(persona, zone, cleanLang)
  );
  return res.status(200).json(result);
});
app.post("/api/emergency-advisory", aiRateLimiter, async (req, res) => {
  const parsed = parseZoneRequest(req);
  if (!parsed) {
    return res.status(400).json({ error: "Invalid zone telemetry payload." });
  }
  const { zone, cleanLang } = parsed;
  const advisory = await withZoneCache(
    {
      type: "advisory",
      zoneId: zone.zoneId,
      aqi: zone.aqi,
      pm25: zone.pm25,
      inversionRisk: zone.inversionRisk,
      cleanLang
    },
    () => getEmergencyAdvisoryText(zone, cleanLang)
  );
  return res.status(200).json({ advisory });
});
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API endpoint not found" });
});
var distPath = path.join(__dirname, "dist");
app.use(express.static(distPath));
app.get("*splat", (_req, res) => {
  res.sendFile(path.join(distPath, "index.html"), (err) => {
    if (err) {
      res.status(200).send("CleanAir AI Backend Running. Build frontend with `npm run build` to serve SPA.");
    }
  });
});
app.use(safeErrorHandler);
if (process.env.NODE_ENV !== "test" && !process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`[CleanAir AI] Backend listening on port ${PORT}`);
  });
}
export {
  aiRateLimiter,
  app,
  hashPayload,
  insightCache
};
export default app;
