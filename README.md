# 🛡️ CleanAir AI — Urban Air Quality & Smog Public Health Assistant

## Empowering vulnerable families and urban communities to navigate winter smog inversions through GenAI routines, low-cost IAQ hacks, and clean-corridor transit planning.

CleanAir AI is a full-stack public health and environmental resilience platform engineered to help urban citizens during severe winter smog episodes and industrial stagnation events. By combining multi-pollutant telemetry (PM2.5, PM10, NO2, CO, O3), meteorological boundary layer inversion modeling, server-side Google Gemini intelligence, Dijkstra clean-corridor pathfinding, room-by-room CADR optimization, and collective community action pledges, CleanAir AI helps households minimize airborne particulate inhalation and carbon footprints.

---

## Architecture Flow Diagram

```text
┌────────────────────────────────────────────────────────────────────────┐
│                        CLIENT LAYER (Browser)                          │
│                                                                        │
│   ┌────────────────────────────────────────────────────────────────┐   │
│   │                 AppShell (React 19 + TypeScript)               │   │
│   │      AppContext (Language, AccessibilityMode, Zones, Tab)      │   │
│   └────────────────────────────────────────────────────────────────┘   │
│                 │                                  │                   │
│                 ▼                                  ▼                   │
│   ┌───────────────────────────┐      ┌───────────────────────────┐     │
│   │    Domain Feature Hooks   │      │   Pure Compute Engine     │     │
│   │   (useAirAnalytics,       │ ────►│   (src/lib/compute/*)     │     │
│   │    useExposureRouting)    │      │  • Dijkstra Clean Route   │     │
│   └───────────────────────────┘      │  • CADR & 4 ACH Decay     │     │
│                 │                    │  • Inversion Lapse Rates  │     │
│                 ▼                    │  • Inhaled Particulate    │     │
│   ┌───────────────────────────┐      └───────────────────────────┘     │
│   │   Presentation Layer      │                    ▲                   │
│   │  • Native SVG Heatmap     │ ───────────────────┘                   │
│   │  • Native SVG Sparklines  │                                        │
│   │  • .sr-only Text Twins    │                                        │
│   └───────────────────────────┘                                        │
└────────────────────────────────────────────────────────────────────────┘
                    │                                    │
           (REST API via proxy)                 (Client Persistence)
                    │                                    │
                    ▼                                    ▼
┌───────────────────────────────────────┐    ┌───────────────────────────┐
│        BACKEND LAYER (Node.js)        │    │   LOCAL STORAGE LAYER     │
│                                       │    │                           │
│   ┌───────────────────────────────┐   │    │  • Browser localStorage   │
│   │  Express 5 Security Pipeline  │   │    │  • Runtime Schema         │
│   │  • Helmet (Strict CSP)        │   │    │    Validation             │
│   │  • Dynamic CORS Allowlist     │   │    │    (storageValidators.ts) │
│   │  • 15 KB Body Parser Limit    │   │    └───────────────────────────┘
│   │  • Rate Limiter (30 req/min)  │   │
│   └───────────────────────────────┘   │
│                   │                   │
│                   ▼                   │
│   ┌───────────────────────────────┐   │
│   │  Type & Range Sanitizer       │   │
│   │  (server/validators.ts)       │   │
│   └───────────────────────────────┘   │
│                   │                   │
│                   ▼                   │
│   ┌───────────────────────────────┐   │
│   │ In-Memory AI Cache (SHA-256)  │   │
│   │ (100-entry LRU Map, <10ms hit)│   │
│   └───────────────────────────────┘   │
│                   │ (Cache Miss)      │
│                   ▼                   │
│   ┌───────────────────────────────┐   │
│   │  Google Gemini 3.1 Flash Lite │   │
│   │  (@google/generative-ai +     │   │
│   │   Heuristic Fallback)         │   │
│   └───────────────────────────────┘   │
└───────────────────────────────────────┘
```

---

## 1. Chosen Vertical

### Selected Problem Domain
**Urban Air Quality, Public Health Resilience, and Environmental Justice.**  
Megacities across South Asia, East Asia, Europe, and North America routinely suffer severe winter smog events where ground-level particulate matter (PM2.5) exceeds WHO safe thresholds by 10× to 30×.

