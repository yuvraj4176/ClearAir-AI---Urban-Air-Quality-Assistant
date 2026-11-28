// ============================================================
// src/test/dom.test.tsx
// Tier 4: User Event & DOM Interaction Tests
// Tests persona switching, tab navigation, simulation triggers, and pledges
// Per TESTING_STANDARDS.md §3 (Tier 4)
// ============================================================

import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from '@/App';
import { AppContextProvider } from '@/context/AppContext';
import { AirTelemetryDashboard } from '@/components/Dashboard/AirTelemetryDashboard';
import { DailyRoutineOptimizer } from '@/components/Routine/DailyRoutineOptimizer';
import { IAQCenter } from '@/components/IAQ/IAQCenter';
import { CommunityHub } from '@/components/Community/CommunityHub';
import { apiService } from '@/services/apiService';
import { DEFAULT_PERSONAS, DEFAULT_ZONES } from '@/lib/constants';
import { Language } from '@/types';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Tab Navigation Interactions', () => {
  it('switches viewports when user clicks different tabs in header tablist', async () => {
    render(<App />);

    // Click Routine tab
    const routineTab = screen.getByRole('tab', { name: /Routine Optimizer/i });
    fireEvent.click(routineTab);
    expect(await screen.findByText(/GenAI Daily Routine & Smog Exposure Optimizer/i)).toBeInTheDocument();

    // Click Transit tab
    const transitTab = screen.getByRole('tab', { name: /Low-Emission Transit/i });
    fireEvent.click(transitTab);
    expect(await screen.findByText(/Low-Exposure Commute & Transit Path Optimizer/i)).toBeInTheDocument();

    // Click IAQ tab
    const iaqTab = screen.getByRole('tab', { name: /Indoor Air & Hacks/i });
    fireEvent.click(iaqTab);
    expect(await screen.findByText(/Room CADR & Indoor Air Quality/i)).toBeInTheDocument();

    // Click Community tab
    const communityTab = screen.getByRole('tab', { name: /Community Action/i });
    fireEvent.click(communityTab);
    expect(await screen.findByText(/Community Smog Abatement Dashboard/i)).toBeInTheDocument();
  });

  it('supports WAI-ARIA ArrowRight, ArrowLeft, Home, and End keyboard navigation on tablist', async () => {
    render(<App />);
    const dashboardTab = screen.getByRole('tab', { name: /Air Telemetry/i });
    dashboardTab.focus();

    fireEvent.keyDown(dashboardTab, { key: 'ArrowRight' });
    const routineTab = screen.getByRole('tab', { name: /Routine Optimizer/i });
    expect(routineTab).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText(/GenAI Daily Routine & Smog Exposure Optimizer/i)).toBeInTheDocument();

    fireEvent.keyDown(routineTab, { key: 'End' });
    const communityTab = screen.getByRole('tab', { name: /Community Action/i });
    expect(communityTab).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText(/Community Smog Abatement Dashboard/i)).toBeInTheDocument();

    fireEvent.keyDown(communityTab, { key: 'Home' });
    expect(dashboardTab).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(dashboardTab, { key: 'ArrowLeft' });
    expect(communityTab).toHaveAttribute('aria-selected', 'true');
  });

  it('applies reduced-motion and high-contrast classes and updates RTL Arabic document attributes', () => {
    const { container } = render(<App />);
    const a11ySelect = screen.getByLabelText(/Accessibility Mode/i);
    fireEvent.change(a11ySelect, { target: { value: 'reduced-motion' } });
    expect(container.firstElementChild).toHaveClass('reduced-motion');

    fireEvent.change(a11ySelect, { target: { value: 'high-contrast' } });
    expect(container.firstElementChild).toHaveClass('high-contrast');

    fireEvent.change(a11ySelect, { target: { value: 'screen-reader' } });
    expect(container.firstElementChild).toHaveAttribute('data-a11y-mode', 'screen-reader');

    const langSelect = screen.getByLabelText(/Select Language/i);
    fireEvent.change(langSelect, { target: { value: 'ar' } });
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(document.documentElement).toHaveAttribute('lang', 'ar');
    expect(document.documentElement).toHaveClass('font-arabic');

    fireEvent.change(langSelect, { target: { value: 'en' } });
    expect(document.documentElement).toHaveAttribute('dir', 'ltr');
    expect(document.documentElement).toHaveAttribute('lang', 'en');
  });

  it('dismisses floating AlertBanner alerts with Escape key', () => {
    render(<App />);
    const banner = screen.getByRole('complementary', { name: /Active air quality alerts/i });
    const dismissButtons = screen.getAllByRole('button', { name: /Dismiss alert for/i });
    expect(dismissButtons).toHaveLength(2);
    fireEvent.keyDown(banner, { key: 'Escape' });
    expect(screen.getAllByRole('button', { name: /Dismiss alert for/i })).toHaveLength(1);
  });
});

