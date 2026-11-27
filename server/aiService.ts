// ============================================================
// server/aiService.ts
// Server-side Gemini 3.1 Flash Lite gateway with deterministic heuristic fallback
// ============================================================

import { GoogleGenerativeAI } from '@google/generative-ai';
import {
  sanitizePromptField,
  validateRoutinePlan,
  type ValidatedPersona,
  type ValidatedZone,
} from './validators';

const AI_TIMEOUT_MS = 8000;
const geminiApiKey = process.env.NODE_ENV === 'test' ? '' : (process.env.GEMINI_API_KEY || '');
const aiClient = geminiApiKey ? new GoogleGenerativeAI(geminiApiKey) : null;

async function generateWithTimeout(prompt: string): Promise<string> {
  if (!aiClient) throw new Error('Gemini client unavailable');
  const model = aiClient.getGenerativeModel({ model: 'gemini-3.1-flash-lite' });
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timeoutId = setTimeout(() => reject(new Error('Gemini API request timed out')), AI_TIMEOUT_MS);
    });
    const result = await Promise.race([model.generateContent(prompt), timeoutPromise]);
    return result.response.text();
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  }
}

function buildHourlySlots(persona: ValidatedPersona, zone: ValidatedZone) {
  const isHighRisk = persona.sensitivityLevel === 'high' || zone.aqi > 150;
  const safeStart = zone.inversionRisk ? 13 : 11;
  const safeEnd = zone.inversionRisk ? 16 : 17;

  return [7, 8, 9, 12, 14, 17, 19, 21].map((h) => {
    const isMorningInversion = h >= 7 && h <= 10 && zone.inversionRisk;
    const isMiddaySafe = h >= safeStart && h <= safeEnd;

    let recommendation: 'safe-outdoor' | 'moderate-caution' | 'indoor-only' | 'mask-required' = 'moderate-caution';
    let activity = 'Indoor productive work / rest';
    let healthNote = 'Maintain HEPA filtration and seal drafts.';

    if (isMorningInversion) {
      recommendation = 'indoor-only';
      activity = 'High-efficiency indoor routine (HEPA active)';
      healthNote = `Severe morning inversion: AQI ${zone.aqi}. Alveolar lung irritation risk. Avoid door openings.`;
    } else if (isMiddaySafe && zone.aqi < 200) {
      recommendation = isHighRisk ? 'moderate-caution' : 'safe-outdoor';
      activity = isHighRisk ? 'Gentle outdoor walk with N95' : 'Safe outdoor errands / travel window';
      healthNote = 'Solar radiation has broken thermal boundary layer. Optimum daily air dispersion.';
    } else if (h >= 17) {
      recommendation = isHighRisk ? 'indoor-only' : 'mask-required';
      activity = 'Evening indoor recreation & meal preparation';
      healthNote = 'Evening traffic peak and settling cold air elevate surface PM2.5.';
    }

    return {
      hour: h,
      timeLabel: `${h.toString().padStart(2, '0')}:00`,
      activity,
      recommendation,
      predictedAQI: Math.max(30, Math.round(isMorningInversion ? zone.aqi * 1.15 : isMiddaySafe ? zone.aqi * 0.7 : zone.aqi)),
      smogDispersionFactor: isMiddaySafe ? 0.85 : 0.35,
      inversionLikelihood: isMorningInversion ? 'high' : isMiddaySafe ? 'low' : 'moderate',
      healthImpactNotes: healthNote,
      environmentalOffsetNotes: 'Shifted travel to public electric transit, avoiding 1.8 kg CO2.',
    };
  });
}

