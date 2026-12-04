import { Suspense, lazy, useEffect, useState } from 'react';
import {
  loadEmployeesFromStorage,
  saveEmployeesToStorage,
  type EmployeePayrollRecord,
} from './engines/payroll2026';
import {
  loadCandidatesFromStorage,
  saveCandidatesToStorage,
  type Candidate,
} from './engines/ats';
import {
  COPY,
  type Currency,
  type Lang,
  type Theme,
  type WorkspaceTab,
} from './i18n/translations';
import {
  BrandLogoIcon,
  CalculatorIcon,
  ClockIcon,
  CreditCardIcon,
  GlobeIcon,
  GridHeatmapIcon,
  KanbanIcon,
  MoonIcon,
  ReceiptTaxIcon,
  SunIcon,
  TableIcon,
} from './components/Icons';
import { StudioShortcutLegend } from './components/StudioShortcutLegend';
import {
  STUDIO_EVENTS,
  shouldIgnoreKeyboardEvent,
} from './engines/studioRuntime';
import type { PayslipTarget } from './components/PayslipPrintModal';

// Code-split lazy workspace chunks & heavy modals for ultra-lean <40kB entry JS
const PayrollCalculatorView = lazy(() =>
  import('./components/PayrollCalculatorView').then((m) => ({
    default: m.PayrollCalculatorView,
  }))
);
const GlobalPayrollGlobe3DStage = lazy(() => import('./components/GlobalPayrollGlobe3DStage'));
const GlobalEorLab = lazy(() => import('./components/GlobalEorLab'));
const SalaryBandHeatmap = lazy(() => import('./components/SalaryBandHeatmap'));
const AtsKanbanBoard = lazy(() => import('./components/AtsKanbanBoard'));
const PayslipPrintModal = lazy(() => import('./components/PayslipPrintModal'));
const PricingVietQrView = lazy(() => import('./components/PricingVietQrView'));
const PitFinalizationView = lazy(() =>
  import('./components/PitFinalizationView').then((m) => ({ default: m.PitFinalizationView }))
);
const BatchPayrollView = lazy(() =>
  import('./components/BatchPayrollView').then((m) => ({ default: m.BatchPayrollView }))
);
const AttendanceOtView = lazy(() =>
  import('./components/AttendanceOtView').then((m) => ({ default: m.AttendanceOtView }))
);

function WorkspaceSkeleton() {
  return (
    <div className="space-y-4 py-2" aria-busy="true" aria-label="Loading workspace module">
      <div className="surface-card h-24 animate-pulse rounded-2xl" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="surface-card h-20 animate-pulse rounded-xl" />
        <div className="surface-card h-20 animate-pulse rounded-xl" />
        <div className="surface-card h-20 animate-pulse rounded-xl" />
        <div className="surface-card h-20 animate-pulse rounded-xl" />
      </div>
      <div className="surface-card h-64 animate-pulse rounded-2xl" />
    </div>
  );
}

