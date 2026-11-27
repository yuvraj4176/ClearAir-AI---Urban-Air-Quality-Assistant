// ============================================================
// src/App.tsx
// Thin AppShell Router and Layout Orchestrator
// Per ARCHITECTURE_PATTERNS.md §2.1 & ACCESSIBILITY.md §2
// ============================================================

import { Component, memo, lazy, Suspense, type ReactNode } from 'react';
import { AppContextProvider, useAppContext } from '@/context/AppContext';
import { AccessibilityMode, TabId } from '@/types';
import { Header } from '@/components/Navigation/Header';
import { AlertBanner } from '@/components/shared/AlertBanner';
import { AirTelemetryDashboard } from '@/components/Dashboard/AirTelemetryDashboard';

interface ErrorBoundaryState {
  hasError: boolean;
}

class ModuleErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div role="alert" className="p-6 rounded-2xl bg-red-950/40 border border-red-500/50 text-red-200 text-sm">
          <p className="font-bold">Unable to load this module right now.</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="mt-3 px-4 py-1.5 rounded-xl bg-red-800 text-white text-xs font-semibold hover:bg-red-700"
          >
            Retry Module
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const DailyRoutineOptimizer = lazy(() =>
  import('@/components/Routine/DailyRoutineOptimizer').then((m) => ({ default: m.DailyRoutineOptimizer }))
);
const TransitPlanner = lazy(() =>
  import('@/components/Transit/TransitPlanner').then((m) => ({ default: m.TransitPlanner }))
);
const IAQCenter = lazy(() =>
  import('@/components/IAQ/IAQCenter').then((m) => ({ default: m.IAQCenter }))
);
const CommunityHub = lazy(() =>
  import('@/components/Community/CommunityHub').then((m) => ({ default: m.CommunityHub }))
);

const AppShell = memo(function AppShell() {
  const { activeTab, alerts, dismissAlert, accessibilityMode } = useAppContext();

  const isScreenReaderMode = accessibilityMode === AccessibilityMode.ScreenReader;

  return (
    <div
      data-a11y-mode={accessibilityMode}
      className={`min-h-screen bg-[#020817] text-slate-100 flex flex-col justify-between ${
        accessibilityMode === AccessibilityMode.HighContrast ? 'contrast-125' : ''
      } ${accessibilityMode === AccessibilityMode.ReducedMotion ? 'reduced-motion' : ''} ${
        isScreenReaderMode ? 'leading-relaxed tracking-wide' : ''
      }`}
    >
      <div aria-live="polite" className="sr-only">
        {isScreenReaderMode ? 'Screen reader enhanced mode active.' : ''}
      </div>
      {/* 1. Header with Tab Navigation */}
      <Header />

      {/* 2. Global Alert Banner Overlay */}
      <AlertBanner alerts={alerts} onDismiss={dismissAlert} />

      {/* 3. Primary Semantic Landmark Viewport */}
      <main
        id="main-content"
        tabIndex={-1}
        className="max-w-7xl w-full mx-auto px-4 py-6 flex-1 focus:outline-none"
      >
        <div
          id={`panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
          className="w-full"
        >
          <ModuleErrorBoundary>
            <Suspense
              fallback={
                <div role="status" className="p-8 text-center text-sm text-slate-300">
                  Loading module…
                </div>
              }
            >
              {activeTab === TabId.Dashboard && <AirTelemetryDashboard />}
              {activeTab === TabId.Routine && <DailyRoutineOptimizer />}
              {activeTab === TabId.Transit && <TransitPlanner />}
              {activeTab === TabId.IAQ && <IAQCenter />}
              {activeTab === TabId.Community && <CommunityHub />}
            </Suspense>
          </ModuleErrorBoundary>
        </div>
      </main>

      {/* 4. Footer Landmark */}
      <footer
        aria-label="Application footer"
        className="border-t border-slate-800 bg-[#020817]/80 py-6 text-xs text-slate-400"
      >
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-300">CleanAir AI</span>
            <span>•</span>
            <span>WCAG 2.2 Level AA Compliant</span>
            <span>•</span>
            <span>EPA Breakpoints Standardized</span>
          </div>
          <div className="flex items-center gap-4 text-slate-400">
            <span>Server-side Gemini 3.1 Flash Lite</span>
            <span>•</span>
            <span>Zero-Trust Architecture</span>
          </div>
        </div>
      </footer>
    </div>
  );
});

export default function App() {
  return (
    <AppContextProvider>
      <AppShell />
    </AppContextProvider>
  );
}
