import { useMemo, useState } from 'react';
import {
  DEPARTMENT_LIST,
  type DepartmentName,
  type EmployeePayrollRecord,
} from '../engines/payroll2026';
import {
  computeOrgSalaryBandReport,
  simulateMeritBudget,
  type CompaRatioBandZone,
} from '../engines/salaryBandEngine';
import {
  COPY,
  formatMoney,
  formatPercent,
  type Currency,
  type Lang,
} from '../i18n/translations';
import {
  AlertTriangleIcon,
  CheckIcon,
  GridHeatmapIcon,
  SlidersIcon,
} from './Icons';

export interface SalaryBandHeatmapProps {
  employees: EmployeePayrollRecord[];
  lang: Lang;
  currency: Currency;
  onApplyMeritRaises: (nextEmployees: EmployeePayrollRecord[]) => void;
}

const ZONE_META: Record<
  CompaRatioBandZone,
  { badgeClass: string; dotFill: string; heatBg: string }
> = {
  retention_risk: {
    badgeClass:
      'border-rose-600/25 bg-rose-600/10 text-rose-700 dark:text-rose-300',
    dotFill: '#e11d48',
    heatBg: 'bg-rose-600',
  },
  below_mid: {
    badgeClass:
      'border-blue-600/25 bg-blue-600/10 text-blue-700 dark:text-blue-300',
    dotFill: '#2563eb',
    heatBg: 'bg-blue-600',
  },
  aligned: {
    badgeClass:
      'border-emerald-600/25 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300',
    dotFill: '#059669',
    heatBg: 'bg-emerald-600',
  },
  over_band: {
    badgeClass:
      'border-orange-500/30 bg-orange-500/12 text-orange-700 dark:text-orange-300',
    dotFill: '#ea580c',
    heatBg: 'bg-orange-500',
  },
};