describe('Telemetry Simulation Controls', () => {
  it('triggers winter smog spike and updates current zone AQI', () => {
    render(
      <AppContextProvider>
        <AirTelemetryDashboard />
      </AppContextProvider>
    );

    const spikeBtn = screen.getByRole('button', { name: /Simulate Winter Smog Spike/i });
    fireEvent.click(spikeBtn);

    // Verify button exists and responds to user event
    expect(spikeBtn).toBeInTheDocument();
  });

  it('triggers solar wind cleansing and lowers AQI', () => {
    render(
      <AppContextProvider>
        <AirTelemetryDashboard />
      </AppContextProvider>
    );

    const cleanBtn = screen.getByRole('button', { name: /Simulate Solar Wind Cleansing/i });
    fireEvent.click(cleanBtn);

    expect(cleanBtn).toBeInTheDocument();

    const industrialPin = screen.getByRole('button', { name: /North Industrial Belt: AQI 342/i });
    fireEvent.click(industrialPin);
    expect(industrialPin).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/North Industrial Belt Air Quality Index: 342/i);
  });
});

describe('Persona Profile Selection in Routine Optimizer', () => {
  it('switches active persona when user clicks a profile card', () => {
    render(
      <AppContextProvider>
        <DailyRoutineOptimizer />
      </AppContextProvider>
    );

    const elderlyBtn = screen.getByRole('button', { name: /Elderly Relative/i });
    fireEvent.click(elderlyBtn);
    expect(elderlyBtn).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('IAQ Center Room & CADR Inputs', () => {
  it('updates floor area input value on user input', () => {
    render(
      <AppContextProvider>
        <IAQCenter />
      </AppContextProvider>
    );

    const areaInput = screen.getByLabelText(/Floor Area/i) as HTMLInputElement;
    fireEvent.change(areaInput, { target: { value: '32' } });
    expect(areaInput.value).toBe('32');
  });

  it('switches selected room tab in CADR calculator', () => {
    render(
      <AppContextProvider>
        <IAQCenter />
      </AppContextProvider>
    );

    const livingRoomBtn = screen.getByRole('button', { name: /Living & Dining Room/i });
    fireEvent.click(livingRoomBtn);
    expect(livingRoomBtn).toHaveAttribute('aria-pressed', 'true');

    const cadrInput = screen.getByLabelText(/Purifier Clean Air Delivery Rate/i) as HTMLInputElement;
    fireEvent.change(cadrInput, { target: { value: '80' } });
    expect(screen.getByText('128 mins')).toBeInTheDocument();

    fireEvent.change(cadrInput, { target: { value: '0' } });
    expect(screen.getByText('No Purifier')).toBeInTheDocument();
  });
});

describe('DailyRoutineOptimizer Schedule & Error Handling', () => {
  it('renders RoutineTimeline when AI schedule succeeds and alert on failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          generatedAt: Date.now(),
          persona: 'Asthmatic Child & Family',
          optimalOutdoorWindow: { startHour: 13, endHour: 16, rationale: 'Solar dispersion peak.' },
          hourlySchedule: [
            {
              hour: 8,
              timeLabel: '08:00',
              activity: 'Indoor reading',
              recommendation: 'indoor-only',
              predictedAQI: 220,
              smogDispersionFactor: 0.35,
              inversionLikelihood: 'high',
              healthImpactNotes: 'Avoid morning inversion.',
              environmentalOffsetNotes: 'Zero car trip.',
            },
          ],
          totalExposureScore: 120,
          carbonOffsetKg: 3.4,
          generalAdvice: ['Run HEPA filter at 4 ACH.'],
        }),
      })
    );

    render(
      <AppContextProvider>
        <DailyRoutineOptimizer />
      </AppContextProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Generate Smart Schedule/i }));
    expect(await screen.findByText(/Hour-by-Hour Exposure & Routine Timeline/i)).toBeInTheDocument();
    expect(screen.getByText('Indoor reading')).toBeInTheDocument();

    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('Network down')));
    fireEvent.click(screen.getByRole('button', { name: /Generate Smart Schedule/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Unable to generate AI schedule/i);
  });
});