### Problem Being Addressed
1. **Atmospheric Temperature Inversions:** Nocturnal radiation cooling traps industrial and vehicle emissions beneath a warm boundary cap, creating hazardous smog zones in the human breathing zone.
2. **Pulmonary Vulnerability:** Vulnerable populations (children with asthma, nursing mothers, the elderly with cardiovascular conditions) lack actionable guidance on safe outdoor windows.
3. **Commuter Exposure Traps:** Pedestrians and cyclists unknowingly exercise in heavy diesel canyons during peak stagnation, inhaling toxic alveolar-deposited particles.
4. **Indoor Air Gaps:** Families cannot afford $300+ commercial air purifiers and open windows during early morning inversion peaks, unintentionally worsening indoor air quality.

### Target Users & Stakeholders
* **Vulnerable Families:** Parents of young children, elderly relatives, and asthmatic patients requiring safe outdoor windows, indoor air purification hacks, and exposure minimization.
* **Urban Commuters:** Professionals choosing between metro, walking, cycling, and electric transit during peak smog inversions.
* **Community Coordinators / Neighborhood Leads:** Local organizers managing smog alerts, collective emission pledges, and vulnerable neighbor wellness check-ins.

### Why the Solution Is Relevant
Standard weather and air apps report static citywide AQI numbers without explaining the physiological impact, without analyzing thermal inversion boundary mechanics, and without offering actionable, cost-effective mitigation options like the Corsi-Rosenthal DIY HEPA retrofit or Dijkstra clean-corridor transit routing.

---

## 2. Approach and Logic

### Overall Implementation Approach
CleanAir AI is structured as a decoupled full-stack platform:
- **Client Layer:** Lightweight React 19 application using Tailwind CSS v4, custom native SVG visualizers (zero external charting libraries), accessible twin representation, and client-side `localStorage` persistence with runtime schema validation (`src/services/storageService.ts`, `src/services/storageValidators.ts`).
- **Pure Compute Layer (`src/lib/compute/*`, re-exported via `src/lib/aqiCompute.ts`):** 100% deterministic, side-effect-free algorithms for EPA sub-indexes, CADR mass balance equations, meteorology inversion checks, and Dijkstra route optimization.
- **Defensive Backend Gateway (`server.ts` + `server/*`):** Express 5 server enforcing perimeter defenses, 15 KB JSON caps, rate limiting (30 req/min), type guards, SHA-256 LRU response caching, and server-side Google Gemini (`gemini-3.1-flash-lite`) execution with deterministic heuristic fallback.

### Key Architecture Decisions & Trade-offs
1. **Server-Side AI Model Key Custody:** LLM credentials are strictly confined to `server.ts` and `server/aiService.ts`. Client JavaScript has zero access to private keys.
2. **Zero Heavy Visualization Libraries:** Chart.js, Recharts, and D3 were eliminated. Trends and heatmaps are authored as lightweight inline SVGs paired with `.sr-only` text twins (WCAG 2.2 AA Twin Representation).
3. **In-Memory SHA-256 LRU Caching:** High-frequency, identical requests are cached using a 16-character SHA-256 hash key (100 entries max), reducing latency and protecting API quotas.
4. **CWE-209 Information Disclosure Mitigation:** Global error middleware intercepts exceptions, logs details server-side, and returns a safe generic `{ error: 'Internal Server Error' }`.

### Core Algorithms & Workflows
* **EPA Piecewise Linear Interpolation (`calculatePM25SubIndex`):** Converts fine PM2.5 concentrations (µg/m³) into official EPA AQI scales (0–500).
* **Atmospheric Inversion Modeling (`evaluateInversionRisk`):** Analyzes surface and boundary-layer temperature lapse rates ($T_{upper} - T_{ground}$) alongside wind speed stagnation ($< 6$ km/h) to predict surface smog trapping.
* **Dijkstra Lowest-Exposure Pathfinding (`dijkstraLowestExposure`):** Computes minimal cumulative exposure $\sum (\text{distance} \times \text{exposureRate})$ across an urban network, prioritizing underground metro links and routing away from highway diesel bottlenecks.
* **Single-Compartment Air Purification Decay (`estimatePurificationTime`):** First-order differential mass-balance formula:
  $$t = \left(-\ln(1 - \eta) \times \frac{V}{\text{CADR}}\right) \times 60$$