export function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('payroll');
  const [lang, setLang] = useState<Lang>('vi');
  const [currency, setCurrency] = useState<Currency>('VND');
  const [theme, setTheme] = useState<Theme>('light');
  const [employees, setEmployees] = useState<EmployeePayrollRecord[]>(() =>
    loadEmployeesFromStorage()
  );
  const [candidates, setCandidates] = useState<Candidate[]>(() => loadCandidatesFromStorage());
  const [payslipTarget, setPayslipTarget] = useState<PayslipTarget | null>(null);
  const [shortcutLegendOpen, setShortcutLegendOpen] = useState<boolean>(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('lang', lang);
  }, [lang]);

  useEffect(() => {
    saveEmployeesToStorage(employees);
  }, [employees]);

  useEffect(() => {
    saveCandidatesToStorage(candidates);
  }, [candidates]);

  // Wave 9 VIP Pro Studio Global Keyboard Shortcuts
  useEffect(() => {
    const tabHotkeys: Record<string, WorkspaceTab> = {
      '1': 'payroll',
      '2': 'finalization',
      '3': 'batch',
      '4': 'bands',
      '5': 'global',
      '6': 'ats',
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShortcutLegendOpen((open) => (open ? false : open));
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        shouldIgnoreKeyboardEvent(
          target,
          e.key,
          e.ctrlKey || e.metaKey || e.altKey
        )
      ) {
        return;
      }
      if (e.key === '?') {
        e.preventDefault();
        setShortcutLegendOpen((open) => !open);
        return;
      }
      const mappedTab = tabHotkeys[e.key];
      if (mappedTab) {
        e.preventDefault();
        setActiveTab(mappedTab);
        return;
      }
      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent(STUDIO_EVENTS.toggleSim));
        return;
      }
      const lower = e.key.toLowerCase();
      if (lower === 'r') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent(STUDIO_EVENTS.resetCamera));
        return;
      }
      if (lower === 'l') {
        e.preventDefault();
        setLang((prev) => (prev === 'vi' ? 'en' : 'vi'));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const t = COPY[lang];

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    icon: typeof CalculatorIcon;
    badge?: number | string;
  }> = [
    { id: 'payroll', label: t.tabs.payroll, icon: CalculatorIcon },
    { id: 'finalization', label: t.tabs.finalization, icon: ReceiptTaxIcon },
    { id: 'batch', label: t.tabs.batch, icon: TableIcon, badge: employees.length },
    { id: 'bands', label: t.tabs.bands, icon: GridHeatmapIcon },
    { id: 'global', label: t.tabs.global, icon: GlobeIcon, badge: 'v5.0' },
    { id: 'ats', label: t.tabs.ats, icon: KanbanIcon, badge: candidates.length },
    { id: 'attendance', label: t.tabs.attendance, icon: ClockIcon },
    { id: 'pricing', label: t.tabs.pricing, icon: CreditCardIcon },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink-primary)] transition-colors duration-200">
      {/* Main Interactive Workspace (hidden when printing Formal A4 Payslip) */}
      <div className="no-print flex min-h-screen flex-col">
        {/* Sticky Top Navigation Bar */}
        <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
            {/* Brand */}
            <button
              type="button"
              onClick={() => setActiveTab('payroll')}
              className="flex shrink-0 cursor-pointer items-center gap-2.5 text-left"
            >
              <BrandLogoIcon className="h-8 w-8 shrink-0" />
              <div className="leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-extrabold tracking-tight text-[var(--ink-primary)]">
                    CodaHR
                  </span>
                  <span className="rounded bg-blue-700 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                    v5.0 3D
                  </span>
                </div>
                <span className="hidden text-[11px] font-medium text-[var(--ink-muted)] sm:block">
                  {t.brandSubtitle}
                </span>
              </div>
            </button>

            {/* Desktop Workspace Navigation */}
            <nav
              aria-label="Primary workspace navigation"
              className="hidden items-center gap-0.5 rounded-xl bg-[var(--bg-elevated)] p-1 xl:flex"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`nav-${item.id}`}
                    onClick={() => setActiveTab(item.id)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                      active
                        ? 'bg-[var(--bg-surface)] text-blue-700 shadow-2xs dark:text-blue-400'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{item.label}</span>
                    {item.badge !== undefined && (
                      <span
                        className={`font-mono-num rounded-md px-1.5 py-0.2 text-[9px] font-extrabold ${
                          item.badge === 'v5.0'
                            ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                            : active
                              ? 'bg-blue-600/12 text-blue-700 dark:text-blue-300'
                              : 'bg-[var(--bg-surface)] text-[var(--ink-muted)]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Right Utility Controls: VI/EN, VND/USD, Light/Dark */}
            <div className="flex shrink-0 items-center gap-1.5">
              {/* Language Switch */}
              <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  data-testid="lang-vi"
                  onClick={() => setLang('vi')}
                  className={`cursor-pointer rounded-md px-2 py-1 transition ${
                    lang === 'vi'
                      ? 'bg-[var(--bg-surface)] text-blue-700 shadow-2xs dark:text-blue-400'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  VI
                </button>
                <button
                  type="button"
                  data-testid="lang-en"
                  onClick={() => setLang('en')}
                  className={`cursor-pointer rounded-md px-2 py-1 transition ${
                    lang === 'en'
                      ? 'bg-[var(--bg-surface)] text-blue-700 shadow-2xs dark:text-blue-400'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  EN
                </button>
              </div>

              {/* Currency Switch */}
              <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  data-testid="curr-vnd"
                  onClick={() => setCurrency('VND')}
                  className={`cursor-pointer rounded-md px-2 py-1 transition ${
                    currency === 'VND'
                      ? 'bg-[var(--bg-surface)] text-blue-700 shadow-2xs dark:text-blue-400'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  VNĐ
                </button>
                <button
                  type="button"
                  data-testid="curr-usd"
                  onClick={() => setCurrency('USD')}
                  className={`cursor-pointer rounded-md px-2 py-1 transition ${
                    currency === 'USD'
                      ? 'bg-[var(--bg-surface)] text-blue-700 shadow-2xs dark:text-blue-400'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  USD
                </button>
              </div>

              {/* Keyboard Shortcuts Legend Pill */}
              <button
                type="button"
                data-testid="shortcut-legend-trigger"
                onClick={() => setShortcutLegendOpen((prev) => !prev)}
                aria-label={lang === 'vi' ? 'Phím tắt Studio (?)' : 'Studio keyboard shortcuts (?)'}
                title={lang === 'vi' ? 'Phím tắt Studio (?)' : 'Studio shortcuts (?)'}
                className="hidden h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-mono-num text-xs font-extrabold text-blue-700 transition hover:border-blue-500 sm:flex dark:text-blue-400"
              >
                ?
              </button>

              {/* Theme Toggle */}
              <button
                type="button"
                data-testid="theme-toggle"
                onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
                aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              >
                {theme === 'light' ? (
                  <MoonIcon className="h-4 w-4" />
                ) : (
                  <SunIcon className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* Mobile / Tablet Navigation Bar */}
          <div className="thin-scroll flex gap-1.5 overflow-x-auto border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 xl:hidden">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`mobile-nav-${item.id}`}
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'border-blue-600 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="font-mono-num text-[10px] opacity-80">({item.badge})</span>
                  )}
                </button>
              );
            })}
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {activeTab === 'payroll' && (
            <>
              <Suspense
                fallback={
                  <div className="surface-card mb-6 flex h-[420px] items-center justify-center rounded-2xl font-mono-num text-xs text-[var(--ink-muted)]">
                    {lang === 'vi'
                      ? 'Đang khởi tạo 3D Global Payroll Globe & Tháp ESOP...'
                      : 'Initializing 3D Global Payroll Globe & ESOP Monolith...'}
                  </div>
                }
              >
                <GlobalPayrollGlobe3DStage
                  lang={lang}
                  currency={currency}
                  onJumpToGlobalLab={() => setActiveTab('global')}
                />
              </Suspense>
              <Suspense fallback={<WorkspaceSkeleton />}>
                <PayrollCalculatorView
                  lang={lang}
                  currency={currency}
                  onOpenPayslip={setPayslipTarget}
                />
              </Suspense>
            </>
          )}

          <Suspense fallback={<WorkspaceSkeleton />}>
            {activeTab === 'finalization' && (
              <PitFinalizationView employees={employees} lang={lang} currency={currency} />
            )}

            {activeTab === 'batch' && (
              <BatchPayrollView
                employees={employees}
                lang={lang}
                currency={currency}
                onChangeEmployees={setEmployees}
                onOpenPayslip={setPayslipTarget}
              />
            )}

            {activeTab === 'bands' && (
              <SalaryBandHeatmap
                employees={employees}
                lang={lang}
                currency={currency}
                onApplyMeritRaises={setEmployees}
              />
            )}

            {activeTab === 'global' && <GlobalEorLab lang={lang} currency={currency} />}

            {activeTab === 'ats' && (
              <AtsKanbanBoard
                candidates={candidates}
                lang={lang}
                currency={currency}
                onChangeCandidates={setCandidates}
              />
            )}

            {activeTab === 'attendance' && (
              <AttendanceOtView employees={employees} lang={lang} currency={currency} />
            )}

            {activeTab === 'pricing' && (
              <PricingVietQrView lang={lang} currency={currency} />
            )}
          </Suspense>
        </main>

        {/* Compact Enterprise Footer */}
        <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] py-5">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 text-xs text-[var(--ink-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <div className="flex items-center gap-2 font-semibold text-[var(--ink-secondary)]">
              <BrandLogoIcon className="h-5 w-5" />
              <span>CodaHR v5.0 Enterprise · 3D Global Payroll Globe, ESOP Monolith, Vietnam HRIS & .NET 10 API</span>
              <span className="text-[var(--ink-muted)]">·</span>
              <span>{t.footer.builtBy}</span>
            </div>
            <p className="max-w-xl text-[11px] leading-relaxed">{t.footer.disclaimer}</p>
          </div>
        </footer>
      </div>

      <StudioShortcutLegend
        open={shortcutLegendOpen}
        lang={lang}
        onClose={() => setShortcutLegendOpen(false)}
      />

      {/* Lazy-Loaded Printable Formal A4 Payslip Modal */}
      {payslipTarget && (
        <Suspense fallback={null}>
          <PayslipPrintModal
            target={payslipTarget}
            lang={lang}
            onClose={() => setPayslipTarget(null)}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
