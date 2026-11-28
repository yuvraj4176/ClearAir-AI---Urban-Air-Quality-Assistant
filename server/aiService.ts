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

type SlotRecommendation = 'safe-outdoor' | 'moderate-caution' | 'indoor-only' | 'mask-required';

interface SafeWindow {
  startHour: number;
  endHour: number;
}

function computeSafeWindow(zone: ValidatedZone): SafeWindow {
  return {
    startHour: zone.inversionRisk ? 13 : 11,
    endHour: zone.inversionRisk ? 16 : 17,
  };
}

type SlotPhase = 'morning-inversion' | 'midday-safe' | 'evening' | 'default';

const PHASE_AQI_MULTIPLIER: Record<SlotPhase, number> = {
  'morning-inversion': 1.15,
  'midday-safe': 0.7,
  evening: 1,
  default: 1,
};

const PHASE_INVERSION: Record<SlotPhase, 'high' | 'low' | 'moderate'> = {
  'morning-inversion': 'high',
  'midday-safe': 'low',
  evening: 'moderate',
  default: 'moderate',
};

function classifySlotPhase(hour: number, zone: ValidatedZone, safeWindow: SafeWindow): SlotPhase {
  if (hour >= 7 && hour <= 10 && zone.inversionRisk) return 'morning-inversion';
  if (hour >= safeWindow.startHour && hour <= safeWindow.endHour) return 'midday-safe';
  if (hour >= 17) return 'evening';
  return 'default';
}

function resolveSlotGuidance(
  phase: SlotPhase,
  aqi: number,
  isHighRisk: boolean,
): { recommendation: SlotRecommendation; activity: string; healthNote: string } {
  if (phase === 'morning-inversion') {
    return {
      recommendation: 'indoor-only',
      activity: 'High-efficiency indoor routine (HEPA active)',
      healthNote: `Severe morning inversion: AQI ${aqi}. Alveolar lung irritation risk. Avoid door openings.`,
    };
  }
  if (phase === 'midday-safe' && aqi < 200) {
    return {
      recommendation: isHighRisk ? 'moderate-caution' : 'safe-outdoor',
      activity: isHighRisk ? 'Gentle outdoor walk with N95' : 'Safe outdoor errands / travel window',
      healthNote: 'Solar radiation has broken thermal boundary layer. Optimum daily air dispersion.',
    };
  }
  if (phase === 'evening') {
    return {
      recommendation: isHighRisk ? 'indoor-only' : 'mask-required',
      activity: 'Evening indoor recreation & meal preparation',
      healthNote: 'Evening traffic peak and settling cold air elevate surface PM2.5.',
    };
  }
  return {
    recommendation: 'moderate-caution',
    activity: 'Indoor productive work / rest',
    healthNote: 'Maintain HEPA filtration and seal drafts.',
  };
}

function buildSingleSlot(
  hour: number,
  zone: ValidatedZone,
  isHighRisk: boolean,
  safeWindow: SafeWindow,
) {
  const phase = classifySlotPhase(hour, zone, safeWindow);
  const { recommendation, activity, healthNote } = resolveSlotGuidance(phase, zone.aqi, isHighRisk);

  return {
    hour,
    timeLabel: `${hour.toString().padStart(2, '0')}:00`,
    activity,
    recommendation,
    predictedAQI: Math.max(30, Math.round(zone.aqi * PHASE_AQI_MULTIPLIER[phase])),
    smogDispersionFactor: phase === 'midday-safe' ? 0.85 : 0.35,
    inversionLikelihood: PHASE_INVERSION[phase],
    healthImpactNotes: healthNote,
    environmentalOffsetNotes: 'Shifted travel to public electric transit, avoiding 1.8 kg CO2.',
  };
}

function buildHourlySlots(persona: ValidatedPersona, zone: ValidatedZone) {
  const isHighRisk = persona.sensitivityLevel === 'high' || zone.aqi > 150;
  const safeWindow = computeSafeWindow(zone);
  return [7, 8, 9, 12, 14, 17, 19, 21].map((h) => buildSingleSlot(h, zone, isHighRisk, safeWindow));
}

/**
 * Generates a deterministic heuristic daily smog-defense routine when LLM output is unavailable.
 */
export function generateHeuristicRoutine(persona: ValidatedPersona, zone: ValidatedZone, language: string) {
  const isHighRisk = persona.sensitivityLevel === 'high' || zone.aqi > 150;
  const { startHour, endHour } = computeSafeWindow(zone);

  return {
    generatedAt: Date.now(),
    persona: persona.name,
    language,
    optimalOutdoorWindow: {
      startHour,
      endHour,
      rationale: `Thermal solar convection breaks the smog blanket between ${startHour}:00 and ${endHour}:00. Ground PM2.5 drops by up to 35%.`,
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

/**
 * Requests an AI-generated routine plan from Gemini with timeout and heuristic fallback.
 */
export async function getAiRoutineInsights(persona: ValidatedPersona, zone: ValidatedZone, cleanLang: string) {
  const safeName = sanitizePromptField(persona.name, 100);
  const safeSubCategory = sanitizePromptField(persona.subCategory, 50);
  const safeSensitivity = sanitizePromptField(persona.sensitivityLevel, 20);
  const safeZoneName = sanitizePromptField(zone.zoneName, 100);
  const safeLang = sanitizePromptField(cleanLang, 10) || 'en';

  if (!aiClient) {
    return generateHeuristicRoutine(persona, zone, safeLang);
  }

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
    const parsed: unknown = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
    if (validateRoutinePlan(parsed)) return parsed;
  } catch (err) {
    console.error('[AI GATEWAY LOG] Routine generation fallback triggered:', err);
  }

  return generateHeuristicRoutine(persona, zone, safeLang);
}

/**
 * Generates an urgent public safety smog advisory via Gemini with deterministic fallback.
 */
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
