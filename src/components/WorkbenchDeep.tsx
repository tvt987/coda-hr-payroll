import { Suspense, lazy, startTransition, useEffect, useState } from 'react';
import {
  loadEmployeesFromStorage,
  saveEmployeesToStorage,
  type EmployeePayrollRecord,
} from '../engines/payroll2026';
import {
  loadCandidatesFromStorage,
  saveCandidatesToStorage,
  type Candidate,
} from '../engines/ats';
import { COPY, type Currency, type Lang, type WorkspaceTab } from '../i18n/translations';
import { BrandLogoIcon } from './Icons';
import type { PayslipTarget } from './PayslipPrintModal';

const PayrollCalculatorView = lazy(() =>
  import('./PayrollCalculatorView').then((m) => ({ default: m.PayrollCalculatorView }))
);
const PitFinalizationView = lazy(() =>
  import('./PitFinalizationView').then((m) => ({ default: m.PitFinalizationView }))
);
const BatchPayrollView = lazy(() =>
  import('./BatchPayrollView').then((m) => ({ default: m.BatchPayrollView }))
);
const SalaryBandHeatmap = lazy(() =>
  import('./SalaryBandHeatmap').then((m) => ({ default: m.SalaryBandHeatmap }))
);
const GlobalEorLab = lazy(() =>
  import('./GlobalEorLab').then((m) => ({ default: m.GlobalEorLab }))
);
const AtsKanbanBoard = lazy(() =>
  import('./AtsKanbanBoard').then((m) => ({ default: m.AtsKanbanBoard }))
);
const AttendanceOtView = lazy(() =>
  import('./AttendanceOtView').then((m) => ({ default: m.AttendanceOtView }))
);
const PricingVietQrView = lazy(() => import('./PricingVietQrView'));
const PayslipPrintModal = lazy(() => import('./PayslipPrintModal'));
const StudioShortcutLegend = lazy(() =>
  import('./StudioShortcutLegend').then((m) => ({ default: m.StudioShortcutLegend }))
);

export interface WorkbenchDeepProps {
  activeTab: WorkspaceTab;
  lang: Lang;
  currency: Currency;
  shortcutLegendOpen: boolean;
  onCloseShortcutLegend: () => void;
  onSelectTab: (tab: WorkspaceTab) => void;
}

