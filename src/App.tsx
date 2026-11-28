import { Component, memo, lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { AppContextProvider } from '@/context/AppContext';
import { useAppContext } from '@/context/useAppContext';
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

const TAB_PANELS: Record<TabId, ComponentType> = {
  [TabId.Dashboard]: AirTelemetryDashboard,
  [TabId.Routine]: DailyRoutineOptimizer,
  [TabId.Transit]: TransitPlanner,
  [TabId.IAQ]: IAQCenter,
  [TabId.Community]: CommunityHub,
};

const A11Y_CLASSES: Record<AccessibilityMode, string> = {
  [AccessibilityMode.Standard]: '',
  [AccessibilityMode.HighContrast]: 'contrast-125',
  [AccessibilityMode.ReducedMotion]: 'reduced-motion',
  [AccessibilityMode.ScreenReader]: 'leading-relaxed tracking-wide',
};

const AppFooter = memo(function AppFooter() {
  return (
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
  );
});

const AppShell = memo(function AppShell() {
  const { activeTab, alerts, dismissAlert, accessibilityMode } = useAppContext();
  const ActivePanel = TAB_PANELS[activeTab];
  const isScreenReaderMode = accessibilityMode === AccessibilityMode.ScreenReader;

  return (
    <div
      data-a11y-mode={accessibilityMode}
      className={`min-h-screen bg-[#020817] text-slate-100 flex flex-col justify-between ${A11Y_CLASSES[accessibilityMode]}`}
    >
      <div aria-live="polite" className="sr-only">
        {isScreenReaderMode ? 'Screen reader enhanced mode active.' : ''}
      </div>
      <Header />
      <AlertBanner alerts={alerts} onDismiss={dismissAlert} />
      <main id="main-content" tabIndex={-1} className="max-w-7xl w-full mx-auto px-4 py-6 flex-1 focus:outline-none">
        <div id={`panel-${activeTab}`} role="tabpanel" aria-labelledby={`tab-${activeTab}`} className="w-full">
          <ModuleErrorBoundary>
            <Suspense fallback={<div role="status" className="p-8 text-center text-sm text-slate-300">Loading module…</div>}>
              <ActivePanel />
            </Suspense>
          </ModuleErrorBoundary>
        </div>
      </main>
      <AppFooter />
    </div>
  );
});

/**
 * Root CleanAir AI application component wrapping the shell in `AppContextProvider`.
 */
export default function App() {
  return (
    <AppContextProvider>
      <AppShell />
    </AppContextProvider>
  );
}