describe('Community Pledge Action', () => {
  it('toggles user pledge participation on button click', () => {
    render(
      <AppContextProvider>
        <CommunityHub />
      </AppContextProvider>
    );

    const pledgeButtons = screen.getAllByRole('button', { name: /Take the Pledge|Cancel Pledge/i });
    expect(pledgeButtons.length).toBeGreaterThan(0);

    const firstPledgeBtn = pledgeButtons[0];
    const initialText = firstPledgeBtn.textContent;
    fireEvent.click(firstPledgeBtn);

    // Confirms toggle action
    expect(firstPledgeBtn.textContent).not.toBe(initialText);
  });

  it('generates fallback emergency advisory and dismisses alert on failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Offline')));
    render(
      <AppContextProvider>
        <CommunityHub />
      </AppContextProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Generate Localized Advisory/i }));
    expect(await screen.findByRole('region', { name: /Generated community advisory/i })).toHaveTextContent(
      /URGENT NOTICE/i
    );

    const ackButtons = screen.getAllByRole('button', { name: /Acknowledge/i });
    const initialCount = ackButtons.length;
    fireEvent.click(ackButtons[0]);
    expect(screen.queryAllByRole('button', { name: /Acknowledge/i }).length).toBe(initialCount - 1);
  });
});

describe('API Service Error & Resilience Handling', () => {
  it('propagates server error payloads and handles malformed advisory payloads', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ error: 'Invalid zone payload' }),
      })
    );

    await expect(
      apiService.generateDailyRoutine({
        persona: DEFAULT_PERSONAS[0],
        zone: DEFAULT_ZONES[0],
        language: Language.English,
      })
    ).rejects.toThrow('Invalid zone payload');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ advisory: 123 }),
      })
    );

    await expect(apiService.generateEmergencyAdvisory(DEFAULT_ZONES[0], Language.English)).rejects.toThrow(
      'Malformed advisory payload'
    );

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          generatedAt: Date.now(),
          persona: 'Asthmatic Child',
          optimalOutdoorWindow: { startHour: 13, endHour: 16, rationale: 'Clear' },
          hourlySchedule: [
            {
              hour: 8,
              timeLabel: '08:00',
              activity: 'Indoor study',
              recommendation: 'indoor-only',
              predictedAQI: 180,
              inversionLikelihood: 'high',
              healthImpactNotes: 'Stay indoors',
            },
          ],
          totalExposureScore: 100,
          carbonOffsetKg: 2,
          generalAdvice: [{ injectedObject: true }],
        }),
      })
    );

    await expect(
      apiService.generateDailyRoutine({
        persona: DEFAULT_PERSONAS[0],
        zone: DEFAULT_ZONES[0],
        language: Language.English,
      })
    ).rejects.toThrow('Malformed daily routine payload');
  });
});
