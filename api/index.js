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
function isFiniteNumber(v) {
  return typeof v === "number" && Number.isFinite(v);
}
function sanitizeText(text, maxLen = 2e3) {
  if (typeof text !== "string") return "";
  const controlCharPattern = new RegExp("[" + String.fromCharCode(0) + "-" + String.fromCharCode(31) + "]", "g");
  return text.replace(controlCharPattern, "").trim().slice(0, maxLen);
}
function sanitizePromptField(text, maxLen = 100) {
  if (typeof text !== "string") return "";
  const normalized = text.replace(/[\r\n\t`"{}]+/g, " ");
  return sanitizeText(normalized, maxLen).replace(/\s+/g, " ").trim();
}
function validateZone(z) {
  if (typeof z !== "object" || z === null) return false;
  const obj = z;
  if (typeof obj.zoneId !== "string" || obj.zoneId.trim().length === 0 || obj.zoneId.length > 50) return false;
  if (typeof obj.zoneName !== "string" || obj.zoneName.trim().length === 0 || obj.zoneName.length > 100) return false;
  if (!isFiniteNumber(obj.aqi) || obj.aqi < 0 || obj.aqi > 2e3) return false;
  if (!isFiniteNumber(obj.pm25) || obj.pm25 < 0 || obj.pm25 > 2e3) return false;
  if (!isFiniteNumber(obj.pm10) || obj.pm10 < 0 || obj.pm10 > 2e3) return false;
  if (!isFiniteNumber(obj.no2) || obj.no2 < 0 || obj.no2 > 1e3) return false;
  if (!isFiniteNumber(obj.temperatureC) || obj.temperatureC < -50 || obj.temperatureC > 60) return false;
  if (!isFiniteNumber(obj.windSpeedKmh) || obj.windSpeedKmh < 0 || obj.windSpeedKmh > 250) return false;
  if (typeof obj.inversionRisk !== "boolean") return false;
  return true;
}
var ALLOWED_SENSITIVITIES = /* @__PURE__ */ new Set(["high", "moderate", "low"]);
function validatePersona(p) {
  if (typeof p !== "object" || p === null) return false;
  const obj = p;
  if (typeof obj.id !== "string" || obj.id.trim().length === 0 || obj.id.length > 50) return false;
  if (typeof obj.name !== "string" || obj.name.trim().length === 0 || obj.name.length > 100) return false;
  if (typeof obj.subCategory !== "string" || obj.subCategory.trim().length === 0 || obj.subCategory.length > 50) return false;
  if (typeof obj.sensitivityLevel !== "string" || !ALLOWED_SENSITIVITIES.has(obj.sensitivityLevel)) return false;
  if (!isFiniteNumber(obj.preferredStartHour) || obj.preferredStartHour < 0 || obj.preferredStartHour > 23) return false;
  if (!isFiniteNumber(obj.preferredEndHour) || obj.preferredEndHour < 0 || obj.preferredEndHour > 23) return false;
  return true;
}
var ALLOWED_RECOMMENDATIONS = /* @__PURE__ */ new Set([
  "safe-outdoor",
  "moderate-caution",
  "indoor-only",
  "mask-required"
]);
var ALLOWED_INVERSIONS = /* @__PURE__ */ new Set(["low", "moderate", "high"]);
function validateRoutinePlan(plan) {
  if (typeof plan !== "object" || plan === null) return false;
  const obj = plan;
  if (typeof obj.persona !== "string" || obj.persona.trim().length === 0) return false;
  if (!isFiniteNumber(obj.totalExposureScore) || obj.totalExposureScore < 0) return false;
  if (!isFiniteNumber(obj.carbonOffsetKg) || obj.carbonOffsetKg < 0) return false;
  const win = obj.optimalOutdoorWindow;
  if (!win || !isFiniteNumber(win.startHour) || win.startHour < 0 || win.startHour > 23 || !isFiniteNumber(win.endHour) || win.endHour < 0 || win.endHour > 23 || typeof win.rationale !== "string") {
    return false;
  }
  if (!Array.isArray(obj.hourlySchedule) || obj.hourlySchedule.length === 0) return false;
  for (const slot of obj.hourlySchedule) {
    if (typeof slot !== "object" || slot === null) return false;
    const s = slot;
    if (!isFiniteNumber(s.hour) || typeof s.timeLabel !== "string" || typeof s.activity !== "string" || typeof s.recommendation !== "string" || !ALLOWED_RECOMMENDATIONS.has(s.recommendation) || !isFiniteNumber(s.predictedAQI) || s.predictedAQI < 0 || typeof s.inversionLikelihood !== "string" || !ALLOWED_INVERSIONS.has(s.inversionLikelihood) || typeof s.healthImpactNotes !== "string") {
      return false;
    }
  }
  return Array.isArray(obj.generalAdvice);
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
function isAllowedOrigin(origin) {
  if (ALLOWED_ORIGINS.has(origin)) return true;
  if (process.env.VERCEL_URL && origin === `https://${process.env.VERCEL_URL}`) return true;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL && origin === `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) return true;
  try {
    const parsed = new URL(origin);
    return parsed.protocol === "http:" && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
  } catch {
    return false;
  }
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
function buildHourlySlots(persona, zone) {
  const isHighRisk = persona.sensitivityLevel === "high" || zone.aqi > 150;
  const safeStart = zone.inversionRisk ? 13 : 11;
  const safeEnd = zone.inversionRisk ? 16 : 17;
  return [7, 8, 9, 12, 14, 17, 19, 21].map((h) => {
    const isMorningInversion = h >= 7 && h <= 10 && zone.inversionRisk;
    const isMiddaySafe = h >= safeStart && h <= safeEnd;
    let recommendation = "moderate-caution";
    let activity = "Indoor productive work / rest";
    let healthNote = "Maintain HEPA filtration and seal drafts.";
    if (isMorningInversion) {
      recommendation = "indoor-only";
      activity = "High-efficiency indoor routine (HEPA active)";
      healthNote = `Severe morning inversion: AQI ${zone.aqi}. Alveolar lung irritation risk. Avoid door openings.`;
    } else if (isMiddaySafe && zone.aqi < 200) {
      recommendation = isHighRisk ? "moderate-caution" : "safe-outdoor";
      activity = isHighRisk ? "Gentle outdoor walk with N95" : "Safe outdoor errands / travel window";
      healthNote = "Solar radiation has broken thermal boundary layer. Optimum daily air dispersion.";
    } else if (h >= 17) {
      recommendation = isHighRisk ? "indoor-only" : "mask-required";
      activity = "Evening indoor recreation & meal preparation";
      healthNote = "Evening traffic peak and settling cold air elevate surface PM2.5.";
    }
    return {
      hour: h,
      timeLabel: `${h.toString().padStart(2, "0")}:00`,
      activity,
      recommendation,
      predictedAQI: Math.max(30, Math.round(isMorningInversion ? zone.aqi * 1.15 : isMiddaySafe ? zone.aqi * 0.7 : zone.aqi)),
      smogDispersionFactor: isMiddaySafe ? 0.85 : 0.35,
      inversionLikelihood: isMorningInversion ? "high" : isMiddaySafe ? "low" : "moderate",
      healthImpactNotes: healthNote,
      environmentalOffsetNotes: "Shifted travel to public electric transit, avoiding 1.8 kg CO2."
    };
  });
}
function generateHeuristicRoutine(persona, zone, language) {
  const isHighRisk = persona.sensitivityLevel === "high" || zone.aqi > 150;
  const safeStart = zone.inversionRisk ? 13 : 11;
  const safeEnd = zone.inversionRisk ? 16 : 17;
  return {
    generatedAt: Date.now(),
    persona: persona.name,
    language,
    optimalOutdoorWindow: {
      startHour: safeStart,
      endHour: safeEnd,
      rationale: `Thermal solar convection breaks the smog blanket between ${safeStart}:00 and ${safeEnd}:00. Ground PM2.5 drops by up to 35%.`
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
  if (aiClient) {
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
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (validateRoutinePlan(parsed)) return parsed;
      }
    } catch (err) {
      console.error("[AI GATEWAY LOG] Routine generation fallback triggered:", err);
    }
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
  const { persona, zone, language = "en" } = req.body;
  if (!validateZone(zone)) {
    return res.status(400).json({ error: "Invalid zone telemetry payload or out-of-range values." });
  }
  if (!validatePersona(persona)) {
    return res.status(400).json({ error: "Invalid persona profile payload." });
  }
  const cleanLang = sanitizeText(language, 10) || "en";
  const cacheKey = hashPayload({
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
  });
  const cached = getCachedEntry(cacheKey);
  if (cached) {
    return res.status(200).json(cached.data);
  }
  const result = await getAiRoutineInsights(persona, zone, cleanLang);
  setCachedEntry(cacheKey, result);
  return res.status(200).json(result);
});
app.post("/api/emergency-advisory", aiRateLimiter, async (req, res) => {
  const { zone, language = "en" } = req.body;
  if (!validateZone(zone)) {
    return res.status(400).json({ error: "Invalid zone telemetry payload." });
  }
  const cleanLang = sanitizeText(language, 10) || "en";
  const cacheKey = hashPayload({
    type: "advisory",
    zoneId: zone.zoneId,
    aqi: zone.aqi,
    pm25: zone.pm25,
    inversionRisk: zone.inversionRisk,
    cleanLang
  });
  const cached = getCachedEntry(cacheKey);
  if (cached) {
    return res.status(200).json({ advisory: cached.data });
  }
  const advisory = await getEmergencyAdvisoryText(zone, cleanLang);
  setCachedEntry(cacheKey, advisory);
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