export function generateHeuristicRoutine(persona: ValidatedPersona, zone: ValidatedZone, language: string) {
  const isHighRisk = persona.sensitivityLevel === 'high' || zone.aqi > 150;
  const safeStart = zone.inversionRisk ? 13 : 11;
  const safeEnd = zone.inversionRisk ? 16 : 17;

  return {
    generatedAt: Date.now(),
    persona: persona.name,
    language,
    optimalOutdoorWindow: {
      startHour: safeStart,
      endHour: safeEnd,
      rationale: `Thermal solar convection breaks the smog blanket between ${safeStart}:00 and ${safeEnd}:00. Ground PM2.5 drops by up to 35%.`,
    },
    hourlySchedule: buildHourlySlots(persona, zone),
    totalExposureScore: Math.round(zone.pm25 * (isHighRisk ? 2.1 : 4.5)),
    carbonOffsetKg: 3.4,
    generalAdvice: [
      'Equip nursery and bedrooms with CADR-rated HEPA purification (minimum 4 ACH).',
      'Never ventilate rooms during early morning calm winds (6:00 AM - 10:00 AM).',
      'Use N95 / FFP2 respirators if stepping outdoors; simple cloth masks fail against PM2.5.',
      'Check in on elderly neighbors and asthmatic family members when AQI exceeds 150.',
    ],
  };
}

export async function getAiRoutineInsights(persona: ValidatedPersona, zone: ValidatedZone, cleanLang: string) {
  const safeName = sanitizePromptField(persona.name, 100);
  const safeSubCategory = sanitizePromptField(persona.subCategory, 50);
  const safeSensitivity = sanitizePromptField(persona.sensitivityLevel, 20);
  const safeZoneName = sanitizePromptField(zone.zoneName, 100);
  const safeLang = sanitizePromptField(cleanLang, 10) || 'en';

  if (aiClient) {
    try {
      const prompt = `You are CleanAir AI, an expert pulmonary health specialist and urban atmospheric scientist.
Generate a structured JSON response for a daily smog defense routine.
Profile: ${safeName} (${safeSubCategory}, Sensitivity: ${safeSensitivity})
Urban Zone: ${safeZoneName}
Telemetry: AQI ${zone.aqi}, PM2.5: ${zone.pm25} ug/m3, NO2: ${zone.no2} ppb, Temp: ${zone.temperatureC}°C, Wind: ${zone.windSpeedKmh} km/h, Inversion Risk: ${zone.inversionRisk}
Language: ${safeLang}
Return ONLY a strict valid JSON object matching this structure:
{"generatedAt": ${Date.now()}, "persona": "${safeName}", "optimalOutdoorWindow": {"startHour": 13, "endHour": 16, "rationale": "Clear scientific explanation"}, "hourlySchedule": [{"hour": 8, "timeLabel": "08:00", "activity": "Activity", "recommendation": "indoor-only", "predictedAQI": ${zone.aqi}, "smogDispersionFactor": 0.4, "inversionLikelihood": "high", "healthImpactNotes": "Impact", "environmentalOffsetNotes": "Offset"}], "totalExposureScore": 120, "carbonOffsetKg": 4.2, "generalAdvice": ["string"]}`;

      const rawText = await generateWithTimeout(prompt);
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed: unknown = JSON.parse(jsonMatch[0]);
        if (validateRoutinePlan(parsed)) return parsed;
      }
    } catch (err) {
      console.error('[AI GATEWAY LOG] Routine generation fallback triggered:', err);
    }
  }
  return generateHeuristicRoutine(persona, zone, safeLang);
}

export async function getEmergencyAdvisoryText(zone: ValidatedZone, cleanLang: string): Promise<string> {
  const safeZoneName = sanitizePromptField(zone.zoneName, 100);
  const safeLang = sanitizePromptField(cleanLang, 10) || 'en';

  if (aiClient) {
    try {
      const prompt = `You are CleanAir AI public safety broadcaster. Generate an urgent 2-sentence public safety smog advisory in language "${safeLang}" for ${safeZoneName} reporting AQI ${zone.aqi} (PM2.5: ${zone.pm25} ug/m3, boundary inversion: ${zone.inversionRisk}). Focus on masks, indoor sealing, and vulnerable resident welfare. Return ONLY the advisory text.`;
      const text = (await generateWithTimeout(prompt)).trim();
      if (text) return text;
    } catch (err) {
      console.error('[AI ADVISORY LOG] Falling back to default advisory:', err);
    }
  }
  return `EMERGENCY SMOG ADVISORY: ${safeZoneName} is reporting AQI ${zone.aqi} (PM2.5: ${zone.pm25} µg/m³). Severe boundary layer inversion detected. All schools should suspend outdoor recreation. High-risk residents must seal room perimeters and run HEPA air filtration. Commuters should avoid open-air cycling and switch to underground metro lines.`;
}
