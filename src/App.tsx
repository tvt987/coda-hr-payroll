import { Suspense, lazy, startTransition, useEffect, useState } from 'react';
import type { Currency, Lang, Theme, WorkspaceTab } from './i18n/translations';

const CompensationPavilion3DStage = lazy(
  () => import('./components/CompensationPavilion3DStage')
);
const WorkbenchDeep = lazy(() => import('./components/WorkbenchDeep'));
const ProjectDocsDrawer = lazy(() => import('./components/ProjectDocsDrawer'));

const MASTHEAD_TABS: ReadonlyArray<{
  id: WorkspaceTab;
  en: string;
  vi: string;
}> = [
  { id: 'payroll', en: '2026 Payroll', vi: 'Tính lương' },
  { id: 'finalization', en: 'Annual PIT', vi: 'Quyết toán' },
  { id: 'batch', en: 'Batch Ledger', vi: 'Bảng lương' },
  { id: 'bands', en: 'Salary Bands', vi: 'Dải lương' },
  { id: 'global', en: 'EOR & ESOP', vi: 'EOR & ESOP' },
  { id: 'ats', en: 'Kanban ATS', vi: 'Kanban ATS' },
  { id: 'attendance', en: 'Shifts & OT', vi: 'Ca kíp & OT' },
  { id: 'pricing', en: 'VietQR Plans', vi: 'Bảng giá' },
];