### Technology Stack

| Component | Technology | Version | Purpose |
|---|---|---|---|
| **Frontend Framework** | React | 19.0.0 | Component rendering |
| **Language & Strictness** | TypeScript | 5.7.3 | Strict compiler flags, zero `any` policy |
| **Build & Dev Tool** | Vite | 6.4.0 | HMR and production bundling |
| **Styling & Theme** | Tailwind CSS | 4.0.9 | Dark slate/emerald UI styling system |
| **Backend Gateway** | Express | 5.0.1 | REST API, static asset serving, middleware |
| **GenAI Intelligence** | `@google/generative-ai` (`gemini-3.1-flash-lite`) | 0.24.1 | Server-side structured scheduling & advice with heuristic fallback |
| **Static Code Linter** | Oxlint | 1.94.0 | Zero errors, zero warnings static analysis |
| **Test Runner** | Vitest + JSDOM | 5.1.2 | 10-suite test automation + V8 coverage (141/141 tests) |

---

## 3. How the Solution Works

### Main Application Modules

#### 1. Hyperlocal AQI & Smog Telemetry Dashboard
- Tracks PM2.5, PM10, NO2, CO, and O3 across 5 urban sectors (Central Business District, North Industrial Belt, Greenwood Residential, Riverside Eco-Park, Grand Transit Interchange).
- Native SVG AQI Heatmap (`SmogHeatmap.tsx`) and 7-hour pollutant sparklines (`Sparkline.tsx`) color-coded by EPA thresholds.
- Paired `.sr-only` text lists for complete screen reader accessibility.
- Interactive telemetry simulator buttons ("Simulate Winter Smog Spike" / "Simulate Solar Wind Cleansing").

#### 2. GenAI Daily Routine & Exposure Optimizer
- Generates hour-by-hour schedules tailored to vulnerability personas: Asthmatic Child, Newborn Infant, Elderly Relative, School Run Coordinator, Daily Commuter, and Community Lead.
- Pinpoints optimal outdoor windows (1:00 PM – 4:00 PM) when solar convection breaks nocturnal inversion caps.
- Explains clinical physiological impacts and carbon offsets.

#### 3. Low-Emission Commute & Transit Planner
- Multi-modal exposure comparison table evaluating Metro, Electric Bus, Diesel Bus, Cycling, Walking, EV, and Gasoline Car.
- Dijkstra pathfinder identifying lowest-pollution routes avoiding surface diesel bottlenecks.

#### 4. Indoor Air Quality (IAQ) & Low-Cost Hack Center
- Room-by-room CADR calculator determining required airflow for 4 Air Changes per Hour (ACH) and purification clearance duration.
- Detailed open-source blueprints for the DIY Corsi-Rosenthal Box ($40 DIY HEPA retrofit delivering 350 m³/h).
- Smart window-opening timetable advising against morning inversion ventilation.

#### 5. Community Action & Collective Impact Hub
- Neighborhood emission reduction pledges (carpooling, clean heating, dust wet-sweeping, vulnerable neighbor check-ins).
- Live collective savings counter tracking CO2 (kg) and PM2.5 (g) averted.
- Multilingual emergency broadcast advisories with automatic RTL layout switching.

### End-to-End User Journey

```text
[Urban Telemetry & Inversion Ingestion]
                   │
                   ▼
[Parameter Validation & Type Guards (server/validators.ts)]
                   │
                   ▼
[Pure Compute Engine (src/lib/compute/*)]
                   │
                   ▼
[AI Gateway (SHA-256 LRU Cache & Gemini 3.1 Flash Lite / Heuristic Fallback)]
                   │
                   ▼
[Responsive UI Shell (Memoized Components & Custom SVGs)]
                   │
                   ▼
[Client-Side Browser Persistence (localStorage + storageValidators.ts)]
```

### Installation and Setup

```bash
# Clone the repository
git clone <your-repo-url>
cd cleanair-ai

# Install dependencies
npm install

# Configure environment variables
cp .env.example .env
# Edit .env with your optional GEMINI_API_KEY and PORT
```

### Running the Application

```bash
# Start the full-stack development environment:
# Terminal 1: Backend Express Server (Port 3001)
npm run server:dev

# Terminal 2: Frontend Vite Development Server (Port 5173)
npm run dev
```

