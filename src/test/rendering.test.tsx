// ============================================================
// src/test/rendering.test.tsx
// Tier 3: Component Layout & Accessibility Rendering Tests
// Verifies semantic landmarks and WCAG 2.2 AA twin representations
// Per TESTING_STANDARDS.md §3 (Tier 3)
// ============================================================

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from '@/App';
import { AppContextProvider } from '@/context/AppContext';
import { AirTelemetryDashboard } from '@/components/Dashboard/AirTelemetryDashboard';
import { DailyRoutineOptimizer } from '@/components/Routine/DailyRoutineOptimizer';
import { TransitPlanner } from '@/components/Transit/TransitPlanner';
import { IAQCenter } from '@/components/IAQ/IAQCenter';
import { CommunityHub } from '@/components/Community/CommunityHub';
import { PledgeCard } from '@/components/Community/PledgeCard';
import { Header } from '@/components/Navigation/Header';
import { AlertBanner } from '@/components/shared/AlertBanner';
import { Sparkline } from '@/components/shared/Sparkline';
import { DEFAULT_PLEDGES } from '@/lib/constants';

describe('App Root Layout Rendering', () => {
  it('renders App shell with header, main landmark, matching tabpanel, and footer', () => {
    render(<App />);
    expect(screen.getByRole('banner', { name: /application header/i })).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    const tabpanel = screen.getByRole('tabpanel');
    expect(tabpanel).toBeInTheDocument();
    expect(tabpanel).toHaveAttribute('id', 'panel-dashboard');
    expect(tabpanel).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('tab', { name: /Air Telemetry/i })).toHaveAttribute('aria-controls', 'panel-dashboard');
    expect(screen.getByRole('complementary', { name: /Active air quality alerts/i })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('contentinfo', { name: /application footer/i })).toBeInTheDocument();
    expect(screen.getAllByText('CleanAir AI').length).toBeGreaterThan(0);
    expect(screen.getByText('LIVE')).toBeInTheDocument();
  });
});

describe('AirTelemetryDashboard Rendering', () => {
  it('renders section landmark, KPI header, and simulated controls', () => {
    render(
      <AppContextProvider>
        <AirTelemetryDashboard />
      </AppContextProvider>
    );

    expect(screen.getByLabelText(/Hyperlocal AQI Telemetry Dashboard/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Air Quality Index: 218/i);
    expect(screen.getByText(/Urban Smog Heatmap/i)).toBeInTheDocument();
    expect(screen.getByText(/Pollutant Trend Sparklines/i)).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /Interactive urban air quality monitoring pins/i })).toBeInTheDocument();
    expect(screen.getByText(/Hazardous \(301\+\)/i)).toBeInTheDocument();
  });

  it('renders screen reader twin (.sr-only) for SVG heatmap (WCAG Twin Representation)', () => {
    render(
      <AppContextProvider>
        <AirTelemetryDashboard />
      </AppContextProvider>
    );

    const srList = screen.getByLabelText(/Urban air quality heatmap description/i);
    expect(srList).toBeInTheDocument();
    expect(srList).toHaveClass('sr-only');
    expect(srList.children.length).toBeGreaterThan(0);
  });
});

describe('Sparkline Component Rendering', () => {
  it('renders inline SVG alongside sr-only twin readout', () => {
    render(<Sparkline values={[10, 25, 40, 85]} color="#10b981" label="PM2.5 test" />);
    const srTwin = screen.getByText(/PM2.5 test: values ranging from/i);
    expect(srTwin).toBeInTheDocument();
    expect(srTwin).toHaveClass('sr-only');
  });

  it('renders fallback text when values array is empty', () => {
    const { container } = render(<Sparkline values={[]} label="Empty series" />);
    expect(screen.getByText('No telemetry data')).toBeInTheDocument();
    expect(container.querySelector('svg')).toBeNull();
  });
});