export function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('payroll');
  const [lang, setLang] = useState<Lang>('en');
  const [currency, setCurrency] = useState<Currency>('VND');
  const [theme, setTheme] = useState<Theme>('light');
  const [shortcutLegendOpen, setShortcutLegendOpen] = useState<boolean>(false);
  const [deepMounted, setDeepMounted] = useState<boolean>(false);
  const [docsOpen, setDocsOpen] = useState<boolean>(false);
  const [docsMounted, setDocsMounted] = useState<boolean>(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('lang', lang);
  }, [lang]);

  // Defer below-the-fold workbench-deep chunk by 80ms so T=0 fetches <= 3 JS chunks cleanly
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDeepMounted(true);
    }, 80);
    return () => window.clearTimeout(timer);
  }, []);

  // Studio Global Hotkeys (1-6 tabs, L language, ? shortcuts, Esc close)
  useEffect(() => {
    const hotkeys: Record<string, WorkspaceTab> = {
      '1': 'payroll',
      '2': 'finalization',
      '3': 'batch',
      '4': 'bands',
      '5': 'global',
      '6': 'ats',
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShortcutLegendOpen(false);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tgt = e.target as HTMLElement | null;
      if (tgt) {
        const tag = tgt.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tgt.isContentEditable) {
          return;
        }
      }
      if (e.key === '?') {
        e.preventDefault();
        setDeepMounted(true);
        setShortcutLegendOpen((prev) => !prev);
        return;
      }
      if (hotkeys[e.key]) {
        e.preventDefault();
        setDeepMounted(true);
        setActiveTab(hotkeys[e.key]);
        return;
      }
      if (e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setLang((prev) => (prev === 'vi' ? 'en' : 'vi'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const isVi = lang === 'vi';

  const handleSelectTab = (tab: WorkspaceTab) => {
    startTransition(() => {
      setDeepMounted(true);
      setActiveTab(tab);
    });
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* Slim <= 48px Scandinavian Enterprise Masthead (Rule 11 Crisp Opaque Fill) */}
      <header className="no-print sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex h-12 max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-5">
          {/* Brand Identity */}
          <button
            type="button"
            onClick={() => handleSelectTab('payroll')}
            className="flex shrink-0 cursor-pointer items-center gap-2 text-left"
          >
            <svg
              viewBox="0 0 32 32"
              fill="none"
              className="h-7 w-7 shrink-0"
              aria-hidden="true"
            >
              <rect width="32" height="32" rx="8" fill="#1D4ED8" />
              <path d="M9 10.5h14v3.4H12.6v3.2H21v3.4H9V10.5Z" fill="#FFFFFF" />
              <circle cx="22.8" cy="20.5" r="2.6" fill="#10B981" />
            </svg>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-extrabold tracking-tight text-[var(--ink-primary)]">
                CodaHR
              </span>
              <span className="rounded bg-blue-700 px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold text-white">
                v6.0
              </span>
              <span className="hidden text-[11px] font-semibold text-[var(--ink-muted)] 2xl:inline">
                {isVi ? 'Luật 109/2025 · .NET 10' : 'Law 109/2025 · .NET 10'}
              </span>
            </div>
          </button>

          {/* Desktop Navigation Tabs (Zero Ellipsis) */}
          <nav
            aria-label="Primary workspace navigation"
            className="hidden min-w-0 items-center gap-0.5 rounded-lg bg-[var(--bg-elevated)] p-0.5 xl:flex"
          >
            {MASTHEAD_TABS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`nav-${item.id}`}
                  onClick={() => handleSelectTab(item.id)}
                  className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-[11.5px] font-bold transition ${
                    active
                      ? 'bg-[var(--bg-surface)] text-blue-700 shadow-2xs dark:text-blue-400'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {isVi ? item.vi : item.en}
                </button>
              );
            })}
          </nav>

          {/* Right Utility Controls: Docs, EN/VI, VND/USD, Shortcuts, Theme */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              data-testid="project-docs-launcher"
              aria-expanded={docsOpen}
              aria-label={isVi ? 'Mở Tài Liệu & Công Nghệ Dự Án' : 'Open Project Docs & Tech Dossier'}
              onClick={() => {
                setDocsMounted(true);
                setDocsOpen(true);
              }}
              className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-blue-600/40 bg-blue-600/10 px-2 text-[10.5px] font-extrabold text-blue-700 transition hover:border-blue-700 hover:bg-blue-700 hover:text-white sm:gap-1.5 sm:px-2.5 sm:text-[11px] dark:border-blue-400/40 dark:bg-blue-500/15 dark:text-blue-300 dark:hover:bg-blue-600 dark:hover:text-white"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              >
                <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                <path d="M8 7h8" />
                <path d="M8 11h6" />
              </svg>
              <span className="sm:hidden">Docs</span>
              <span className="hidden sm:inline">{isVi ? 'Tài Liệu' : 'Docs & Tech'}</span>
            </button>
            <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5 text-[10.5px] font-extrabold">
              <button
                type="button"
                data-testid="lang-en"
                onClick={() => setLang('en')}
                className={`cursor-pointer rounded px-1.5 py-0.5 transition ${
                  lang === 'en'
                    ? 'bg-[var(--bg-surface)] text-blue-700 shadow-2xs dark:text-blue-400'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                data-testid="lang-vi"
                onClick={() => setLang('vi')}
                className={`cursor-pointer rounded px-1.5 py-0.5 transition ${
                  lang === 'vi'
                    ? 'bg-[var(--bg-surface)] text-blue-700 shadow-2xs dark:text-blue-400'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                VI
              </button>
            </div>

            <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5 text-[10.5px] font-extrabold">
              <button
                type="button"
                data-testid="curr-vnd"
                onClick={() => setCurrency('VND')}
                className={`cursor-pointer rounded px-1.5 py-0.5 transition ${
                  currency === 'VND'
                    ? 'bg-[var(--bg-surface)] text-blue-700 shadow-2xs dark:text-blue-400'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                VND
              </button>
              <button
                type="button"
                data-testid="curr-usd"
                onClick={() => setCurrency('USD')}
                className={`cursor-pointer rounded px-1.5 py-0.5 transition ${
                  currency === 'USD'
                    ? 'bg-[var(--bg-surface)] text-blue-700 shadow-2xs dark:text-blue-400'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                USD
              </button>
            </div>

            <button
              type="button"
              data-testid="shortcut-legend-trigger"
              onClick={() => {
                setDeepMounted(true);
                setShortcutLegendOpen((prev) => !prev);
              }}
              aria-label={isVi ? 'Phím tắt Studio' : 'Studio keyboard shortcuts'}
              className="hidden h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-mono-num text-xs font-extrabold text-blue-700 sm:flex dark:text-blue-400"
            >
              ?
            </button>

            <button
              type="button"
              data-testid="theme-toggle"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              {theme === 'light' ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5" aria-hidden="true">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Compact Scrollable Navigation */}
        <div className="thin-scroll flex max-w-full gap-1.5 overflow-x-auto border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 xl:hidden">
          {MASTHEAD_TABS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`mobile-nav-${item.id}`}
                onClick={() => handleSelectTab(item.id)}
                className={`shrink-0 cursor-pointer whitespace-nowrap rounded-md border px-2.5 py-1 text-[11px] font-bold transition ${
                  active
                    ? 'border-blue-600 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]'
                }`}
              >
                {isVi ? item.vi : item.en}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-[1440px] px-3 py-3 sm:px-5">
        {/* Persistent 3D Scandinavian Porcelain & Mint-Cobalt Pavilion Hero Stage */}
        <div className="no-print">
          <Suspense
            fallback={
              <div className="surface-card mb-5 flex h-[604px] items-center justify-center rounded-2xl font-mono-num text-xs text-[var(--ink-muted)]">
                {isVi
                  ? 'Đang khởi tạo Đài Kiến Trúc 3D Luật 109/2025...'
                  : 'Initializing 3D Law 109/2025 Compensation Pavilion...'}
              </div>
            }
          >
            <CompensationPavilion3DStage
              lang={lang}
              currency={currency}
              activeTab={activeTab}
              onSelectWorkspaceTab={(tab) => handleSelectTab(tab)}
            />
          </Suspense>
        </div>

        {/* Consolidated Below-the-Fold Workbench-Deep Chunk */}
        {deepMounted ? (
          <Suspense
            fallback={
              <div className="surface-card min-h-[760px] rounded-2xl p-6 font-mono-num text-xs text-[var(--ink-muted)]">
                {isVi ? 'Đang tải bàn làm việc chuyên sâu...' : 'Loading HRIS workbench modules...'}
              </div>
            }
          >
            <WorkbenchDeep
              activeTab={activeTab}
              lang={lang}
              currency={currency}
              shortcutLegendOpen={shortcutLegendOpen}
              onCloseShortcutLegend={() => setShortcutLegendOpen(false)}
              onSelectTab={handleSelectTab}
            />
          </Suspense>
        ) : (
          <div className="surface-card min-h-[760px] rounded-2xl p-6" aria-hidden="true" />
        )}
      </main>

      {docsMounted && (
        <Suspense fallback={null}>
          <ProjectDocsDrawer
            lang={lang}
            open={docsOpen}
            onOpenChange={setDocsOpen}
            hideLauncher
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