### Running Verification & Test Suites

```bash
# Run all 10 automated test suites
npm run test:run

# Run tests with V8 coverage analysis
npm run test:coverage

# Run Oxlint static analysis
npm run lint

# Run strict TypeScript type-checking
npx tsc -b --noEmit

# Compile production bundle
npm run build
```

---

## 4. Assumptions Made

### Sensor Data Standards & Baseline Parameters
1. **Telemetry Delivery:** Assumed urban monitoring stations transmit JSON payloads with PM2.5 (µg/m³), PM10 (µg/m³), NO2 (ppb), CO (ppm), and O3 (ppb).
2. **Meteorological Sensors:** Assumed ground-level and upper-boundary temperature and wind anemometer readings are available to assess thermal inversion lapse rates.
3. **Breathing Ventilation Rates:** Assumed resting indoor respiration of 0.5 m³/h, light commuting of 0.6–1.2 m³/h, and vigorous outdoor cycling of 2.2–2.4 m³/h.
4. **Filtration Efficiencies:** Assumed 75% for modern underground rail, 85% for sealed automotive HEPA cabins, and 0% for unshielded pedestrians.

### Constraints & Known Limitations
1. **Indoor Air Monitoring:** Real-time indoor particulate levels depend on room sealing; the application provides theoretical CADR mass-balance models until home IoT sensors are connected.
2. **Gemini API Fallbacks:** If `GEMINI_API_KEY` is omitted or external quota is reached, `server/aiService.ts` seamlessly serves deterministic heuristic routines, ensuring 100% operational uptime.

---

## 5. Security & Defensive Architecture

- **Zero-Trust AI Key Custody:** `GEMINI_API_KEY` executed server-side only (`server.ts`, `server/aiService.ts`).
- **Helmet CSP:** Restricts script, style, font, and connection origins (`server/middleware.ts`).
- **Dynamic CORS Allowlist:** Restricts unauthorized cross-origin requests.
- **Payload Limiting:** JSON bodies capped at 15 KB.
- **Rate Limiting:** 30 requests per minute per IP on AI endpoints.
- **Input Sanitization:** Strips control characters (`[\x00-\x1f]`), enforces numeric ranges (`server/validators.ts`).
- **Safe Global Error Handling:** Returns generic `{ error: 'Internal Server Error' }` (CWE-209 safe).
- **Validated Client Persistence:** `localStorage` payloads are parsed and schema-validated at runtime (`src/services/storageService.ts`, `src/services/storageValidators.ts`).

---

## 6. Accessibility (WCAG 2.2 Level AA)

- **HTML5 Semantic Landmarks:** `<main>`, `<header>`, `<nav>`, `<section>`, `<footer>`.
- **Twin Representation Rule:** Every visual SVG chart is paired with an adjacent `.sr-only` structured text list.
- **Keyboard Navigation:** High-contrast `:focus-visible` emerald rings and skip-to-content anchor.
- **ARIA Live Announcements:** Polite status alerts (`role="status"`, `aria-live="polite"`) in `<aside>` for smog hazard spikes and `role="alert"` for error states.
- **Multilingual RTL:** Dynamic `dir="rtl"` layout and font switching (`.font-arabic`) for Arabic.

---

## 7. Automated Test Results

Verified via `npm run test:coverage` in Vitest v5.1.2:

| Test Suite | Purpose | Tests | Status |
|---|---|---|---|
| `src/test/aqiBreakpoints.test.ts` | EPA breakpoints, AQI categories & accessible tokens | 19 | ✅ 19 / 19 Passed |
| `src/test/storageService.test.ts` | `localStorage` persistence & runtime schema validation | 7 | ✅ 7 / 7 Passed |
| `src/test/apiService.test.ts` | Client API service requests, timeouts & error handling | 8 | ✅ 8 / 8 Passed |
| `src/test/aqiIaq.test.ts` | Room volume, required CADR (4 ACH) & decay math | 12 | ✅ 12 / 12 Passed |
| `src/test/aqiCommute.test.ts` | Inhaled PM2.5 dose, multi-modal transit & inversion risk | 20 | ✅ 20 / 20 Passed |
| `src/test/hooks.test.ts` | `useAirAnalytics` & `useExposureRouting` hook state | 6 | ✅ 6 / 6 Passed |
| `src/test/routing.test.ts` | Dijkstra lowest-exposure pathfinding & route selection | 11 | ✅ 11 / 11 Passed |
| `src/test/api.test.ts` | Live HTTP backend routes, LRU cache, prompt sanitization & CORS | 30 | ✅ 30 / 30 Passed |
| `src/test/rendering.test.tsx` | Semantic landmarks, `tabpanel` IDs & `.sr-only` twins | 12 | ✅ 12 / 12 Passed |
| `src/test/dom.test.tsx` | User events, WAI-ARIA tablist keys, reduced motion & API errors | 17 | ✅ 17 / 17 Passed |
| **TOTAL** | **Full Automated Verification Suite** | **142** | **✅ 142 / 142 (100% Passing)** |

