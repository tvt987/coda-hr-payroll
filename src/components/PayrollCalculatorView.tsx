import { startTransition, useDeferredValue, useMemo, useState } from 'react';
import {
  REGIONAL_MIN_WAGE_2026,
  calculateGrossToNet,
  getBhtnCeiling,
  solveNetToGross,
  type PayrollResult,
  type PitBracketSlice,
  type RegionCode,
} from '../engines/payroll2026';
import {
  COPY,
  formatMoney,
  formatPercent,
  type Currency,
  type Lang,
} from '../i18n/translations';
import {
  BuildingIcon,
  PrinterIcon,
  ShieldCheckIcon,
  TrendDownIcon,
} from './Icons';
import type { PayslipTarget } from './PayslipModal';

interface PayrollCalculatorViewProps {
  lang: Lang;
  currency: Currency;
  onOpenPayslip: (target: PayslipTarget) => void;
}

const SALARY_PRESETS = [22_000_000, 38_000_000, 55_000_000, 85_000_000, 120_000_000];
const REGIONS: RegionCode[] = ['I', 'II', 'III', 'IV'];

function formatBracketLabel(slice: PitBracketSlice, aboveWord: string): string {
  const minM = slice.min / 1_000_000;
  if (slice.max === null) {
    return `${aboveWord} ${minM}M`;
  }
  const maxM = slice.max / 1_000_000;
  return `${minM}M – ${maxM}M`;
}