export default function WorkbenchDeep({
  activeTab,
  lang,
  currency,
  shortcutLegendOpen,
  onCloseShortcutLegend,
  onSelectTab,
}: WorkbenchDeepProps) {
  const [employees, setEmployees] = useState<EmployeePayrollRecord[]>(() =>
    loadEmployeesFromStorage()
  );
  const [candidates, setCandidates] = useState<Candidate[]>(() => loadCandidatesFromStorage());
  const [payslipTarget, setPayslipTarget] = useState<PayslipTarget | null>(null);

  useEffect(() => {
    saveEmployeesToStorage(employees);
  }, [employees]);

  useEffect(() => {
    saveCandidatesToStorage(candidates);
  }, [candidates]);

  const t = COPY[lang];
  const isVi = lang === 'vi';

  const handleOpenPayslip = (target: PayslipTarget) => {
    startTransition(() => {
      setPayslipTarget(target);
    });
  };

  const handleChangeEmployees = (next: EmployeePayrollRecord[]) => {
    startTransition(() => {
      setEmployees(next);
    });
  };

  const handleChangeCandidates = (next: Candidate[]) => {
    startTransition(() => {
      setCandidates(next);
    });
  };

  const subTabs: Array<{ id: WorkspaceTab; label: string; count?: number }> = [
    { id: 'payroll', label: t.tabs.payroll },
    { id: 'finalization', label: t.tabs.finalization },
    { id: 'batch', label: t.tabs.batch, count: employees.length },
    { id: 'bands', label: t.tabs.bands },
    { id: 'global', label: t.tabs.global },
    { id: 'ats', label: t.tabs.ats, count: candidates.length },
    { id: 'attendance', label: t.tabs.attendance },
    { id: 'pricing', label: t.tabs.pricing },
  ];

  const moduleFallback = (
    <div className="surface-card flex min-h-[360px] items-center justify-center rounded-2xl p-6 font-mono-num text-xs text-[var(--ink-muted)]">
      {isVi ? 'Đang tải phân hệ chuyên sâu...' : 'Loading HRIS module...'}
    </div>
  );

  return (
    <>
      <section
        id="codahr-deep-workbench"
        data-testid="codahr-deep-workbench"
        className="no-print space-y-5 pt-1"
      >
        {/* Secondary Below-the-Fold Deep Module Selector Strip */}
        <div className="surface-card flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5">
          <div className="font-mono-num text-[11px] font-extrabold tracking-wide text-[var(--ink-secondary)] uppercase">
            {isVi ? 'BÀN LÀM VIỆC CHUYÊN SÂU CODAHR' : 'CODAHR DEEP WORKBENCH MODULES'}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {subTabs.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`workbench-tab-${item.id}`}
                  onClick={() => onSelectTab(item.id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                    active
                      ? 'border-blue-700 bg-blue-700 text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:border-blue-500 hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.count !== undefined && (
                    <span
                      className={`font-mono-num rounded px-1 py-0.2 text-[10px] font-extrabold ${
                        active ? 'bg-white/20 text-white' : 'bg-[var(--bg-surface)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <Suspense fallback={moduleFallback}>
          {activeTab === 'payroll' && (
            <PayrollCalculatorView
              lang={lang}
              currency={currency}
              onOpenPayslip={handleOpenPayslip}
            />
          )}

          {activeTab === 'finalization' && (
            <PitFinalizationView employees={employees} lang={lang} currency={currency} />
          )}

          {activeTab === 'batch' && (
            <BatchPayrollView
              employees={employees}
              lang={lang}
              currency={currency}
              onChangeEmployees={handleChangeEmployees}
              onOpenPayslip={handleOpenPayslip}
            />
          )}

          {activeTab === 'bands' && (
            <SalaryBandHeatmap
              employees={employees}
              lang={lang}
              currency={currency}
              onApplyMeritRaises={handleChangeEmployees}
            />
          )}

          {activeTab === 'global' && <GlobalEorLab lang={lang} currency={currency} />}

          {activeTab === 'ats' && (
            <AtsKanbanBoard
              candidates={candidates}
              lang={lang}
              currency={currency}
              onChangeCandidates={handleChangeCandidates}
            />
          )}

          {activeTab === 'attendance' && (
            <AttendanceOtView employees={employees} lang={lang} currency={currency} />
          )}

          {activeTab === 'pricing' && <PricingVietQrView lang={lang} currency={currency} />}
        </Suspense>

        {/* Enterprise Footer */}
        <footer className="mt-8 border-t border-[var(--border-subtle)] pt-5 pb-4">
          <div className="flex flex-col gap-2 text-xs text-[var(--ink-muted)] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2 font-semibold text-[var(--ink-secondary)]">
              <BrandLogoIcon className="h-5 w-5 shrink-0" />
              <span>
                CodaHR v6.0 Enterprise · 3D Law 109/2025 Pavilion, 48M ESOP Escalator, Global EOR & .NET 10 API
              </span>
              <span className="text-[var(--ink-muted)]">·</span>
              <span>{t.footer.builtBy}</span>
            </div>
            <p className="max-w-xl text-[11px] leading-relaxed">{t.footer.disclaimer}</p>
          </div>
        </footer>
      </section>

      {shortcutLegendOpen && (
        <Suspense fallback={null}>
          <StudioShortcutLegend
            open={shortcutLegendOpen}
            lang={lang}
            onClose={onCloseShortcutLegend}
          />
        </Suspense>
      )}

      {payslipTarget && (
        <Suspense fallback={null}>
          <PayslipPrintModal
            target={payslipTarget}
            lang={lang}
            onClose={() => setPayslipTarget(null)}
          />
        </Suspense>
      )}
    </>
  );
}
