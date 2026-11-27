import { useMemo, useState } from 'react';
import {
  type EmployeePayrollRecord,
  type PitBracketSlice,
  type RegionCode,
} from '../engines/payroll2026';
import {
  calculateAnnualPitFinalization,
  type WithholdingMode,
} from '../engines/pitFinalizationEngine';
import {
  COPY,
  formatMoney,
  formatPercent,
  type Currency,
  type Lang,
} from '../i18n/translations';
import { ReceiptTaxIcon, ShieldCheckIcon, TrendDownIcon } from './Icons';

interface PitFinalizationViewProps {
  employees: EmployeePayrollRecord[];
  lang: Lang;
  currency: Currency;
}

const REGIONS: RegionCode[] = ['I', 'II', 'III', 'IV'];

function formatAnnualBracketLabel(slice: PitBracketSlice, aboveWord: string): string {
  const minM = Math.round(slice.min / 1_000_000);
  if (slice.max === null) {
    return `${aboveWord} ${minM.toLocaleString('en-US')}M`;
  }
  const maxM = Math.round(slice.max / 1_000_000);
  return `${minM.toLocaleString('en-US')}M – ${maxM.toLocaleString('en-US')}M`;
}

export function PitFinalizationView({
  employees,
  lang,
  currency,
}: PitFinalizationViewProps) {
  const [selectedEmpId, setSelectedEmpId] = useState<string>('custom');
  const [monthlyGross, setMonthlyGross] = useState<number>(55_000_000);
  const [monthsWorked, setMonthsWorked] = useState<number>(12);
  const [thirteenthMonthBonus, setThirteenthMonthBonus] = useState<number>(55_000_000);
  const [performanceBonus, setPerformanceBonus] = useState<number>(35_000_000);
  const [annualAllowance, setAnnualAllowance] = useState<number>(8_760_000);
  const [dependents, setDependents] = useState<number>(1);
  const [depMonths, setDepMonths] = useState<number>(12);
  const [region, setRegion] = useState<RegionCode>('I');
  const [withholdingMode, setWithholdingMode] = useState<WithholdingMode>('monthly_salary_only');
  const [manualWithheld, setManualWithheld] = useState<number>(48_000_000);

  const t = COPY[lang].finalization;
  const tc = COPY[lang].calc;

  const result = useMemo(
    () =>
      calculateAnnualPitFinalization({
        monthlyGross,
        monthsWorked,
        thirteenthMonthBonus,
        performanceBonus,
        annualNonTaxableAllowance: annualAllowance,
        dependents,
        dependentEligibleMonths: depMonths,
        region,
        withholdingMode,
        manualAlreadyWithheldTax: manualWithheld,
      }),
    [
      monthlyGross,
      monthsWorked,
      thirteenthMonthBonus,
      performanceBonus,
      annualAllowance,
      dependents,
      depMonths,
      region,
      withholdingMode,
      manualWithheld,
    ]
  );

  const handleLoadEmployee = (empId: string) => {
    setSelectedEmpId(empId);
    if (empId === 'custom') return;
    const found = employees.find((e) => e.id === empId);
    if (!found) return;
    setMonthlyGross(found.grossSalary);
    setThirteenthMonthBonus(found.grossSalary);
    setPerformanceBonus(Math.round(found.grossSalary * 0.5));
    setDependents(found.dependents);
    setRegion(found.region);
    setMonthsWorked(12);
    setDepMonths(12);
  };

  // Waterfall SVG bar geometry
  const waterfallItems = useMemo(() => {
    const maxVal = Math.max(1, result.totalAnnualGross);
    return [
      {
        id: 'gross',
        label: t.waterfallGross,
        value: result.totalAnnualGross,
        color: '#1d4ed8',
        ratio: result.totalAnnualGross / maxVal,
      },
      {
        id: 'ins',
        label: t.waterfallIns,
        value: result.totalAnnualEmployeeInsurance,
        color: '#0284c7',
        ratio: result.totalAnnualEmployeeInsurance / maxVal,
      },
      {
        id: 'ded',
        label: t.waterfallDed,
        value: result.totalAnnualDeductions2026,
        color: '#059669',
        ratio: Math.min(1, result.totalAnnualDeductions2026 / maxVal),
      },
      {
        id: 'taxable',
        label: t.waterfallTaxable,
        value: result.annualTaxableIncome2026,
        color: '#6366f1',
        ratio: result.annualTaxableIncome2026 / maxVal,
      },
      {
        id: 'pit',
        label: t.waterfallFinalPit,
        value: result.finalAnnualPit2026,
        color: '#ea580c',
        ratio: result.finalAnnualPit2026 / maxVal,
      },
      {
        id: 'withheld',
        label: t.waterfallWithheld,
        value: result.alreadyWithheldTax,
        color: '#0f766e',
        ratio: result.alreadyWithheldTax / maxVal,
      },
    ];
  }, [result, t]);

  const statusTone =
    result.status === 'refund'
      ? {
          box: 'border-emerald-600/30 bg-emerald-600/10',
          badge: 'bg-emerald-600 text-white',
          value: 'text-emerald-700 dark:text-emerald-400',
          label: t.statusRefundBadge,
          desc: t.statusRefundDesc,
          headlineAmount: `+${formatMoney(result.refundAmount, currency, lang)}`,
        }
      : result.status === 'additional_due'
        ? {
            box: 'border-orange-500/30 bg-orange-500/10',
            badge: 'bg-orange-600 text-white',
            value: 'text-orange-700 dark:text-orange-400',
            label: t.statusDueBadge,
            desc: t.statusDueDesc,
            headlineAmount: `-${formatMoney(result.additionalTaxDue, currency, lang)}`,
          }
        : {
            box: 'border-blue-600/30 bg-blue-600/10',
            badge: 'bg-blue-700 text-white',
            value: 'text-blue-700 dark:text-blue-400',
            label: t.statusSettledBadge,
            desc: t.statusSettledDesc,
            headlineAmount: formatMoney(0, currency, lang),
          };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-600/20 bg-blue-600/8 px-3 py-1 text-[11px] font-bold tracking-wide text-blue-700 dark:text-blue-400">
            <ShieldCheckIcon className="h-3.5 w-3.5" />
            <span>{t.eyebrow}</span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-[28px]">
            {t.title}
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">{t.subtitle}</p>
        </div>

        {/* Employee Quick-Load Selector */}
        <div className="w-full lg:w-72">
          <label
            htmlFor="pit-emp-selector"
            className="block text-[11px] font-bold text-[var(--ink-muted)] uppercase"
          >
            {t.loadEmployeeLabel}
          </label>
          <select
            id="pit-emp-selector"
            data-testid="pit-employee-select"
            value={selectedEmpId}
            onChange={(e) => handleLoadEmployee(e.target.value)}
            className="input-field mt-1 w-full rounded-xl px-3 py-2 text-xs font-semibold"
          >
            <option value="custom">{t.customProfile}</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.code} · {emp.fullName} ({Math.round(emp.grossSalary / 1_000_000)}M)
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Main Split Grid */}
      <section className="grid gap-5 lg:grid-cols-12">
        {/* LEFT: Annual Income, 13th-Month Bonus & Withholding Controls */}
        <div className="surface-card space-y-4 rounded-2xl p-5 lg:col-span-5">
          <div className="grid grid-cols-3 items-end gap-3 text-xs">
            <div className="col-span-2">
              <label className="block font-semibold text-[var(--ink-secondary)]">
                {t.monthlyGross}
              </label>
              <input
                type="number"
                data-testid="pit-monthly-gross"
                min={0}
                step={1_000_000}
                value={monthlyGross}
                onChange={(e) => {
                  setSelectedEmpId('custom');
                  setMonthlyGross(Math.max(0, Number(e.target.value) || 0));
                }}
                className="input-field font-mono-num mt-1 w-full rounded-xl px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)]">
                {t.monthsWorked}
              </label>
              <input
                type="number"
                data-testid="pit-months-worked"
                min={1}
                max={12}
                value={monthsWorked}
                onChange={(e) =>
                  setMonthsWorked(Math.max(1, Math.min(12, Number(e.target.value) || 1)))
                }
                className="input-field font-mono-num mt-1 w-full rounded-xl px-3 py-2 text-sm font-bold"
              />
            </div>
          </div>

          {/* 13th-Month Tet Bonus */}
          <div className="text-xs">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-[var(--ink-secondary)]">{t.tetBonus}</label>
              <div className="flex gap-1">
                {[0.5, 1, 1.5, 2].map((mult) => (
                  <button
                    key={mult}
                    type="button"
                    onClick={() => setThirteenthMonthBonus(Math.round(monthlyGross * mult))}
                    className="font-mono-num cursor-pointer rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--ink-secondary)] hover:border-blue-600 hover:text-blue-700"
                  >
                    {mult}×
                  </button>
                ))}
              </div>
            </div>
            <input
              type="number"
              data-testid="pit-tet-bonus"
              min={0}
              step={1_000_000}
              value={thirteenthMonthBonus}
              onChange={(e) => setThirteenthMonthBonus(Math.max(0, Number(e.target.value) || 0))}
              className="input-field font-mono-num mt-1 w-full rounded-xl px-3 py-2 font-bold"
            />
          </div>

          {/* Performance Bonus & Annual Non-Taxable Allowance */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-semibold text-[var(--ink-secondary)]">{t.perfBonus}</label>
              <input
                type="number"
                data-testid="pit-perf-bonus"
                min={0}
                step={1_000_000}
                value={performanceBonus}
                onChange={(e) => setPerformanceBonus(Math.max(0, Number(e.target.value) || 0))}
                className="input-field font-mono-num mt-1 w-full rounded-xl px-3 py-2 font-bold"
              />
            </div>
            <div>
              <label className="font-semibold text-[var(--ink-secondary)]">
                {t.annualAllowance}
              </label>
              <input
                type="number"
                min={0}
                step={500_000}
                value={annualAllowance}
                onChange={(e) => setAnnualAllowance(Math.max(0, Number(e.target.value) || 0))}
                className="input-field font-mono-num mt-1 w-full rounded-xl px-3 py-2 font-semibold"
              />
            </div>
          </div>

          {/* Dependents, Eligible Months & Region */}
          <div className="grid grid-cols-3 items-end gap-2.5 text-xs">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)]">{t.dependents}</label>
              <input
                type="number"
                min={0}
                max={10}
                value={dependents}
                onChange={(e) =>
                  setDependents(Math.max(0, Math.min(10, Number(e.target.value) || 0)))
                }
                className="input-field font-mono-num mt-1 w-full rounded-xl px-3 py-2 font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)]">{t.depMonths}</label>
              <input
                type="number"
                min={0}
                max={12}
                value={depMonths}
                onChange={(e) =>
                  setDepMonths(Math.max(0, Math.min(12, Number(e.target.value) || 0)))
                }
                className="input-field font-mono-num mt-1 w-full rounded-xl px-3 py-2 font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)]">{t.region}</label>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value as RegionCode)}
                className="input-field mt-1 w-full rounded-xl px-2.5 py-2 font-semibold"
              >
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {lang === 'vi' ? `Vùng ${r}` : `Reg ${r}`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Withholding Scenario Selector */}
          <div className="border-t border-[var(--border-subtle)] pt-3.5 text-xs">
            <p className="font-bold text-[var(--ink-primary)]">{t.withholdingModeTitle}</p>
            <div className="mt-2 grid grid-cols-1 gap-1.5">
              {(
                [
                  ['monthly_salary_only', t.modeMonthlyOnly],
                  ['bonus_withheld_10pct', t.modeBonus10],
                  ['december_progressive_spike', t.modeDecSpike],
                  ['manual', t.modeManual],
                ] as Array<[WithholdingMode, string]>
              ).map(([modeKey, label]) => {
                const active = withholdingMode === modeKey;
                return (
                  <button
                    key={modeKey}
                    type="button"
                    data-testid={`withholding-${modeKey}`}
                    onClick={() => setWithholdingMode(modeKey)}
                    className={`cursor-pointer rounded-xl border px-3 py-2 text-left text-[11px] font-semibold transition ${
                      active
                        ? 'border-blue-600 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {withholdingMode === 'manual' && (
              <div className="mt-2.5">
                <label className="font-semibold text-[var(--ink-secondary)]">
                  {t.manualWithheldLabel}
                </label>
                <input
                  type="number"
                  data-testid="pit-manual-withheld"
                  min={0}
                  step={1_000_000}
                  value={manualWithheld}
                  onChange={(e) => setManualWithheld(Math.max(0, Number(e.target.value) || 0))}
                  className="input-field font-mono-num mt-1 w-full rounded-xl px-3 py-2 font-bold"
                />
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: Settlement Outcome Banner, Annual KPIs & SVG Waterfall */}
        <div className="space-y-5 lg:col-span-7">
          {/* Primary Tax Refund vs Additional Tax Due Callout */}
          <div
            data-testid="pit-finalization-outcome"
            className={`surface-card rounded-2xl border p-5 ${statusTone.box}`}
          >
            <div className="grid gap-3 sm:grid-cols-12 sm:items-center">
              <div className="sm:col-span-7">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide uppercase ${statusTone.badge}`}
                >
                  <ReceiptTaxIcon className="h-3.5 w-3.5" />
                  <span>{statusTone.label}</span>
                </span>
                <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {statusTone.desc}
                </p>
              </div>
              <div className="sm:col-span-5 sm:text-right">
                <p
                  data-testid="pit-settlement-amount"
                  className={`font-mono-num text-2xl font-extrabold tracking-tight sm:text-3xl ${statusTone.value}`}
                >
                  {statusTone.headlineAmount}
                </p>
                <p className="font-mono-num mt-1.5 text-[10px] font-semibold text-[var(--ink-muted)]">
                  {t.kpiAnnualPit2026}: {formatMoney(result.finalAnnualPit2026, currency, lang, true)} ·{' '}
                  {t.kpiAlreadyWithheld}: {formatMoney(result.alreadyWithheldTax, currency, lang, true)}
                </p>
              </div>
            </div>
          </div>

          {/* 4 Annual KPI Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="surface-card rounded-xl p-3.5">
              <p className="text-[10px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
                {t.kpiTotalAnnualGross}
              </p>
              <p className="font-mono-num mt-1 text-base font-extrabold text-[var(--ink-primary)]">
                {formatMoney(result.totalAnnualGross, currency, lang, true)}
              </p>
            </div>
            <div className="surface-card rounded-xl p-3.5">
              <p className="text-[10px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
                {t.kpiAnnualPit2026}
              </p>
              <p className="font-mono-num mt-1 text-base font-extrabold text-orange-600 dark:text-orange-400">
                {formatMoney(result.finalAnnualPit2026, currency, lang, true)}
              </p>
            </div>
            <div className="surface-card rounded-xl p-3.5">
              <p className="text-[10px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
                {t.kpiAlreadyWithheld}
              </p>
              <p className="font-mono-num mt-1 text-base font-extrabold text-teal-700 dark:text-teal-400">
                {formatMoney(result.alreadyWithheldTax, currency, lang, true)}
              </p>
            </div>
            <div className="surface-card rounded-xl p-3.5">
              <p className="text-[10px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
                {t.kpiAnnualNet}
              </p>
              <p className="font-mono-num mt-1 text-base font-extrabold text-blue-700 dark:text-blue-400">
                {formatMoney(result.totalAnnualNetTakeHome2026, currency, lang, true)}
              </p>
            </div>
          </div>

          {/* SVG Annual Compensation & Settlement Waterfall */}
          <div className="surface-card rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[var(--ink-primary)]">
                {t.waterfallTitle}
              </h2>
              <span className="font-mono-num rounded-md bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink-secondary)]">
                Eff. PIT {formatPercent(result.effectiveAnnualTaxRate2026, 2)}
              </span>
            </div>

            <div className="mt-4 w-full overflow-hidden">
              <svg
                viewBox="0 0 640 216"
                className="h-auto w-full"
                role="img"
                aria-label={t.waterfallTitle}
              >
                {waterfallItems.map((item, idx) => {
                  const y = 12 + idx * 34;
                  const barMaxW = 365;
                  const barW = Math.max(4, Math.round(item.ratio * barMaxW));
                  return (
                    <g key={item.id}>
                      <text
                        x="0"
                        y={y + 15}
                        fill="currentColor"
                        className="fill-[var(--ink-secondary)] text-[11px] font-semibold"
                      >
                        {item.label}
                      </text>
                      <rect
                        x="148"
                        y={y + 3}
                        width={barMaxW}
                        height="18"
                        rx="6"
                        className="fill-[var(--bg-elevated)]"
                      />
                      <rect
                        x="148"
                        y={y + 3}
                        width={barW}
                        height="18"
                        rx="6"
                        fill={item.color}
                      />
                      <text
                        x="638"
                        y={y + 15}
                        textAnchor="end"
                        className="font-mono-num fill-[var(--ink-primary)] text-[11px] font-bold"
                      >
                        {formatMoney(item.value, currency, lang, true)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Bonus Take-Home & Legacy 2025 Annual Savings */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="surface-card rounded-2xl p-4">
              <h3 className="text-xs font-extrabold tracking-wide text-[var(--ink-primary)] uppercase">
                {t.bonusCardTitle}
              </h3>
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex justify-between">
                  <dt className="text-[var(--ink-secondary)]">{t.bonusTotal}</dt>
                  <dd className="font-mono-num font-bold">
                    {formatMoney(result.totalBonuses, currency, lang)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[var(--ink-secondary)]">{t.bonusTaxIncremental}</dt>
                  <dd className="font-mono-num font-bold text-orange-600 dark:text-orange-400">
                    -{formatMoney(result.incrementalTaxOnBonuses2026, currency, lang)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[var(--ink-secondary)]">{t.bonusEffectiveRate}</dt>
                  <dd className="font-mono-num font-semibold">
                    {formatPercent(result.effectiveBonusTaxRate2026, 1)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-[var(--border-subtle)] pt-2 font-extrabold text-blue-700 dark:text-blue-400">
                  <dt>{t.bonusNetCash}</dt>
                  <dd className="font-mono-num">
                    {formatMoney(result.netBonusTakeHome2026, currency, lang)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="surface-card rounded-2xl border border-emerald-600/25 bg-emerald-600/6 p-4">
              <div className="flex items-center gap-2">
                <TrendDownIcon className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                <h3 className="text-xs font-extrabold tracking-wide text-emerald-800 uppercase dark:text-emerald-300">
                  {t.vs2025CardTitle}
                </h3>
              </div>
              <p className="font-mono-num mt-3 text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
                +{formatMoney(result.annualPitSavingsVs2025, currency, lang)}
              </p>
              <p className="mt-1 text-[11px] font-medium text-emerald-800/85 dark:text-emerald-300/85">
                {t.vs2025Saved}{' '}
                {result.savingPercentVs2025 > 0 && `(-${formatPercent(result.savingPercentVs2025)})`}
              </p>
              <div className="font-mono-num mt-3 space-y-1 border-t border-emerald-600/20 pt-2 text-[11px] text-[var(--ink-secondary)]">
                <div className="flex justify-between">
                  <span>2026 Annual PIT (5 Tiers)</span>
                  <span className="font-bold text-[var(--ink-primary)]">
                    {formatMoney(result.finalAnnualPit2026, currency, lang)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Legacy 2025 PIT (7 Tiers)</span>
                  <span className="line-through opacity-75">
                    {formatMoney(result.finalAnnualPit2025, currency, lang)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Annual 5-Tier Progressive PIT Schedule Table */}
      <section className="surface-card overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <h2 className="text-sm font-extrabold text-[var(--ink-primary)]">{t.bracketTitle}</h2>
          <span className="font-mono-num rounded-md bg-blue-600/10 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 dark:text-blue-400">
            186M / 74.4M · 5 Tiers
          </span>
        </div>
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[11px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
                <th className="px-5 py-3">{t.colAnnualRange}</th>
                <th className="px-4 py-3 text-right">{t.colRate}</th>
                <th className="px-4 py-3 text-right">{t.colTaxable}</th>
                <th className="px-5 py-3 text-right">{t.colTax}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {result.annualPit2026Breakdown.map((slice) => {
                const active = slice.taxableInBracket > 0;
                return (
                  <tr
                    key={slice.level}
                    className={active ? 'bg-blue-600/4' : 'opacity-60'}
                  >
                    <td className="px-5 py-3 font-semibold text-[var(--ink-primary)]">
                      <span className="font-mono-num mr-2 inline-flex h-5 w-5 items-center justify-center rounded bg-blue-700 text-[10px] font-bold text-white">
                        {slice.level}
                      </span>
                      {formatAnnualBracketLabel(slice, tc.above)}
                    </td>
                    <td className="font-mono-num px-4 py-3 text-right font-bold text-blue-700 dark:text-blue-400">
                      {Math.round(slice.rate * 100)}%
                    </td>
                    <td className="font-mono-num px-4 py-3 text-right font-medium text-[var(--ink-secondary)]">
                      {formatMoney(slice.taxableInBracket, currency, lang)}
                    </td>
                    <td className="font-mono-num px-5 py-3 text-right font-extrabold text-[var(--ink-primary)]">
                      {formatMoney(slice.taxAmount, currency, lang)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