describe('AlertBanner & Header & PledgeCard Standalone Rendering', () => {
  it('renders AlertBanner empty state with no alert cards', () => {
    render(<AlertBanner alerts={[]} onDismiss={vi.fn()} />);
    const banner = screen.getByRole('complementary', { name: /Active air quality alerts/i });
    expect(banner).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Dismiss alert for/i })).not.toBeInTheDocument();
  });

  it('renders PledgeCard for both pledged and unpledged states', () => {
    const onToggle = vi.fn();
    const { rerender } = render(
      <PledgeCard
        pledge={{ ...DEFAULT_PLEDGES[0], userPledged: true }}
        onToggle={onToggle}
        pledgedLabel="Pledged Active"
        pledgeNowLabel="Take the Pledge"
      />
    );
    expect(screen.getByText('Pledged Active')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(DEFAULT_PLEDGES[0].currentParticipants));
    expect(screen.getByRole('button', { name: 'Cancel Pledge' })).toHaveAttribute('aria-pressed', 'true');

    rerender(
      <PledgeCard
        pledge={{ ...DEFAULT_PLEDGES[0], userPledged: false }}
        onToggle={onToggle}
        pledgedLabel="Pledged Active"
        pledgeNowLabel="Take the Pledge"
      />
    );
    expect(screen.queryByText('Pledged Active')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Take the Pledge' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('renders Header standalone with brand, zone AQI badge, selectors, and 5 navigation tabs', () => {
    render(
      <AppContextProvider>
        <Header />
      </AppContextProvider>
    );
    expect(screen.getByRole('banner', { name: /CleanAir AI application header/i })).toBeInTheDocument();
    expect(screen.getByText('CleanAir AI')).toBeInTheDocument();
    expect(screen.getByText('LIVE')).toBeInTheDocument();
    expect(screen.getByText(/AQI 218/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Select Language/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Accessibility Mode/i)).toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(5);
  });
});

describe('DailyRoutineOptimizer Rendering', () => {
  it('renders persona profile selector chips and generate AI button', () => {
    render(
      <AppContextProvider>
        <DailyRoutineOptimizer />
      </AppContextProvider>
    );

    expect(screen.getByText(/GenAI Daily Routine & Smog Exposure Optimizer/i)).toBeInTheDocument();
    expect(screen.getByText('Asthmatic Child & Family')).toBeInTheDocument();
    expect(screen.getByText('Newborn Infant & Nursing Mother')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Generate Smart Schedule/i })).toBeInTheDocument();
  });
});

describe('TransitPlanner Rendering', () => {
  it('renders route waypoints selectors, breadcrumb path, and comparison table', () => {
    render(
      <AppContextProvider>
        <TransitPlanner />
      </AppContextProvider>
    );

    expect(screen.getByText(/Low-Exposure Commute & Transit Path Optimizer/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Commute Origin Waypoint/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Destination Waypoint/i)).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText('Underground Metro')).toBeInTheDocument();
  });
});

describe('IAQCenter Rendering', () => {
  it('renders CADR calculator, room parameter inputs, and DIY hack cards', () => {
    render(
      <AppContextProvider>
        <IAQCenter />
      </AppContextProvider>
    );

    expect(screen.getByText(/Room CADR & Indoor Air Quality/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Floor Area/i)).toHaveAttribute('aria-valuetext', '16 square meters');
    expect(screen.getByLabelText(/Purifier Clean Air Delivery Rate/i)).toHaveAttribute('aria-valuetext', '180 cubic meters per hour');
    expect(screen.getByText(/Corsi-Rosenthal Box/i)).toBeInTheDocument();
  });
});

describe('CommunityHub Rendering', () => {
  it('renders collective impact counters, emergency advisories, and neighborhood pledges', () => {
    render(
      <AppContextProvider>
        <CommunityHub />
      </AppContextProvider>
    );

    expect(screen.getByText(/Community Smog Abatement Dashboard/i)).toBeInTheDocument();
    expect(screen.getByText('CO₂ Prevented')).toBeInTheDocument();
    expect(screen.getByText('PM2.5 Averted')).toBeInTheDocument();
    expect(screen.getByText(/Neighborhood Carpool & Micro-Transit Days/i)).toBeInTheDocument();
  });
});