export function PayrollCalculatorView({
  lang,
  currency,
  onOpenPayslip,
}: PayrollCalculatorViewProps) {
  const [mode, setMode] = useState<'gross_to_net' | 'net_to_gross'>('gross_to_net');
  const [salaryAmount, setSalaryAmount] = useState<number>(55_000_000);
  const [dependents, setDependents] = useState<number>(1);
  const [region, setRegion] = useState<RegionCode>('I');
  const [insuranceMode, setInsuranceMode] = useState<'full' | 'custom'>('full');
  const [customInsBase, setCustomInsBase] = useState<number>(25_000_000);
  const [nonTaxableAllowance, setNonTaxableAllowance] = useState<number>(0);

  const th = COPY[lang].hero;
  const t = COPY[lang].calc;

  const deferredSalary = useDeferredValue(salaryAmount);
  const deferredDependents = useDeferredValue(dependents);
  const deferredCustomIns = useDeferredValue(customInsBase);
  const deferredAllowance = useDeferredValue(nonTaxableAllowance);

  const result: PayrollResult = useMemo(() => {
    const common = {
      dependents: deferredDependents,
      region,
      insuranceMode,
      customInsuranceBase: insuranceMode === 'custom' ? deferredCustomIns : undefined,
      nonTaxableAllowance: deferredAllowance,
    };
    if (mode === 'gross_to_net') {
      return calculateGrossToNet({ grossSalary: deferredSalary, ...common });
    }
    return solveNetToGross(deferredSalary, common);
  }, [
    mode,
    deferredSalary,
    deferredDependents,
    region,
    insuranceMode,
    deferredCustomIns,
    deferredAllowance,
  ]);

  const grossForRatio = Math.max(1, result.grossSalary);
  const netPct = (result.net2026 / grossForRatio) * 100;
  const insPct = (result.employeeInsurance.total / grossForRatio) * 100;
  const taxPct = (result.pit2026 / grossForRatio) * 100;

  const handleOpenCalculatorPayslip = () => {
    startTransition(() => {
      onOpenPayslip({
        code: 'CHR-SIM01',
        fullName: lang === 'vi' ? 'Mô phỏng Cá nhân (Luật 2026)' : 'Individual Simulation (2026 Law)',
        title: mode === 'gross_to_net' ? 'Gross → Net Simulation' : 'Net → Gross Inverse Solver',
        department: 'CodaHR Executive',
        bankLast4: '4012',
        payroll: result,
      });
    });
  };

  return (
    <div className="space-y-6">
      {/* Compact Executive Hero Header Strip */}
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-600/20 bg-blue-600/8 px-3 py-1 text-[11px] font-bold tracking-wide text-blue-700 dark:text-blue-400">
            <ShieldCheckIcon className="h-3.5 w-3.5" />
            <span>{th.eyebrow}</span>
          </div>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-[28px] sm:leading-tight">
            {th.title}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
            {th.subtitle}
          </p>
        </div>

        {/* 3 Compact Statutory Callout Chips */}
        <div className="grid grid-cols-3 gap-2.5 lg:shrink-0">
          <div className="surface-card rounded-xl px-3.5 py-2.5">
            <p className="text-[10px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
              {th.chip1Label}
            </p>
            <p className="font-mono-num mt-0.5 text-sm font-bold text-blue-700 dark:text-blue-400">
              {th.chip1Val}
            </p>
          </div>
          <div className="surface-card rounded-xl px-3.5 py-2.5">
            <p className="text-[10px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
              {th.chip2Label}
            </p>
            <p className="font-mono-num mt-0.5 text-sm font-bold text-emerald-700 dark:text-emerald-400">
              {th.chip2Val}
            </p>
          </div>
          <div className="surface-card rounded-xl px-3.5 py-2.5">
            <p className="text-[10px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
              {th.chip3Label}
            </p>
            <p className="font-mono-num mt-0.5 text-sm font-bold text-[var(--ink-primary)]">
              {th.chip3Val}
            </p>
          </div>
        </div>
      </section>

      {/* Primary Above-the-Fold Split Payroll Cockpit */}
      <section className="grid gap-5 lg:grid-cols-12">
        {/* LEFT: Interactive Input Controls */}
        <div className="surface-card flex flex-col justify-between rounded-2xl p-5 lg:col-span-5">
          <div className="space-y-4">
            {/* Mode Switcher: Gross->Net vs Net->Gross */}
            <div className="grid grid-cols-2 rounded-xl bg-[var(--bg-elevated)] p-1">
              <button
                type="button"
                data-testid="mode-gross-to-net"
                onClick={() => setMode('gross_to_net')}
                className={`cursor-pointer rounded-lg py-2 text-xs font-bold transition ${
                  mode === 'gross_to_net'
                    ? 'bg-blue-700 text-white shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {t.modeGrossToNet}
              </button>
              <button
                type="button"
                data-testid="mode-net-to-gross"
                onClick={() => setMode('net_to_gross')}
                className={`cursor-pointer rounded-lg py-2 text-xs font-bold transition ${
                  mode === 'net_to_gross'
                    ? 'bg-blue-700 text-white shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {t.modeNetToGross}
              </button>
            </div>

            {/* Primary Salary Input */}
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="payroll-salary-input"
                  className="text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  {mode === 'gross_to_net' ? t.grossLabel : t.netTargetLabel}
                </label>
                <span className="font-mono-num text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                  {formatMoney(salaryAmount, currency, lang)}
                </span>
              </div>
              <div className="relative mt-1.5">
                <input
                  id="payroll-salary-input"
                  data-testid="salary-input"
                  type="number"
                  min={0}
                  max={1_000_000_000}
                  step={500_000}
                  value={salaryAmount}
                  onChange={(e) => setSalaryAmount(Math.max(0, Number(e.target.value) || 0))}
                  className="input-field font-mono-num w-full rounded-xl py-2.5 pr-14 pl-3.5 text-lg font-bold"
                />
                <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-xs font-bold text-[var(--ink-muted)]">
                  VNĐ
                </span>
              </div>

              {/* Quick Salary Presets */}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SALARY_PRESETS.map((preset) => {
                  const active = salaryAmount === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setSalaryAmount(preset)}
                      className={`font-mono-num cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                        active
                          ? 'border-blue-600 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {preset / 1_000_000}M
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dependents & Tax-Exempt Allowance Row */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="block text-xs font-semibold text-[var(--ink-secondary)]">
                  {t.dependents}
                </span>
                <div className="mt-1.5 flex items-center justify-between rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1.5">
                  <button
                    type="button"
                    data-testid="dep-minus"
                    onClick={() => setDependents((d) => Math.max(0, d - 1))}
                    aria-label="Decrease dependents"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-[var(--bg-elevated)] text-sm font-bold text-[var(--ink-primary)] transition hover:bg-[var(--bg-hover)]"
                  >
                    −
                  </button>
                  <span
                    data-testid="dep-count"
                    className="font-mono-num text-sm font-bold text-[var(--ink-primary)]"
                  >
                    {dependents}
                  </span>
                  <button
                    type="button"
                    data-testid="dep-plus"
                    onClick={() => setDependents((d) => Math.min(10, d + 1))}
                    aria-label="Increase dependents"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-[var(--bg-elevated)] text-sm font-bold text-[var(--ink-primary)] transition hover:bg-[var(--bg-hover)]"
                  >
                    +
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="payroll-allowance-input"
                  className="block text-xs leading-snug font-semibold text-[var(--ink-secondary)]"
                >
                  {t.allowanceLabel}
                </label>
                <input
                  id="payroll-allowance-input"
                  type="number"
                  min={0}
                  step={100_000}
                  value={nonTaxableAllowance}
                  onChange={(e) => setNonTaxableAllowance(Math.max(0, Number(e.target.value) || 0))}
                  className="input-field font-mono-num mt-1.5 w-full rounded-xl px-3 py-2 text-xs font-semibold"
                />
              </div>
            </div>

            {/* Region I - IV Selector (Decree 293/2025) */}
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ink-secondary)]">{t.region}</span>
                <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                  {t.bhtnCapLabel}: {formatMoney(getBhtnCeiling(region), currency, lang, true)}
                </span>
              </div>
              <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                {REGIONS.map((r) => {
                  const active = region === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      data-testid={`region-${r}`}
                      onClick={() => setRegion(r)}
                      className={`cursor-pointer rounded-xl border px-2 py-2 text-center transition ${
                        active
                          ? 'border-blue-600 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <span className="block text-xs font-extrabold">
                        {lang === 'vi' ? `Vùng ${r}` : `Reg ${r}`}
                      </span>
                      <span className="font-mono-num mt-0.5 block text-[10px] opacity-80">
                        {(REGIONAL_MIN_WAGE_2026[r] / 1_000_000).toFixed(2)}M
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Insurance Base Mode */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
              <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                {t.insuranceBase}
              </span>
              <div className="inline-flex rounded-lg bg-[var(--bg-elevated)] p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setInsuranceMode('full')}
                  className={`cursor-pointer rounded-md px-2.5 py-1 transition ${
                    insuranceMode === 'full'
                      ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xs'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  {t.insFull}
                </button>
                <button
                  type="button"
                  onClick={() => setInsuranceMode('custom')}
                  className={`cursor-pointer rounded-md px-2.5 py-1 transition ${
                    insuranceMode === 'custom'
                      ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xs'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  {t.insCustom}
                </button>
              </div>
              {insuranceMode === 'custom' && (
                <input
                  type="number"
                  min={0}
                  step={500_000}
                  value={customInsBase}
                  aria-label={t.customBaseLabel}
                  onChange={(e) => setCustomInsBase(Math.max(0, Number(e.target.value) || 0))}
                  className="input-field font-mono-num mt-1 w-full rounded-xl px-3 py-2 text-xs font-semibold"
                />
              )}
            </div>
          </div>
        </div>

        {/* RIGHT: Live Executive Output Dashboard */}
        <div className="surface-card flex flex-col justify-between rounded-2xl p-5 lg:col-span-7">
          <div>
            {/* Primary Output Header */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold tracking-wide text-[var(--ink-muted)] uppercase">
                  {mode === 'gross_to_net' ? t.netHeadline : t.solvedGrossHeadline}
                </p>
                <p
                  data-testid="primary-payroll-output"
                  className="font-mono-num mt-1 text-3xl font-extrabold tracking-tight text-blue-700 sm:text-4xl dark:text-blue-400"
                >
                  {formatMoney(
                    mode === 'gross_to_net' ? result.net2026 : result.grossSalary,
                    currency,
                    lang
                  )}
                </p>
              </div>
              <button
                type="button"
                data-testid="open-payslip-btn"
                onClick={handleOpenCalculatorPayslip}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-blue-800"
              >
                <PrinterIcon className="h-4 w-4" />
                <span>{t.openPayslip}</span>
              </button>
            </div>

            {/* Emerald Highlight Banner: 2026 Law Tax Savings vs Legacy 2025 */}
            <div
              data-testid="tax-savings-banner"
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-600/25 bg-emerald-600/8 px-4 py-3"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                  <TrendDownIcon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                    {t.savingBannerTitle}
                  </p>
                  <p className="text-[11px] text-emerald-700/85 dark:text-emerald-400/85">
                    {result.pit2026 === 0
                      ? t.noTaxNote
                      : `2026 PIT ${formatMoney(result.pit2026, currency, lang)} vs 2025 ${formatMoney(result.pit2025, currency, lang)}`}
                  </p>
                </div>
              </div>
              <div className="text-left sm:text-right">
                <p className="font-mono-num text-lg font-extrabold text-emerald-700 dark:text-emerald-400">
                  +{formatMoney(result.monthlyTaxSaving, currency, lang)}
                  <span className="ml-1 text-[11px] font-semibold">{t.perMonth}</span>
                </p>
                <p className="font-mono-num text-[11px] font-semibold text-emerald-700/80 dark:text-emerald-400/80">
                  +{formatMoney(result.annualTaxSaving, currency, lang)} {t.perYear}
                  {result.savingPercentVs2025 > 0 && (
                    <span className="ml-1.5 rounded bg-emerald-600/15 px-1.5 py-0.5 text-[10px] font-bold">
                      -{formatPercent(result.savingPercentVs2025)} PIT
                    </span>
                  )}
                </p>
              </div>
            </div>

            {/* Visual Stacked Proportion Bar */}
            <div className="mt-5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ink-secondary)]">{t.composition}</span>
                <div className="font-mono-num flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                    <span className="h-2 w-2 rounded-full bg-emerald-600" />
                    {t.netShare} {formatPercent(netPct)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-blue-700 dark:text-blue-400">
                    <span className="h-2 w-2 rounded-full bg-blue-600" />
                    {t.insShare} {formatPercent(insPct)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-orange-600 dark:text-orange-400">
                    <span className="h-2 w-2 rounded-full bg-orange-500" />
                    {t.taxShare} {formatPercent(taxPct)}
                  </span>
                </div>
              </div>
              <div className="mt-2 flex h-3 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                <div
                  className="bg-emerald-600 transition-all duration-300"
                  style={{ width: `${Math.max(0, Math.min(100, netPct))}%` }}
                />
                <div
                  className="bg-blue-600 transition-all duration-300"
                  style={{ width: `${Math.max(0, Math.min(100, insPct))}%` }}
                />
                <div
                  className="bg-orange-500 transition-all duration-300"
                  style={{ width: `${Math.max(0, Math.min(100, taxPct))}%` }}
                />
              </div>

              {/* Compact Statutory Deduction Telemetry Strip */}
              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 px-3.5 py-2.5 text-[11px]">
                <div>
                  <span className="block text-[10px] font-semibold text-[var(--ink-muted)]">
                    {lang === 'vi' ? 'Tổng giảm trừ 2026' : '2026 Deductions'}
                  </span>
                  <span className="font-mono-num font-bold text-[var(--ink-primary)]">
                    {formatMoney(result.totalDeduction2026, currency, lang, true)}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-semibold text-[var(--ink-muted)]">
                    {lang === 'vi' ? 'Thu nhập tính thuế' : 'Taxable Income'}
                  </span>
                  <span className="font-mono-num font-bold text-[var(--ink-primary)]">
                    {formatMoney(result.taxableIncome2026, currency, lang, true)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="block text-[10px] font-semibold text-[var(--ink-muted)]">
                    {lang === 'vi' ? 'Thuế suất thực tế' : 'Effective PIT'}
                  </span>
                  <span className="font-mono-num font-bold text-orange-600 dark:text-orange-400">
                    {formatPercent(result.effectiveTaxRate2026, 2)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 4 Summary Metric Tiles */}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="surface-elevated rounded-xl p-3">
              <p className="text-[10px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
                {t.grossSalary}
              </p>
              <p className="font-mono-num mt-1 text-sm font-bold text-[var(--ink-primary)]">
                {formatMoney(result.grossSalary, currency, lang)}
              </p>
            </div>
            <div className="surface-elevated rounded-xl p-3">
              <p className="text-[10px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
                {t.empInsurance}
              </p>
              <p className="font-mono-num mt-1 text-sm font-bold text-blue-700 dark:text-blue-400">
                -{formatMoney(result.employeeInsurance.total, currency, lang)}
              </p>
            </div>
            <div className="surface-elevated rounded-xl p-3">
              <p className="text-[10px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
                {t.pit2026}
              </p>
              <p className="font-mono-num mt-1 text-sm font-bold text-orange-600 dark:text-orange-400">
                -{formatMoney(result.pit2026, currency, lang)}
              </p>
            </div>
            <div className="surface-elevated rounded-xl p-3">
              <p className="text-[10px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
                {t.employerCost}
              </p>
              <p className="font-mono-num mt-1 text-sm font-bold text-[var(--ink-primary)]">
                {formatMoney(result.employer.totalEmployerCost, currency, lang)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Side-by-Side Statutory Delta Table: 2026 Law vs Legacy 2025 */}
      <section className="surface-card overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-5 py-4">
          <h2 className="text-sm font-extrabold tracking-tight text-[var(--ink-primary)]">
            {t.sideBySideTitle}
          </h2>
          <span className="font-mono-num rounded-full bg-emerald-600/10 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
            +{formatMoney(result.annualTaxSaving, currency, lang)} {t.perYear}
          </span>
        </div>
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[11px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
                <th className="px-5 py-3">{t.colMetric}</th>
                <th className="px-4 py-3 text-right text-blue-700 dark:text-blue-400">{t.colLaw2026}</th>
                <th className="px-4 py-3 text-right">{t.colLaw2025}</th>
                <th className="px-5 py-3 text-right text-emerald-700 dark:text-emerald-400">{t.colDelta}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              <tr>
                <td className="px-5 py-3 font-medium text-[var(--ink-secondary)]">{t.rowIncomeBeforeTax}</td>
                <td className="font-mono-num px-4 py-3 text-right font-semibold">{formatMoney(result.incomeBeforeTax, currency, lang)}</td>
                <td className="font-mono-num px-4 py-3 text-right text-[var(--ink-muted)]">{formatMoney(result.incomeBeforeTax, currency, lang)}</td>
                <td className="font-mono-num px-5 py-3 text-right text-[var(--ink-muted)]">—</td>
              </tr>
              <tr>
                <td className="px-5 py-3 font-medium text-[var(--ink-secondary)]">{t.rowSelfDed}</td>
                <td className="font-mono-num px-4 py-3 text-right font-semibold">{formatMoney(result.selfDeduction2026, currency, lang)}</td>
                <td className="font-mono-num px-4 py-3 text-right text-[var(--ink-muted)]">{formatMoney(result.selfDeduction2025, currency, lang)}</td>
                <td className="font-mono-num px-5 py-3 text-right font-semibold text-emerald-700 dark:text-emerald-400">
                  +{formatMoney(result.selfDeduction2026 - result.selfDeduction2025, currency, lang)}
                </td>
              </tr>
              <tr>
                <td className="px-5 py-3 font-medium text-[var(--ink-secondary)]">
                  {t.rowDepDed} ({dependents})
                </td>
                <td className="font-mono-num px-4 py-3 text-right font-semibold">{formatMoney(result.dependentDeduction2026, currency, lang)}</td>
                <td className="font-mono-num px-4 py-3 text-right text-[var(--ink-muted)]">{formatMoney(result.dependentDeduction2025, currency, lang)}</td>
                <td className="font-mono-num px-5 py-3 text-right font-semibold text-emerald-700 dark:text-emerald-400">
                  +{formatMoney(result.dependentDeduction2026 - result.dependentDeduction2025, currency, lang)}
                </td>
              </tr>
              <tr>
                <td className="px-5 py-3 font-medium text-[var(--ink-secondary)]">{t.rowTaxable}</td>
                <td className="font-mono-num px-4 py-3 text-right font-semibold">{formatMoney(result.taxableIncome2026, currency, lang)}</td>
                <td className="font-mono-num px-4 py-3 text-right text-[var(--ink-muted)]">{formatMoney(result.taxableIncome2025, currency, lang)}</td>
                <td className="font-mono-num px-5 py-3 text-right font-semibold text-emerald-700 dark:text-emerald-400">
                  -{formatMoney(Math.max(0, result.taxableIncome2025 - result.taxableIncome2026), currency, lang)}
                </td>
              </tr>
              <tr className="bg-orange-500/5">
                <td className="px-5 py-3 font-bold text-[var(--ink-primary)]">{t.rowPit}</td>
                <td className="font-mono-num px-4 py-3 text-right font-extrabold text-orange-600 dark:text-orange-400">
                  {formatMoney(result.pit2026, currency, lang)}
                </td>
                <td className="font-mono-num px-4 py-3 text-right font-semibold text-[var(--ink-muted)]">
                  {formatMoney(result.pit2025, currency, lang)}
                </td>
                <td className="font-mono-num px-5 py-3 text-right font-extrabold text-emerald-700 dark:text-emerald-400">
                  -{formatMoney(result.monthlyTaxSaving, currency, lang)}
                </td>
              </tr>
              <tr>
                <td className="px-5 py-3 font-medium text-[var(--ink-secondary)]">{t.rowEffRate}</td>
                <td className="font-mono-num px-4 py-3 text-right font-semibold">{formatPercent(result.effectiveTaxRate2026, 2)}</td>
                <td className="font-mono-num px-4 py-3 text-right text-[var(--ink-muted)]">{formatPercent(result.effectiveTaxRate2025, 2)}</td>
                <td className="font-mono-num px-5 py-3 text-right font-semibold text-emerald-700 dark:text-emerald-400">
                  -{formatPercent(Math.max(0, result.effectiveTaxRate2025 - result.effectiveTaxRate2026), 2)}
                </td>
              </tr>
              <tr className="bg-blue-600/5">
                <td className="px-5 py-3.5 font-extrabold text-[var(--ink-primary)]">{t.rowNet}</td>
                <td className="font-mono-num px-4 py-3.5 text-right text-sm font-extrabold text-blue-700 dark:text-blue-400">
                  {formatMoney(result.net2026, currency, lang)}
                </td>
                <td className="font-mono-num px-4 py-3.5 text-right font-semibold text-[var(--ink-muted)]">
                  {formatMoney(result.net2025, currency, lang)}
                </td>
                <td className="font-mono-num px-5 py-3.5 text-right text-sm font-extrabold text-emerald-700 dark:text-emerald-400">
                  +{formatMoney(result.monthlyTaxSaving, currency, lang)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Dual Progressive Bracket Schedules: 2026 (5 Tiers) vs Legacy 2025 (7 Tiers) */}
      <section className="grid gap-5 lg:grid-cols-2">
        {/* 2026 5-Bracket Schedule */}
        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[var(--ink-primary)]">{t.bracket2026Title}</h3>
            <span className="rounded-md bg-blue-600/10 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-400">
              NEW 2026
            </span>
          </div>
          <div className="mt-4 space-y-2.5">
            {result.pit2026Breakdown.map((b) => {
              const active = b.taxableInBracket > 0;
              const widthPct =
                result.taxableIncome2026 > 0
                  ? Math.min(100, (b.taxableInBracket / result.taxableIncome2026) * 100)
                  : 0;
              return (
                <div
                  key={b.level}
                  className={`rounded-xl border px-3.5 py-2.5 text-xs transition ${
                    active
                      ? 'border-blue-600/30 bg-blue-600/5'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num inline-flex h-5 w-5 items-center justify-center rounded-md bg-blue-700 text-[10px] font-bold text-white">
                        {b.level}
                      </span>
                      <span className="font-semibold text-[var(--ink-primary)]">
                        {formatBracketLabel(b, t.above)}
                      </span>
                      <span className="font-mono-num rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-bold text-blue-700 ring-1 ring-[var(--border-subtle)] dark:text-blue-400">
                        {Math.round(b.rate * 100)}%
                      </span>
                    </div>
                    <div className="font-mono-num text-right">
                      <span className="font-bold text-[var(--ink-primary)]">
                        {formatMoney(b.taxAmount, currency, lang)}
                      </span>
                      <span className="ml-2 text-[10px] text-[var(--ink-muted)]">
                        ({formatMoney(b.taxableInBracket, currency, lang, true)})
                      </span>
                    </div>
                  </div>
                  {active && (
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
                      <div
                        className="h-full rounded-full bg-blue-600"
                        style={{ width: `${Math.max(4, widthPct)}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Legacy 2025 7-Bracket Reference */}
        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[var(--ink-primary)]">{t.bracket2025Title}</h3>
            <span className="rounded-md bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink-muted)]">
              LEGACY 2025
            </span>
          </div>
          <div className="mt-4 space-y-2">
            {result.pit2025Breakdown.map((b) => {
              const active = b.taxableInBracket > 0;
              return (
                <div
                  key={b.level}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs ${
                    active
                      ? 'border-orange-500/25 bg-orange-500/5'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 opacity-65'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num inline-flex h-5 w-5 items-center justify-center rounded-md bg-slate-600 text-[10px] font-bold text-white">
                      {b.level}
                    </span>
                    <span className="font-medium text-[var(--ink-secondary)]">
                      {formatBracketLabel(b, t.above)}
                    </span>
                    <span className="font-mono-num text-[10px] font-bold text-orange-600 dark:text-orange-400">
                      {Math.round(b.rate * 100)}%
                    </span>
                  </div>
                  <div className="font-mono-num text-right">
                    <span className="font-bold text-[var(--ink-primary)]">
                      {formatMoney(b.taxAmount, currency, lang)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Statutory Insurance (10.5%) & Employer Total Cost (23.5%) */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="surface-card rounded-2xl p-5">
          <h3 className="text-sm font-extrabold text-[var(--ink-primary)]">{t.empInsBreakdownTitle}</h3>
          <dl className="mt-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
              <dt className="text-[var(--ink-secondary)]">{t.empBhxh}</dt>
              <dd className="font-mono-num font-bold">{formatMoney(result.employeeInsurance.bhxh, currency, lang)}</dd>
            </div>
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
              <dt className="text-[var(--ink-secondary)]">{t.empBhyt}</dt>
              <dd className="font-mono-num font-bold">{formatMoney(result.employeeInsurance.bhyt, currency, lang)}</dd>
            </div>
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
              <dt className="text-[var(--ink-secondary)]">{t.empBhtn}</dt>
              <dd className="font-mono-num font-bold">{formatMoney(result.employeeInsurance.bhtn, currency, lang)}</dd>
            </div>
            <div className="flex items-center justify-between pt-1 text-sm font-extrabold">
              <dt className="text-[var(--ink-primary)]">{t.empInsurance}</dt>
              <dd className="font-mono-num text-blue-700 dark:text-blue-400">
                {formatMoney(result.employeeInsurance.total, currency, lang)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[var(--ink-primary)]">{t.employerTitle}</h3>
              <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">{t.employerSubtitle}</p>
            </div>
            <BuildingIcon className="h-5 w-5 shrink-0 text-blue-700 dark:text-blue-400" />
          </div>
          <dl className="mt-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
              <dt className="text-[var(--ink-secondary)]">{t.erBhxh}</dt>
              <dd className="font-mono-num font-semibold">{formatMoney(result.employer.bhxh, currency, lang)}</dd>
            </div>
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
              <dt className="text-[var(--ink-secondary)]">{t.erBhyt}</dt>
              <dd className="font-mono-num font-semibold">{formatMoney(result.employer.bhyt, currency, lang)}</dd>
            </div>
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
              <dt className="text-[var(--ink-secondary)]">{t.erBhtn}</dt>
              <dd className="font-mono-num font-semibold">{formatMoney(result.employer.bhtn, currency, lang)}</dd>
            </div>
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
              <dt className="text-[var(--ink-secondary)]">{t.erUnion}</dt>
              <dd className="font-mono-num font-semibold">{formatMoney(result.employer.unionFee, currency, lang)}</dd>
            </div>
            <div className="flex items-center justify-between pt-1 text-sm font-extrabold">
              <dt className="text-[var(--ink-primary)]">{t.erTotalCost}</dt>
              <dd className="font-mono-num text-blue-700 dark:text-blue-400">
                {formatMoney(result.employer.totalEmployerCost, currency, lang)}
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </div>
  );
}