---

## 8. Measured Engineering Metrics

| Metric | Command / Tool | Measured Result |
|---|---|---|
| **Static Lint** | `npm run lint` (`oxlint --deny-warnings`) | **0 warnings, 0 errors** across 66 files |
| **Type Safety** | `npx tsc -b --noEmit` | **0 errors** |
| **Test Pass Rate** | `npm run test:coverage` | **10 / 10 files, 142 / 142 tests passed** |
| **Code Coverage** | `vitest run --coverage` | **95.32% Stmts / 85.62% Branch / 98.21% Funcs / 98.37% Lines** |
| **Client Bundle Size** | `npm run build` (`vite build`) | **326.01 kB raw (102.77 kB gzip)** JS; **371.93 kB raw (111.90 kB gzip)** total |
| **Server Bundle Size** | `npm run build` (`esbuild`) | `api/index.js`: **26.08 kB raw (8.23 kB gzip)** |
| **Dependency Vulnerabilities** | `npm audit` | **0 CVEs** (0 low, 0 moderate, 0 high, 0 critical) |
| **Code Duplication** | `jscpd` | **1.02%** (81 duplicated lines across 60 files / 7,978 lines) |
| **Function Complexity** | AST analysis (production code) | **0 functions > complexity 8** (0 nesting depth > 3, 0 params > 4) |
| **Lighthouse (v13.6.0)** | Mobile & Desktop on `dist/` | Mobile: **Perf 100 · A11y 100 · BP 100 · SEO 100** (LCP 1.5s, CLS 0); Desktop: **Perf 99 · A11y 100 · BP 100 · SEO 100** (LCP 0.7s, CLS 0.007); Unthrottled LCP **536 ms** |

---

## 9. Project Directory Structure

```text
src/
├── components/          # Presentation components wrapped in React.memo
│   ├── Dashboard/       # AirTelemetryDashboard.tsx, SmogHeatmap.tsx
│   ├── Routine/         # DailyRoutineOptimizer.tsx, RoutineTimeline.tsx
│   ├── Transit/         # TransitPlanner.tsx, TransitComparisonTable.tsx
│   ├── IAQ/             # IAQCenter.tsx, DIYHackGrid.tsx, WindowSchedule.tsx, iaqHelpers.ts
│   ├── Community/       # CommunityHub.tsx, PledgeCard.tsx
│   ├── Navigation/      # Header.tsx (Header shell, tablist, language/a11y)
│   └── shared/          # AlertBanner.tsx, AlertCard.tsx, Sparkline.tsx, ZoneCard.tsx, statusStyles.ts, uiHelpers.ts
├── context/             # AppContext.tsx, types.ts, useAppContext.ts
├── hooks/               # useAirAnalytics.ts, useExposureRouting.ts
├── lib/                 # compute/ (Pure algorithms), constants/ (Domain data), aqiCompute.ts, constants.ts
├── services/            # apiService.ts, storageService.ts, storageValidators.ts
├── test/                # 10 Vitest suites + setup.ts
└── types/               # index.ts, community.ts, routine.ts, telemetry.ts

server/                  # aiService.ts, cache.ts, middleware.ts, validators.ts
server.ts                # Express 5 backend with Helmet, CORS, SHA-256 cache, Gemini
package.json             # Project dependencies and npm scripts
tsconfig.json            # Strict TypeScript configuration
vite.config.ts           # Vite + Vitest + Tailwind CSS configuration
.oxlintrc.json           # Oxlint configuration
.env.example             # Safe environment variable documentation
```