export function SalaryBandHeatmap({
  employees,
  lang,
  currency,
  onApplyMeritRaises,
}: SalaryBandHeatmapProps) {
  const [selectedDept, setSelectedDept] = useState<DepartmentName | 'ALL'>('ALL');
  const [baseMeritPct, setBaseMeritPct] = useState<number>(6);
  const [retentionBoostPct, setRetentionBoostPct] = useState<number>(5);
  const [capOverBand, setCapOverBand] = useState<boolean>(true);
  const [budgetCeilingVnd, setBudgetCeilingVnd] = useState<number>(380_000_000);
  const [toast, setToast] = useState<string | null>(null);

  const t = COPY[lang].bands;

  const report = useMemo(() => computeOrgSalaryBandReport(employees), [employees]);

  const simulation = useMemo(
    () =>
      simulateMeritBudget(employees, {
        baseMeritPct,
        retentionBoostPct,
        capOverBand,
        overBandCapPct: 0,
        annualBudgetCeilingVnd: budgetCeilingVnd,
      }),
    [employees, baseMeritPct, retentionBoostPct, capOverBand, budgetCeilingVnd]
  );

  const filteredSimRows = useMemo(() => {
    if (selectedDept === 'ALL') return simulation.rows;
    return simulation.rows.filter((r) => r.analysis.employee.department === selectedDept);
  }, [simulation.rows, selectedDept]);

  const zoneLabel = (zone: CompaRatioBandZone) => {
    switch (zone) {
      case 'retention_risk':
        return t.zoneRetention;
      case 'below_mid':
        return t.zoneBelowMid;
      case 'aligned':
        return t.zoneAligned;
      case 'over_band':
        return t.zoneOverBand;
    }
  };

  const handleApplyMerit = () => {
    const updated = simulation.rows.map((row) => ({
      ...row.analysis.employee,
      grossSalary: row.newGrossSalary,
    }));
    onApplyMeritRaises(updated);
    setToast(t.simAppliedToast);
    window.setTimeout(() => setToast(null), 3000);
  };

  // SVG chart scale across 20M -> 100M VND (auto-expands if any employee > 95M)
  const maxGrossScale = useMemo(() => {
    const highestEmp = employees.reduce((m, e) => Math.max(m, e.grossSalary), 90_000_000);
    return Math.ceil(highestEmp / 10_000_000) * 10_000_000 + 10_000_000;
  }, [employees]);

  const minGrossScale = 20_000_000;
  const chartLeft = 98;
  const chartRight = 560;
  const chartWidth = chartRight - chartLeft;
  const toX = (val: number) => {
    const clamped = Math.max(minGrossScale, Math.min(maxGrossScale, val));
    return chartLeft + ((clamped - minGrossScale) / Math.max(1, maxGrossScale - minGrossScale)) * chartWidth;
  };

  const ticks = [20_000_000, 40_000_000, 60_000_000, 80_000_000, 100_000_000].filter(
    (v) => v <= maxGrossScale
  );

  return (
    <div className="space-y-6" data-testid="salary-band-heatmap-view">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-600/20 bg-blue-600/8 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-blue-700 dark:text-blue-400">
            <GridHeatmapIcon className="h-3 w-3" />
            <span>{t.eyebrow}</span>
          </div>
          <h1 className="mt-1.5 text-xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
            {t.title}
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">{t.subtitle}</p>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-600/25 bg-emerald-600/10 px-4 py-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-300"
        >
          <CheckIcon className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="surface-card rounded-xl p-4">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">{t.kpiOrgCompa}</p>
          <p
            data-testid="org-avg-compa"
            className="font-mono-num mt-1 text-xl font-extrabold text-blue-700 dark:text-blue-400"
          >
            {report.orgAvgCompaRatio.toFixed(2)}×
          </p>
          <p className="mt-0.5 text-[10px] text-[var(--ink-muted)]">Target 0.95× – 1.05×</p>
        </div>

        <div className="surface-card rounded-xl p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold text-[var(--ink-muted)]">{t.kpiRetentionRisk}</p>
            <AlertTriangleIcon className="h-3.5 w-3.5 text-rose-600" />
          </div>
          <p
            data-testid="org-retention-risk-count"
            className="font-mono-num mt-1 text-xl font-extrabold text-rose-600 dark:text-rose-400"
          >
            {report.retentionRiskCount}
          </p>
          <p className="mt-0.5 text-[10px] text-[var(--ink-muted)]">
            {lang === 'vi' ? 'Sau tăng lương:' : 'Post-merit:'}{' '}
            <strong className="text-emerald-700 dark:text-emerald-400">
              {simulation.retentionRiskAfter}
            </strong>
          </p>
        </div>

        <div className="surface-card rounded-xl p-4">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">{t.kpiOverBand}</p>
          <p
            data-testid="org-overband-count"
            className="font-mono-num mt-1 text-xl font-extrabold text-orange-600 dark:text-orange-400"
          >
            {report.overBandCount}
          </p>
          <p className="mt-0.5 text-[10px] text-[var(--ink-muted)]">
            {lang === 'vi' ? 'Trên 115% trung vị P50' : 'Above 115% of P50'}
          </p>
        </div>

        <div className="surface-card rounded-xl p-4">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">{t.kpiMeritAnnualCtc}</p>
          <p
            data-testid="sim-annual-ctc-kpi"
            className={`font-mono-num mt-1 text-lg font-extrabold ${
              simulation.isOverBudget
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            +{formatMoney(simulation.annualEmployerCostDelta, currency, lang, true)}
          </p>
          <p className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
            {formatPercent(simulation.effectiveAvgRaisePct)} avg · {simulation.budgetUtilizationPct}% cap
          </p>
        </div>
      </div>

      {/* SVG Band Range Chart + Equity Heatmap Matrix */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: SVG Department P25/P50/P75 Market Band Range & Compa-Ratio Scatter */}
        <section className="surface-card rounded-2xl p-5 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-[var(--ink-primary)]">{t.chartTitle}</h2>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{t.chartSubtitle}</p>
            </div>
            <div className="flex flex-wrap gap-2 text-[10px] font-bold">
              <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-300">
                <span className="h-2 w-2 rounded-full bg-rose-600" />
                &lt;0.85
              </span>
              <span className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-300">
                <span className="h-2 w-2 rounded-full bg-blue-600" />
                0.85–0.95
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-600" />
                0.95–1.15
              </span>
              <span className="inline-flex items-center gap-1 text-orange-700 dark:text-orange-300">
                <span className="h-2 w-2 rounded-full bg-orange-500" />
                &gt;1.15
              </span>
            </div>
          </div>

          <div className="mt-4 w-full overflow-x-auto thin-scroll">
            <svg
              viewBox="0 0 600 245"
              className="h-auto w-full min-w-[460px]"
              role="img"
              aria-label={t.chartTitle}
            >
              {/* Grid lines */}
              {ticks.map((tick) => {
                const x = toX(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={x}
                      y1={16}
                      x2={x}
                      y2={210}
                      stroke="var(--border-subtle)"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={x}
                      y={228}
                      textAnchor="middle"
                      fontSize="10"
                      fill="var(--ink-muted)"
                      className="font-mono-num"
                    >
                      {tick / 1_000_000}M
                    </text>
                  </g>
                );
              })}

              {/* Department Rows */}
              {report.departments.map((dept, idx) => {
                const yCenter = 40 + idx * 48;
                const xP25 = toX(dept.avgMarketP25);
                const xP50 = toX(dept.avgMarketP50);
                const xP75 = toX(dept.avgMarketP75);
                const isSelected = selectedDept === dept.department;

                return (
                  <g
                    key={dept.department}
                    onClick={() =>
                      setSelectedDept((prev) =>
                        prev === dept.department ? 'ALL' : dept.department
                      )
                    }
                    className="cursor-pointer"
                  >
                    {/* Clickable subtle row backdrop */}
                    <rect
                      x={4}
                      y={yCenter - 19}
                      width={588}
                      height={38}
                      rx={8}
                      fill={isSelected ? 'var(--accent-sapphire-soft)' : 'transparent'}
                    />

                    {/* Dept Label */}
                    <text
                      x={12}
                      y={yCenter - 2}
                      fontSize="11.5"
                      fontWeight="700"
                      fill={isSelected ? 'var(--accent-sapphire)' : 'var(--ink-primary)'}
                    >
                      {dept.department}
                    </text>
                    <text
                      x={12}
                      y={yCenter + 12}
                      fontSize="9.5"
                      fill="var(--ink-muted)"
                      className="font-mono-num"
                    >
                      {dept.headcount} emp · {dept.avgCompaRatio.toFixed(2)}×
                    </text>

                    {/* Full scale track */}
                    <line
                      x1={chartLeft}
                      y1={yCenter}
                      x2={chartRight}
                      y2={yCenter}
                      stroke="var(--border-subtle)"
                      strokeWidth={3}
                      strokeLinecap="round"
                    />

                    {/* Market P25 - P75 Band Box */}
                    <rect
                      x={xP25}
                      y={yCenter - 9}
                      width={Math.max(8, xP75 - xP25)}
                      height={18}
                      rx={5}
                      fill="var(--accent-sapphire)"
                      fillOpacity={0.14}
                      stroke="var(--accent-sapphire)"
                      strokeOpacity={0.45}
                      strokeWidth={1.2}
                    />

                    {/* P50 Market Median Marker */}
                    <line
                      x1={xP50}
                      y1={yCenter - 13}
                      x2={xP50}
                      y2={yCenter + 13}
                      stroke="var(--accent-sapphire)"
                      strokeWidth={2}
                    />

                    {/* Employee Scatter Dots */}
                    {dept.employees.map((item, eIdx) => {
                      const cx = toX(item.employee.grossSalary);
                      const cyOffset = eIdx % 2 === 0 ? -3 : 3;
                      return (
                        <circle
                          key={item.employee.id}
                          cx={cx}
                          cy={yCenter + cyOffset}
                          r={6}
                          fill={ZONE_META[item.zone].dotFill}
                          stroke="#ffffff"
                          strokeWidth={1.8}
                        >
                          <title>
                            {item.employee.fullName} ({item.employee.title}) —{' '}
                            {formatMoney(item.employee.grossSalary, currency, lang)} · Compa-Ratio{' '}
                            {item.compaRatio.toFixed(2)}×
                          </title>
                        </circle>
                      );
                    })}
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Right: 4x4 Department x Compa-Ratio Equity Heatmap Matrix */}
        <section className="surface-card rounded-2xl p-5 lg:col-span-5">
          <h2 className="text-sm font-extrabold text-[var(--ink-primary)]">{t.matrixTitle}</h2>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
            {lang === 'vi'
              ? 'Số nhân sự phân bổ theo 4 vùng Compa-Ratio (độ đậm thể hiện mật độ)'
              : 'Headcount distribution across 4 compa-ratio zones (intensity = share)'}
          </p>

          <div className="mt-4 overflow-x-auto thin-scroll">
            <table className="w-full border-separate border-spacing-1.5 text-left text-[11px]">
              <thead>
                <tr className="text-[10px] font-bold text-[var(--ink-muted)]">
                  <th className="py-1 pr-1">{lang === 'vi' ? 'Khối' : 'Dept'}</th>
                  <th className="text-center text-rose-600 dark:text-rose-400">&lt;0.85</th>
                  <th className="text-center text-blue-700 dark:text-blue-400">0.85–.95</th>
                  <th className="text-center text-emerald-700 dark:text-emerald-400">0.95–1.15</th>
                  <th className="text-center text-orange-600 dark:text-orange-400">&gt;1.15</th>
                </tr>
              </thead>
              <tbody>
                {report.departments.map((dept) => {
                  const cells: Array<{ zone: CompaRatioBandZone; count: number }> = [
                    { zone: 'retention_risk', count: dept.retentionRiskCount },
                    { zone: 'below_mid', count: dept.belowMidCount },
                    { zone: 'aligned', count: dept.alignedCount },
                    { zone: 'over_band', count: dept.overBandCount },
                  ];

                  return (
                    <tr key={dept.department}>
                      <td className="py-1 pr-1">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedDept((prev) =>
                              prev === dept.department ? 'ALL' : dept.department
                            )
                          }
                          className={`cursor-pointer text-left font-bold transition ${
                            selectedDept === dept.department
                              ? 'text-blue-700 underline dark:text-blue-400'
                              : 'text-[var(--ink-primary)] hover:text-blue-700'
                          }`}
                        >
                          {dept.department}
                        </button>
                      </td>
                      {cells.map((cell) => {
                        const share = dept.headcount > 0 ? cell.count / dept.headcount : 0;
                        const opacityStyle =
                          cell.count === 0 ? 0.08 : Math.min(0.92, 0.25 + share * 0.7);
                        return (
                          <td key={cell.zone} className="text-center">
                            <div
                              className={`font-mono-num flex h-10 flex-col items-center justify-center rounded-lg border border-[var(--border-subtle)] font-extrabold ${
                                cell.count > 0
                                  ? `${ZONE_META[cell.zone].heatBg} text-white`
                                  : 'bg-[var(--bg-elevated)] text-[var(--ink-muted)]'
                              }`}
                              style={cell.count > 0 ? { opacity: opacityStyle } : undefined}
                            >
                              <span>{cell.count}</span>
                              {cell.count > 0 && (
                                <span className="text-[9px] font-semibold opacity-90">
                                  {Math.round(share * 100)}%
                                </span>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[var(--border-subtle)] pt-3 text-[11px]">
            {report.departments.map((d) => (
              <div
                key={d.department}
                className="surface-elevated flex items-center justify-between rounded-lg px-2.5 py-1.5"
              >
                <span className="font-semibold text-[var(--ink-secondary)]">{d.department}</span>
                <span className="font-mono-num font-bold text-[var(--ink-primary)]">
                  Δ {d.equitySpread.toFixed(2)}×
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Annual Merit Raise Budget Impact Simulator */}
      <section className="surface-card rounded-2xl p-5" data-testid="merit-budget-simulator">
        <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <SlidersIcon className="h-4 w-4 text-blue-700 dark:text-blue-400" />
              <h2 className="text-base font-extrabold text-[var(--ink-primary)]">{t.simTitle}</h2>
            </div>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">{t.simSubtitle}</p>
          </div>
          <button
            type="button"
            data-testid="apply-merit-btn"
            onClick={handleApplyMerit}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-blue-800"
          >
            <CheckIcon className="h-4 w-4" />
            <span>{t.simApplyBtn}</span>
          </button>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          {/* Sliders */}
          <div className="space-y-4 text-xs lg:col-span-6">
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="merit-base-slider" className="font-bold text-[var(--ink-secondary)]">
                  {t.simBasePct}
                </label>
                <span
                  data-testid="merit-base-value"
                  className="font-mono-num rounded-md bg-blue-600/10 px-2 py-0.5 font-extrabold text-blue-700 dark:text-blue-300"
                >
                  {baseMeritPct.toFixed(1)}%
                </span>
              </div>
              <input
                id="merit-base-slider"
                data-testid="merit-base-slider"
                type="range"
                min={0}
                max={15}
                step={0.5}
                value={baseMeritPct}
                onChange={(e) => setBaseMeritPct(Number(e.target.value))}
                className="coda-slider mt-2 w-full"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="merit-retention-slider"
                  className="font-bold text-[var(--ink-secondary)]"
                >
                  {t.simRetentionBoost}
                </label>
                <span
                  data-testid="merit-retention-value"
                  className="font-mono-num rounded-md bg-rose-600/10 px-2 py-0.5 font-extrabold text-rose-700 dark:text-rose-300"
                >
                  +{retentionBoostPct.toFixed(1)}%
                </span>
              </div>
              <input
                id="merit-retention-slider"
                data-testid="merit-retention-slider"
                type="range"
                min={0}
                max={12}
                step={0.5}
                value={retentionBoostPct}
                onChange={(e) => setRetentionBoostPct(Number(e.target.value))}
                className="coda-slider mt-2 w-full"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="merit-ceiling-slider"
                  className="font-bold text-[var(--ink-secondary)]"
                >
                  {t.simBudgetCeiling}
                </label>
                <span className="font-mono-num font-extrabold text-[var(--ink-primary)]">
                  {formatMoney(budgetCeilingVnd, currency, lang, true)}
                </span>
              </div>
              <input
                id="merit-ceiling-slider"
                type="range"
                min={100_000_000}
                max={1_000_000_000}
                step={20_000_000}
                value={budgetCeilingVnd}
                onChange={(e) => setBudgetCeilingVnd(Number(e.target.value))}
                className="coda-slider mt-2 w-full"
              />
            </div>

            <label className="surface-elevated flex cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2.5 font-semibold text-[var(--ink-primary)]">
              <input
                type="checkbox"
                data-testid="merit-cap-overband"
                checked={capOverBand}
                onChange={(e) => setCapOverBand(e.target.checked)}
                className="h-4 w-4 accent-blue-700"
              />
              <span>{t.simCapOverBand}</span>
            </label>
          </div>

          {/* Real-Time Budget Impact Summary */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-6">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="surface-elevated rounded-xl p-3.5">
                <p className="text-[10px] font-semibold text-[var(--ink-muted)]">
                  {t.simAnnualGrossDelta}
                </p>
                <p
                  data-testid="sim-annual-gross-delta"
                  className="font-mono-num mt-1 text-base font-extrabold text-[var(--ink-primary)]"
                >
                  +{formatMoney(simulation.annualGrossDelta, currency, lang, true)}
                </p>
              </div>
              <div className="surface-elevated rounded-xl p-3.5">
                <p className="text-[10px] font-semibold text-[var(--ink-muted)]">
                  {t.simAnnualCtcDelta}
                </p>
                <p
                  data-testid="sim-annual-ctc-delta"
                  className="font-mono-num mt-1 text-base font-extrabold text-blue-700 dark:text-blue-400"
                >
                  +{formatMoney(simulation.annualEmployerCostDelta, currency, lang, true)}
                </p>
              </div>
              <div className="surface-elevated rounded-xl p-3.5">
                <p className="text-[10px] font-semibold text-[var(--ink-muted)]">
                  {t.simRisksResolved}
                </p>
                <p
                  data-testid="sim-risks-resolved"
                  className="font-mono-num mt-1 text-base font-extrabold text-emerald-700 dark:text-emerald-400"
                >
                  {simulation.retentionRisksResolved}/{simulation.retentionRiskBefore}
                </p>
              </div>
              <div className="surface-elevated rounded-xl p-3.5">
                <p className="text-[10px] font-semibold text-[var(--ink-muted)]">
                  {t.simBudgetUtil}
                </p>
                <p
                  data-testid="sim-budget-util"
                  className={`font-mono-num mt-1 text-base font-extrabold ${
                    simulation.isOverBudget
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {formatPercent(simulation.budgetUtilizationPct)}
                </p>
              </div>
            </div>

            {/* Budget Utilization Progress Track */}
            <div className="surface-elevated rounded-xl p-3.5">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-[var(--ink-secondary)]">
                  {formatMoney(simulation.annualEmployerCostDelta, currency, lang, true)} /{' '}
                  {formatMoney(budgetCeilingVnd, currency, lang, true)}
                </span>
                <span
                  className={
                    simulation.isOverBudget
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }
                >
                  {simulation.isOverBudget
                    ? lang === 'vi'
                      ? 'Vượt trần ngân sách'
                      : 'Over Budget Ceiling'
                    : lang === 'vi'
                      ? 'Trong hạn mức ngân sách'
                      : 'Within Approved Budget'}
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                <div
                  className={`h-full rounded-full transition-all ${
                    simulation.isOverBudget ? 'bg-rose-600' : 'bg-emerald-600'
                  }`}
                  style={{ width: `${Math.min(100, simulation.budgetUtilizationPct)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Filterable Employee Equity & Merit Table */}
      <section className="surface-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', ...DEPARTMENT_LIST] as const).map((dept) => {
              const active = selectedDept === dept;
              return (
                <button
                  key={dept}
                  type="button"
                  data-testid={`band-dept-filter-${dept}`}
                  onClick={() => setSelectedDept(dept)}
                  className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'border-blue-600 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  {dept === 'ALL' ? t.allDepts : dept}
                </button>
              );
            })}
          </div>
          <span className="font-mono-num text-xs font-semibold text-[var(--ink-muted)]">
            {filteredSimRows.length} / {employees.length}{' '}
            {lang === 'vi' ? 'nhân sự' : 'employees'}
          </span>
        </div>

        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="border-y border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[11px] font-bold text-[var(--ink-muted)]">
                <th className="px-3 py-2.5">{t.colEmp}</th>
                <th className="px-3 py-2.5">{t.colBandRange}</th>
                <th className="px-3 py-2.5 text-right">{t.colCurrentGross}</th>
                <th className="px-3 py-2.5 text-center">{t.colCompa}</th>
                <th className="px-3 py-2.5 text-right">{t.colMerit}</th>
                <th className="px-3 py-2.5 text-right">{t.colNewGross}</th>
                <th className="px-3 py-2.5 text-right">{t.colNetGain}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filteredSimRows.map((row) => {
                const { analysis } = row;
                const { employee, benchmark } = analysis;
                return (
                  <tr
                    key={employee.id}
                    className="transition hover:bg-[var(--bg-elevated)]/60"
                  >
                    <td className="px-3 py-3">
                      <p className="font-bold text-[var(--ink-primary)]">{employee.fullName}</p>
                      <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                        {employee.title} · {employee.department} ({analysis.level})
                      </p>
                    </td>
                    <td className="font-mono-num px-3 py-3 text-[11px] text-[var(--ink-secondary)]">
                      <span>{formatMoney(benchmark.p25Gross, currency, lang, true)}</span>
                      <span className="mx-1 text-[var(--ink-muted)]">/</span>
                      <strong className="text-[var(--ink-primary)]">
                        {formatMoney(benchmark.p50Gross, currency, lang, true)}
                      </strong>
                      <span className="mx-1 text-[var(--ink-muted)]">/</span>
                      <span>{formatMoney(benchmark.p75Gross, currency, lang, true)}</span>
                    </td>
                    <td className="font-mono-num px-3 py-3 text-right font-bold text-[var(--ink-primary)]">
                      {formatMoney(employee.grossSalary, currency, lang)}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <span
                        className={`font-mono-num inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${
                          ZONE_META[analysis.zone].badgeClass
                        }`}
                      >
                        <span>{analysis.compaRatio.toFixed(2)}×</span>
                        <span>· {zoneLabel(analysis.zone)}</span>
                      </span>
                    </td>
                    <td className="font-mono-num px-3 py-3 text-right font-extrabold text-blue-700 dark:text-blue-400">
                      +{row.appliedMeritPct.toFixed(1)}%
                    </td>
                    <td className="font-mono-num px-3 py-3 text-right">
                      <p className="font-bold text-[var(--ink-primary)]">
                        {formatMoney(row.newGrossSalary, currency, lang)}
                      </p>
                      <p className="text-[10px] text-[var(--ink-muted)]">
                        → {row.newCompaRatio.toFixed(2)}×
                      </p>
                    </td>
                    <td className="font-mono-num px-3 py-3 text-right font-extrabold text-emerald-700 dark:text-emerald-400">
                      +{formatMoney(row.netGainMonthly, currency, lang)}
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

export default SalaryBandHeatmap;
