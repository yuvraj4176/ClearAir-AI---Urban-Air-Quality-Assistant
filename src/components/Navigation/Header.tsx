import { memo, useMemo, useRef, useCallback, type KeyboardEvent } from 'react';
import { useAppContext } from '@/context/useAppContext';
import { TabId, Language, AccessibilityMode } from '@/types';
import { TRANSLATIONS } from '@/lib/constants';
import { getAQIColor } from '@/lib/aqiCompute';
import { TAB_ORDER, buildNavTabs, resolveNextTabIndex, type TabDefinition } from '@/components/shared/uiHelpers';

const HeaderBrand = memo(function HeaderBrand({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-xl shadow-lg shadow-emerald-950/50">
        🛡️
      </div>
      <div>
        <div className="flex items-center gap-2">
          <span className="text-base font-black text-white tracking-tight">{title}</span>
          <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950 text-emerald-400 border border-emerald-500/30">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
            LIVE
          </span>
        </div>
        <p className="text-xs text-slate-400 hidden sm:block">{subtitle}</p>
      </div>
    </div>
  );
});

interface HeaderControlsProps {
  zoneName: string;
  aqi: number;
  aqiColor: string;
  language: Language;
  accessibilityMode: AccessibilityMode;
  onLanguageChange: (lang: Language) => void;
  onA11yChange: (mode: AccessibilityMode) => void;
}

const HeaderControls = memo(function HeaderControls(props: HeaderControlsProps) {
  return (
    <div className="flex items-center gap-3">
      <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl border bg-slate-900/80 text-xs" style={{ borderColor: `${props.aqiColor}60` }}>
        <span className="text-slate-400">{props.zoneName}:</span>
        <span className="font-black text-white" style={{ color: props.aqiColor }}>AQI {props.aqi}</span>
      </div>
      <div className="flex items-center gap-1 bg-slate-800/60 rounded-xl p-1 border border-slate-700/50">
        <label htmlFor="language-select" className="sr-only">Select Language</label>
        <select
          id="language-select"
          value={props.language}
          onChange={(e) => props.onLanguageChange(e.target.value as Language)}
          className="bg-transparent text-xs text-slate-200 font-semibold px-2 py-1 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
        >
          <option value={Language.English} className="bg-slate-900 text-white">English (EN)</option>
          <option value={Language.Hindi} className="bg-slate-900 text-white">हिन्दी (HI)</option>
          <option value={Language.Arabic} className="bg-slate-900 text-white">العربية (AR)</option>
          <option value={Language.Spanish} className="bg-slate-900 text-white">Español (ES)</option>
        </select>
      </div>
      <div className="flex items-center gap-1 bg-slate-800/60 rounded-xl p-1 border border-slate-700/50">
        <label htmlFor="a11y-select" className="sr-only">Accessibility Mode</label>
        <select
          id="a11y-select"
          value={props.accessibilityMode}
          onChange={(e) => props.onA11yChange(e.target.value as AccessibilityMode)}
          className="bg-transparent text-xs text-slate-300 font-medium px-2 py-1 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
        >
          <option value={AccessibilityMode.Standard} className="bg-slate-900 text-white">Default Mode</option>
          <option value={AccessibilityMode.HighContrast} className="bg-slate-900 text-white">High Contrast</option>
          <option value={AccessibilityMode.ReducedMotion} className="bg-slate-900 text-white">Reduced Motion</option>
          <option value={AccessibilityMode.ScreenReader} className="bg-slate-900 text-white">Screen Reader</option>
        </select>
      </div>
    </div>
  );
});

interface HeaderTabStripProps {
  tabs: TabDefinition[];
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onTabKeyDown: (e: KeyboardEvent<HTMLButtonElement>, index: number) => void;
  registerTabRef: (tabId: TabId, el: HTMLButtonElement | null) => void;
}

const HeaderTabStrip = memo(function HeaderTabStrip({
  tabs, activeTab, onSelectTab, onTabKeyDown, registerTabRef,
}: HeaderTabStripProps) {
  return (
    <nav aria-label="Main application tabs" className="max-w-7xl mx-auto px-4">
      <div role="tablist" aria-label="Main navigation panels" className="flex gap-1 overflow-x-auto pb-0.5">
        {tabs.map((tab, index) => {
          const isActive = activeTab === tab.id;
          const activeClass = isActive
            ? 'text-white bg-slate-800/70 border-b-2 border-emerald-500 shadow-sm'
            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30';
          return (
            <button
              key={tab.id}
              ref={(el) => registerTabRef(tab.id, el)}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              tabIndex={isActive ? 0 : -1}
              aria-selected={isActive}
              aria-controls={`panel-${tab.id}`}
              onClick={() => onSelectTab(tab.id)}
              onKeyDown={(e) => onTabKeyDown(e, index)}
              className={`relative flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-xl transition-all whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-inset ${activeClass}`}
            >
              <span aria-hidden="true">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
});

/**
 * Sticky application header with brand badge, zone telemetry pill, language/a11y controls, and accessible tablist.
 */
export const Header = memo(function Header() {
  const { activeTab, setActiveTab, selectedZone, language, setLanguage, accessibilityMode, setAccessibilityMode } =
    useAppContext();
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});
  const t = Object.prototype.hasOwnProperty.call(TRANSLATIONS, language) ? TRANSLATIONS[language] : TRANSLATIONS.en;
  const tabs = useMemo(() => buildNavTabs(t), [t]);
  const registerTabRef = useCallback((tabId: TabId, el: HTMLButtonElement | null) => {
    tabRefs.current[tabId] = el;
  }, []);
  const handleTabKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
      const nextIndex = resolveNextTabIndex(e.key, currentIndex, language === Language.Arabic);
      if (nextIndex === -1) return;
      e.preventDefault();
      const nextTabId = TAB_ORDER[nextIndex];
      setActiveTab(nextTabId);
      tabRefs.current[nextTabId]?.focus();
    },
    [language, setActiveTab]
  );

  return (
    <header aria-label="CleanAir AI application header" className="sticky top-0 z-40 bg-[#020817]/95 backdrop-blur-md border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        <HeaderBrand title={t.appTitle || 'CleanAir AI'} subtitle={t.appSubtitle || 'Urban Air Quality & Smog Public Health Assistant'} />
        <HeaderControls
          zoneName={selectedZone.zoneName}
          aqi={selectedZone.aqi}
          aqiColor={getAQIColor(selectedZone.aqi)}
          language={language}
          accessibilityMode={accessibilityMode}
          onLanguageChange={setLanguage}
          onA11yChange={setAccessibilityMode}
        />
      </div>
      <HeaderTabStrip tabs={tabs} activeTab={activeTab} onSelectTab={setActiveTab} onTabKeyDown={handleTabKeyDown} registerTabRef={registerTabRef} />
    </header>
  );
});
