import { useDeferredValue, useMemo, useState } from 'react';
import {
  DEFAULT_EOR_MONTHLY_FEE_USD,
  DEFAULT_US_HEALTHCARE_ANNUAL_USD,
  JURISDICTION_METADATA,
  ROLE_SALARY_PRESETS,
  compareGlobalEorCosts,
  type HiringRolePresetId,
  type JurisdictionCode,
} from '../engines/globalEorEngine';
import { USD_EXCHANGE_RATE } from '../engines/pricing';
import { formatPercent, type Currency, type Lang } from '../i18n/translations';
import {
  BuildingIcon,
  CheckIcon,
  GlobeIcon,
  ShieldCheckIcon,
  SlidersIcon,
} from './Icons';
import { EsopVestingPanel } from './EsopVestingPanel';

export interface GlobalEorLabProps {
  lang: Lang;
  currency: Currency;
}

type LabViewFocus = 'all' | 'eor' | 'esop';

function formatDualCurrency(
  usd: number,
  currency: Currency,
  lang: Lang,
  compact = false
): string {
  if (currency === 'VND') {
    const vnd = Math.round(usd * USD_EXCHANGE_RATE);
    if (compact && Math.abs(vnd) >= 1_000_000_000) {
      return `${(vnd / 1_000_000_000).toFixed(2)}${lang === 'vi' ? ' tỷ' : 'B₫'}`;
    }
    if (compact && Math.abs(vnd) >= 1_000_000) {
      return `${(vnd / 1_000_000).toFixed(0)}${lang === 'vi' ? 'tr' : 'M₫'}`;
    }
    return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(vnd)}₫`;
  }
  if (compact && Math.abs(usd) >= 1_000_000) {
    return `$${(usd / 1_000_000).toFixed(2)}M`;
  }
  if (compact && Math.abs(usd) >= 1_000) {
    return `$${(usd / 1_000).toFixed(1)}k`;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(usd);
}

function formatUsdExact(usd: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(usd);
}

function formatVndCompact(usd: number, lang: Lang): string {
  const vnd = Math.round(usd * USD_EXCHANGE_RATE);
  if (Math.abs(vnd) >= 1_000_000_000) {
    return `${(vnd / 1_000_000_000).toFixed(2)} ${lang === 'vi' ? 'tỷ ₫' : 'B VND'}`;
  }
  return `${Math.round(vnd / 1_000_000)} ${lang === 'vi' ? 'tr ₫' : 'M VND'}`;
}

export function GlobalEorLab({ lang, currency }: GlobalEorLabProps) {
  const [viewFocus, setViewFocus] = useState<LabViewFocus>('all');
  const [activePreset, setActivePreset] = useState<HiringRolePresetId>('senior_architect');
  const [salaries, setSalaries] = useState<Record<JurisdictionCode, number>>(() => ({
    ...ROLE_SALARY_PRESETS[0].salaries,
  }));
  const [eorMonthlyFeeUsd, setEorMonthlyFeeUsd] = useState<number>(DEFAULT_EOR_MONTHLY_FEE_USD);
  const [usHealthcareAnnualUsd, setUsHealthcareAnnualUsd] = useState<number>(
    DEFAULT_US_HEALTHCARE_ANNUAL_USD
  );
  const [headcount, setHeadcount] = useState<number>(1);
  const [selectedCountry, setSelectedCountry] = useState<JurisdictionCode>('US');

  const isVi = lang === 'vi';
  const deferredSalaries = useDeferredValue(salaries);
  const deferredEorFee = useDeferredValue(eorMonthlyFeeUsd);
  const deferredUsHealth = useDeferredValue(usHealthcareAnnualUsd);
  const deferredHeadcount = useDeferredValue(headcount);

  const result = useMemo(
    () =>
      compareGlobalEorCosts({
        salariesByJurisdiction: deferredSalaries,
        eorMonthlyFeeUsd: deferredEorFee,
        usHealthcareAnnualUsd: deferredUsHealth,
        headcount: deferredHeadcount,
      }),
    [deferredSalaries, deferredEorFee, deferredUsHealth, deferredHeadcount]
  );

  const inspectedRow =
    result.jurisdictions.find((j) => j.code === selectedCountry) ?? result.jurisdictions[3];
  const inspectedMeta = JURISDICTION_METADATA[inspectedRow.code];

  const handleApplyPreset = (presetId: HiringRolePresetId) => {
    const preset = ROLE_SALARY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePreset(presetId);
    setSalaries({ ...preset.salaries });
  };

  const handleSalaryChange = (code: JurisdictionCode, nextUsd: number) => {
    setSalaries((prev) => ({
      ...prev,
      [code]: Math.max(12_000, Math.min(350_000, Math.round(nextUsd))),
    }));
  };

  // SVG 4-Country Grouped Employer Cost Bar Chart geometry
  const chartW = 660;
  const chartH = 310;
  const leftPad = 124;
  const rightPad = 92;
  const topPad = 24;
  const barTrackW = chartW - leftPad - rightPad;

  const maxAnnualCost = useMemo(() => {
    const highest = result.jurisdictions.reduce(
      (max, j) => Math.max(max, j.eorAnnualUsd * headcount),
      100_000
    );
    return Math.ceil((highest * 1.08) / 25_000) * 25_000;
  }, [result.jurisdictions, headcount]);

  const toBarWidth = (valUsd: number) =>
    Math.max(4, (Math.max(0, valUsd) / Math.max(1, maxAnnualCost)) * barTrackW);

  const xGridTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(maxAnnualCost * r));

  return (
    <div className="space-y-6" data-testid="global-eor-lab-view">
      {/* Top Executive Studio Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-600/20 bg-blue-600/8 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-blue-700 dark:text-blue-400">
            <GlobeIcon className="h-3 w-3" />
            <span>
              {isVi
                ? 'CODAHR v4.0 GLOBAL · RIPPLING / DEEL EOR COMPARATOR & ESOP LAB'
                : 'CODAHR v4.0 GLOBAL · RIPPLING / DEEL EOR COMPARATOR & ESOP LAB'}
            </span>
          </div>
          <h1 className="mt-1.5 text-xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
            {isVi
              ? 'So sánh Chi phí Tuyển dụng Toàn cầu (EOR vs Pháp nhân vs B2B) & ESOP 4 Năm'
              : 'Global EOR vs Local Entity vs Direct B2B Cost Comparator & 4-Year ESOP Lab'}
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            {isVi
              ? 'Đối chiếu chi phí chủ sử dụng thực tế tại Việt Nam (HCMC), Singapore, Đức (Berlin) và Mỹ (SF) giữa Pháp nhân nội địa, Deel/Remote EOR ($599/th) và Hợp đồng B2B trực tiếp ($0 phí hành chính).'
              : 'Benchmarks true employer cost across Vietnam (HCMC), Singapore, Germany (Berlin), and United States (SF) comparing Local Entity Statutory Payroll, Deel/Remote EOR ($599/mo), and Direct B2B Remote Contractors ($0 payroll overhead).'}
          </p>
        </div>

        {/* Sub-Module Switcher */}
        <div className="inline-flex shrink-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 text-xs font-bold">
          {(
            [
              { id: 'all', vi: 'Toàn bộ Studio', en: 'Full Studio' },
              { id: 'eor', vi: 'Global EOR (4 QG)', en: 'Global EOR' },
              { id: 'esop', vi: 'ESOP 4 Năm', en: '4-Yr ESOP' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid={`global-focus-${item.id}`}
              onClick={() => setViewFocus(item.id)}
              className={`cursor-pointer rounded-lg px-3 py-1.5 transition ${
                viewFocus === item.id
                  ? 'bg-[var(--bg-surface)] text-blue-700 shadow-2xs dark:text-blue-400'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {isVi ? item.vi : item.en}
            </button>
          ))}
        </div>
      </div>

      {/* SECTION 1: GLOBAL EOR VS LOCAL ENTITY VS DIRECT B2B CONTRACTOR */}
      {viewFocus !== 'esop' && (
        <div className="space-y-5" data-testid="global-eor-section">
          {/* Executive CTO Value-Proposition Savings Banner */}
          <div className="rounded-2xl border border-emerald-600/30 bg-gradient-to-r from-blue-700/6 via-emerald-600/8 to-blue-700/6 p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-emerald-700 uppercase dark:text-emerald-400">
                  <ShieldCheckIcon className="h-4 w-4" />
                  <span>
                    {isVi
                      ? 'LỢI THẾ CHI PHÍ CTO: HỢP ĐỒNG B2B SENIOR ARCHITECT VIỆT NAM ($0 OVERHEAD)'
                      : 'EXECUTIVE CTO BENCHMARK: SENIOR VIETNAM B2B REMOTE ARCHITECT ($0 OVERHEAD)'}
                  </span>
                </div>
                <p className="text-sm font-semibold text-[var(--ink-primary)]">
                  {isVi
                    ? `Thuê ${headcount} Senior Architect Việt Nam theo hợp đồng B2B trực tiếp (0₫ phí EOR, 0% thuế lương chủ DN) tiết kiệm so với tuyển onshore tại San Francisco ở cùng chất lượng đầu ra kỹ thuật:`
                    : `Engaging ${headcount} Senior Vietnam B2B Remote Architect${headcount > 1 ? 's' : ''} ($0 payroll overhead, $0 EOR fee, Deel/Wire B2B invoice) vs San Francisco Local Entity at identical engineering velocity:`}
                </p>
              </div>

              <div className="grid shrink-0 grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-emerald-600/30 bg-[var(--bg-surface)] px-4 py-3 text-right">
                  <p className="text-[10px] font-bold text-[var(--ink-muted)] uppercase">
                    {isVi ? 'Tiết kiệm vs Mỹ (SF)' : 'Savings vs US SF'}
                  </p>
                  <p
                    data-testid="b2b-savings-us-pct"
                    className="font-mono-num mt-0.5 text-2xl font-extrabold text-emerald-700 dark:text-emerald-400"
                  >
                    -{result.vietnamB2bVsUsLocal.savingsPercent.toFixed(1)}%
                  </p>
                  <p
                    data-testid="b2b-savings-us-amount"
                    className="font-mono-num text-[11px] font-bold text-[var(--ink-secondary)]"
                  >
                    {formatUsdExact(result.vietnamB2bVsUsLocal.teamAnnualSavingsUsd)}/yr
                  </p>
                </div>

                <div className="rounded-xl border border-blue-600/25 bg-[var(--bg-surface)] px-4 py-3 text-right">
                  <p className="text-[10px] font-bold text-[var(--ink-muted)] uppercase">
                    {isVi ? 'Tiết kiệm vs Đức (DE)' : 'Savings vs Berlin'}
                  </p>
                  <p
                    data-testid="b2b-savings-de-pct"
                    className="font-mono-num mt-0.5 text-2xl font-extrabold text-blue-700 dark:text-blue-400"
                  >
                    -{result.vietnamB2bVsDeLocal.savingsPercent.toFixed(1)}%
                  </p>
                  <p className="font-mono-num text-[11px] font-bold text-[var(--ink-secondary)]">
                    {formatUsdExact(result.vietnamB2bVsDeLocal.teamAnnualSavingsUsd)}/yr
                  </p>
                </div>

                <div className="col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-right sm:col-span-1">
                  <p className="text-[10px] font-bold text-[var(--ink-muted)] uppercase">
                    {isVi ? 'Quy đổi VNĐ / năm' : 'Annual VND Saved'}
                  </p>
                  <p className="font-mono-num mt-0.5 text-lg font-extrabold text-[var(--ink-primary)]">
                    {formatVndCompact(result.vietnamB2bVsUsLocal.teamAnnualSavingsUsd, lang)}
                  </p>
                  <p className="font-mono-num text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    vs US EOR: -{result.vietnamB2bVsUsEor.savingsPercent.toFixed(1)}%
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Preset Selector & Global Parameters Bar */}
          <div className="surface-card rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--ink-primary)]">
                <SlidersIcon className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                <span>
                  {isVi ? 'Kịch bản Cấp bậc & Tham số Toàn cầu' : 'Seniority Benchmarks & Global Cost Levers'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ROLE_SALARY_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`preset-${preset.id}`}
                    onClick={() => handleApplyPreset(preset.id)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                      activePreset === preset.id
                        ? 'border-blue-600 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {isVi ? preset.labelVi : preset.labelEn}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-3">
              {/* Team Size */}
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="eor-headcount-slider" className="font-semibold text-[var(--ink-secondary)]">
                    {isVi ? 'Quy mô đội ngũ kỹ sư' : 'Engineering Headcount'}
                  </label>
                  <span
                    data-testid="eor-headcount-value"
                    className="font-mono-num font-extrabold text-blue-700 dark:text-blue-400"
                  >
                    {headcount} {isVi ? 'kỹ sư' : headcount > 1 ? 'engineers' : 'engineer'}
                  </span>
                </div>
                <input
                  id="eor-headcount-slider"
                  data-testid="eor-headcount-slider"
                  type="range"
                  min={1}
                  max={20}
                  step={1}
                  value={headcount}
                  onChange={(e) => setHeadcount(Number(e.target.value))}
                  className="coda-slider mt-2 w-full"
                />
              </div>

              {/* Deel / Remote Monthly EOR Fee */}
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="eor-fee-slider" className="font-semibold text-[var(--ink-secondary)]">
                    {isVi ? 'Phí nền tảng EOR (Deel / Remote)' : 'Deel / Remote EOR Fee'}
                  </label>
                  <span
                    data-testid="eor-fee-value"
                    className="font-mono-num font-extrabold text-[var(--ink-primary)]"
                  >
                    ${eorMonthlyFeeUsd}/mo ({formatUsdExact(eorMonthlyFeeUsd * 12)}/yr)
                  </span>
                </div>
                <input
                  id="eor-fee-slider"
                  data-testid="eor-fee-slider"
                  type="range"
                  min={299}
                  max={999}
                  step={50}
                  value={eorMonthlyFeeUsd}
                  onChange={(e) => setEorMonthlyFeeUsd(Number(e.target.value))}
                  className="coda-slider mt-2 w-full"
                />
              </div>

              {/* US Healthcare Benefit */}
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="us-health-slider" className="font-semibold text-[var(--ink-secondary)]">
                    {isVi ? 'Bảo hiểm Y tế DN Mỹ / năm' : 'US Employer Healthcare / Yr'}
                  </label>
                  <span className="font-mono-num font-extrabold text-[var(--ink-primary)]">
                    {formatUsdExact(usHealthcareAnnualUsd)}
                  </span>
                </div>
                <input
                  id="us-health-slider"
                  data-testid="us-health-slider"
                  type="range"
                  min={0}
                  max={24_000}
                  step={1_000}
                  value={usHealthcareAnnualUsd}
                  onChange={(e) => setUsHealthcareAnnualUsd(Number(e.target.value))}
                  className="coda-slider mt-2 w-full"
                />
              </div>
            </div>
          </div>

          {/* Main Visual Split: Left 4-Country SVG Bar Chart + Right Country Inspector & Salary Sliders */}
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Left: Interactive SVG 4-Country Employer Cost & Savings Bar Chart */}
            <section className="surface-card rounded-2xl p-5 lg:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold text-[var(--ink-primary)]">
                    {isVi
                      ? `Biểu đồ Tổng Chi phí Chủ sử dụng 4 Quốc gia (${headcount} nhân sự / năm · SVG)`
                      : `4-Country Annual Total Employer Cost Comparison (${headcount} seat${headcount > 1 ? 's' : ''} · SVG)`}
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                    {isVi
                      ? 'Nhấn vào từng quốc gia để xem chi tiết thuế bắt buộc & ngưỡng hòa vốn mở pháp nhân'
                      : 'Click any jurisdiction cluster to inspect statutory tax breakdown & entity break-even'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 text-[11px] font-bold">
                  <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                    <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" />
                    {isVi ? 'B2B Trực tiếp ($0)' : 'Direct B2B ($0)'}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-blue-700 dark:text-blue-400">
                    <span className="h-2.5 w-2.5 rounded-xs bg-blue-700" />
                    {isVi ? 'Pháp nhân nội địa' : 'Local Entity'}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-indigo-700 dark:text-indigo-400">
                    <span className="h-2.5 w-2.5 rounded-xs bg-indigo-500" />
                    {isVi ? `Global EOR (+$${eorMonthlyFeeUsd})` : `Global EOR (+$${eorMonthlyFeeUsd})`}
                  </span>
                </div>
              </div>

              <div className="mt-4 w-full overflow-hidden">
                <svg
                  data-testid="global-eor-svg-chart"
                  viewBox={`0 0 ${chartW} ${chartH}`}
                  className="h-auto w-full select-none"
                  role="img"
                  aria-label="4-country employer cost comparison chart across Vietnam, Singapore, Germany, and United States"
                >
                  {/* Vertical Gridlines & X-Axis Ticks */}
                  {xGridTicks.map((tickUsd) => {
                    const x = leftPad + toBarWidth(tickUsd);
                    const adjustedX = tickUsd === 0 ? leftPad : x;
                    return (
                      <g key={tickUsd}>
                        <line
                          x1={adjustedX}
                          y1={topPad}
                          x2={adjustedX}
                          y2={chartH - 26}
                          stroke="var(--border-subtle)"
                          strokeDasharray={tickUsd === 0 ? undefined : '3 3'}
                          strokeWidth={1}
                        />
                        <text
                          x={adjustedX}
                          y={chartH - 9}
                          textAnchor="middle"
                          fill="var(--ink-muted)"
                          fontSize="10"
                          className="font-mono-num"
                        >
                          {formatDualCurrency(tickUsd, currency, lang, true)}
                        </text>
                      </g>
                    );
                  })}

                  {/* 4 Jurisdiction Clustered Bars */}
                  {result.jurisdictions.map((row, idx) => {
                    const groupY = topPad + idx * 65;
                    const isSelected = row.code === selectedCountry;
                    const b2bVal = row.teamB2bAnnualUsd;
                    const localVal = row.teamLocalEntityAnnualUsd;
                    const eorVal = row.teamEorAnnualUsd;

                    return (
                      <g
                        key={row.code}
                        data-testid={`eor-svg-row-${row.code}`}
                        onClick={() => setSelectedCountry(row.code)}
                        className="cursor-pointer"
                      >
                        {/* Active row subtle highlight */}
                        <rect
                          x={2}
                          y={groupY - 4}
                          width={chartW - 4}
                          height={58}
                          rx={10}
                          fill={isSelected ? 'rgba(29, 78, 216, 0.06)' : 'transparent'}
                          stroke={isSelected ? 'rgba(29, 78, 216, 0.35)' : 'transparent'}
                          strokeWidth={1}
                        />

                        {/* Country Label + Statutory Burden Badge */}
                        <text
                          x={12}
                          y={groupY + 17}
                          fill="var(--ink-primary)"
                          fontSize="12"
                          fontWeight="800"
                        >
                          {row.code} · {isVi ? row.countryVi : row.countryEn}
                        </text>
                        <text
                          x={12}
                          y={groupY + 32}
                          fill="var(--ink-muted)"
                          fontSize="10"
                          fontWeight="600"
                        >
                          {row.cityHub}
                        </text>
                        <text
                          x={12}
                          y={groupY + 46}
                          fill={row.code === 'VN' ? '#059669' : '#1d4ed8'}
                          fontSize="9.5"
                          fontWeight="700"
                          className="font-mono-num"
                        >
                          +{formatPercent(row.mandatoryEmployerBurdenPct, 1)}{' '}
                          {isVi ? 'BH/thuế DN' : 'statutory'}
                        </text>

                        {/* Bar 1: Direct B2B Contractor ($0 Overhead) */}
                        <rect
                          x={leftPad}
                          y={groupY + 4}
                          width={toBarWidth(b2bVal)}
                          height={12}
                          rx={3}
                          fill="#059669"
                        />
                        <text
                          x={leftPad + toBarWidth(b2bVal) + 6}
                          y={groupY + 13.5}
                          fill="#059669"
                          fontSize="9.5"
                          fontWeight="700"
                          className="font-mono-num"
                        >
                          {formatDualCurrency(b2bVal, currency, lang, true)}
                        </text>

                        {/* Bar 2: Local Entity Statutory Payroll */}
                        <rect
                          x={leftPad}
                          y={groupY + 20}
                          width={toBarWidth(localVal)}
                          height={12}
                          rx={3}
                          fill="#1d4ed8"
                        />
                        <text
                          x={leftPad + toBarWidth(localVal) + 6}
                          y={groupY + 29.5}
                          fill="var(--ink-primary)"
                          fontSize="9.5"
                          fontWeight="700"
                          className="font-mono-num"
                        >
                          {formatDualCurrency(localVal, currency, lang, true)}
                        </text>

                        {/* Bar 3: Deel / Remote Global EOR */}
                        <rect
                          x={leftPad}
                          y={groupY + 36}
                          width={toBarWidth(eorVal)}
                          height={12}
                          rx={3}
                          fill="#6366f1"
                        />
                        <text
                          x={leftPad + toBarWidth(eorVal) + 6}
                          y={groupY + 45.5}
                          fill="var(--ink-secondary)"
                          fontSize="9.5"
                          fontWeight="600"
                          className="font-mono-num"
                        >
                          {formatDualCurrency(eorVal, currency, lang, true)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </section>

            {/* Right: Selected Jurisdiction Statutory Breakdown & Live Base Salary Tuning */}
            <section className="surface-card flex flex-col justify-between rounded-2xl p-5 lg:col-span-5">
              <div>
                {/* Quick Jurisdiction Tabs */}
                <div className="grid grid-cols-4 gap-1.5">
                  {result.jurisdictions.map((row) => (
                    <button
                      key={row.code}
                      type="button"
                      data-testid={`inspect-country-${row.code}`}
                      onClick={() => setSelectedCountry(row.code)}
                      className={`cursor-pointer rounded-lg border px-2 py-1.5 text-center text-xs font-extrabold transition ${
                        selectedCountry === row.code
                          ? 'border-blue-600 bg-blue-600/12 text-blue-700 dark:text-blue-300'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      {row.code}
                    </button>
                  ))}
                </div>

                {/* Selected Country Header */}
                <div className="mt-4 flex items-start justify-between gap-2">
                  <div>
                    <h3
                      data-testid="inspected-country-heading"
                      className="text-base font-extrabold text-[var(--ink-primary)]"
                    >
                      {isVi ? inspectedRow.countryVi : inspectedRow.countryEn} ·{' '}
                      {inspectedRow.cityHub}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                      {isVi ? inspectedMeta.statutorySummaryVi : inspectedMeta.statutorySummaryEn}
                    </p>
                  </div>
                  <span className="font-mono-num shrink-0 rounded-lg bg-blue-600/10 px-2.5 py-1 text-xs font-extrabold text-blue-700 dark:text-blue-400">
                    +{formatPercent(inspectedRow.mandatoryEmployerBurdenPct, 1)}
                  </span>
                </div>

                {/* Editable Annual Base Salary Slider for Selected Jurisdiction */}
                <div className="surface-elevated mt-3.5 rounded-xl p-3">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="country-salary-slider"
                      className="font-semibold text-[var(--ink-secondary)]"
                    >
                      {isVi ? `Lương Gross năm (${inspectedRow.code})` : `${inspectedRow.code} Annual Base Salary`}
                    </label>
                    <span
                      data-testid="inspected-salary-value"
                      className="font-mono-num font-extrabold text-blue-700 dark:text-blue-400"
                    >
                      {formatUsdExact(inspectedRow.annualBaseUsd)}
                    </span>
                  </div>
                  <input
                    id="country-salary-slider"
                    data-testid="country-salary-slider"
                    type="range"
                    min={24_000}
                    max={280_000}
                    step={2_000}
                    value={inspectedRow.annualBaseUsd}
                    onChange={(e) => handleSalaryChange(inspectedRow.code, Number(e.target.value))}
                    className="coda-slider mt-2 w-full"
                  />
                </div>

                {/* Itemized Statutory Employer Burden Table */}
                <div className="mt-4 space-y-2">
                  <p className="text-[11px] font-extrabold tracking-wide text-[var(--ink-muted)] uppercase">
                    {isVi ? 'Bóc tách Đóng góp Bắt buộc Chủ sử dụng / năm' : 'Mandatory Employer Statutory Stack / Yr'}
                  </p>
                  {inspectedRow.statutoryItems.map((item) => (
                    <div
                      key={item.code}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-bold text-[var(--ink-primary)]">
                          {isVi ? item.labelVi : item.labelEn}
                        </p>
                        <p className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                          {item.rateLabel}
                          {item.cappedAtUsd
                            ? ` · ${isVi ? 'Trần' : 'Cap'} ${formatUsdExact(item.cappedAtUsd)}`
                            : ` · ${isVi ? 'Không trần' : 'Uncapped'}`}
                        </p>
                      </div>
                      <span className="font-mono-num font-extrabold text-[var(--ink-primary)]">
                        {formatDualCurrency(item.amountUsd, currency, lang)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Entity Setup vs EOR Break-even Footer */}
              <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[var(--border-subtle)] pt-3.5 text-xs">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
                  <div className="flex items-center gap-1 text-[10px] font-bold text-[var(--ink-muted)]">
                    <BuildingIcon className="h-3.5 w-3.5" />
                    <span>{isVi ? 'Mở Pháp nhân (Ước tính)' : 'Local Entity Setup'}</span>
                  </div>
                  <p className="font-mono-num mt-1 font-extrabold text-[var(--ink-primary)]">
                    {formatUsdExact(inspectedRow.entitySetupCostUsd)}
                  </p>
                  <p className="text-[10px] text-[var(--ink-muted)]">
                    {isVi ? 'Hòa vốn vs EOR:' : 'Break-even vs EOR:'}{' '}
                    <strong className="text-blue-700 dark:text-blue-400">
                      {inspectedRow.entityBreakEvenHeadcount}+ {isVi ? 'người' : 'seats'}
                    </strong>
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-600/25 bg-emerald-600/8 p-2.5">
                  <div className="flex items-center gap-1 text-[10px] font-bold text-emerald-800 dark:text-emerald-300">
                    <CheckIcon className="h-3.5 w-3.5" />
                    <span>{isVi ? 'Hợp đồng B2B trực tiếp' : 'Direct B2B Model'}</span>
                  </div>
                  <p className="font-mono-num mt-1 font-extrabold text-emerald-700 dark:text-emerald-400">
                    $0 {isVi ? 'phí nền tảng' : 'overhead'}
                  </p>
                  <p className="text-[10px] text-emerald-800/80 dark:text-emerald-300/80">
                    {isVi ? 'Tiết kiệm EOR:' : 'Saves vs EOR:'}{' '}
                    <strong>
                      {formatUsdExact(
                        inspectedRow.eorAnnualUsd - inspectedRow.b2bContractorAnnualUsd
                      )}
                      /yr
                    </strong>
                  </p>
                </div>
              </div>
            </section>
          </div>

          {/* 4-Country Executive Comparison Matrix Table */}
          <section className="surface-card overflow-hidden rounded-2xl">
            <div className="border-b border-[var(--border-subtle)] px-5 py-3.5">
              <h2 className="text-sm font-extrabold text-[var(--ink-primary)]">
                {isVi
                  ? 'Bảng Đối chiếu Chi phí Tuyển dụng Toàn cầu 4 Quốc gia (Local Entity vs EOR vs B2B)'
                  : '4-Jurisdiction Global Employment Cost Ledger (Local Entity vs EOR vs Direct B2B)'}
              </h2>
            </div>
            <div className="overflow-x-auto thin-scroll">
              <table className="w-full min-w-[740px] text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[11px] font-bold text-[var(--ink-secondary)]">
                  <tr>
                    <th className="px-4 py-2.5">{isVi ? 'Quốc gia / Trung tâm' : 'Jurisdiction'}</th>
                    <th className="px-4 py-2.5 text-right">{isVi ? 'Lương Base / năm' : 'Annual Base'}</th>
                    <th className="px-4 py-2.5 text-right">{isVi ? 'BH & Thuế DN' : 'Statutory Burden'}</th>
                    <th className="px-4 py-2.5 text-right">{isVi ? 'Pháp nhân nội địa' : 'Local Entity'}</th>
                    <th className="px-4 py-2.5 text-right">
                      {isVi ? `Deel / Remote EOR` : `Global EOR ($${eorMonthlyFeeUsd}/mo)`}
                    </th>
                    <th className="px-4 py-2.5 text-right">{isVi ? 'B2B Trực tiếp ($0)' : 'Direct B2B ($0)'}</th>
                    <th className="px-4 py-2.5 text-right">{isVi ? 'Lợi thế VN B2B' : 'VN B2B Advantage'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {result.jurisdictions.map((row) => {
                    const vnB2b = result.jurisdictions.find((j) => j.code === 'VN')!
                      .b2bContractorAnnualUsd;
                    const deltaVsVnB2b = row.localEntityAnnualUsd - vnB2b;
                    const deltaPct =
                      row.localEntityAnnualUsd > 0
                        ? (deltaVsVnB2b / row.localEntityAnnualUsd) * 100
                        : 0;
                    return (
                      <tr
                        key={row.code}
                        onClick={() => setSelectedCountry(row.code)}
                        className={`cursor-pointer transition hover:bg-[var(--bg-hover)] ${
                          selectedCountry === row.code ? 'bg-blue-600/6' : ''
                        }`}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num inline-flex h-6 w-8 items-center justify-center rounded bg-blue-600/12 text-[11px] font-extrabold text-blue-700 dark:text-blue-300">
                              {row.code}
                            </span>
                            <div>
                              <p className="font-extrabold text-[var(--ink-primary)]">
                                {isVi ? row.countryVi : row.countryEn}
                              </p>
                              <p className="text-[10px] text-[var(--ink-muted)]">{row.cityHub}</p>
                            </div>
                          </div>
                        </td>
                        <td className="font-mono-num px-4 py-3 text-right font-semibold text-[var(--ink-primary)]">
                          <div>{formatUsdExact(row.annualBaseUsd)}</div>
                          <div className="text-[10px] text-[var(--ink-muted)]">
                            {formatVndCompact(row.annualBaseUsd, lang)}
                          </div>
                        </td>
                        <td className="font-mono-num px-4 py-3 text-right">
                          <div className="font-bold text-[var(--ink-primary)]">
                            +{formatUsdExact(row.mandatoryEmployerBurdenUsd)}
                          </div>
                          <div className="text-[10px] font-bold text-blue-700 dark:text-blue-400">
                            {formatPercent(row.mandatoryEmployerBurdenPct, 1)}
                          </div>
                        </td>
                        <td className="font-mono-num px-4 py-3 text-right font-extrabold text-blue-700 dark:text-blue-400">
                          <div>{formatUsdExact(row.localEntityAnnualUsd)}</div>
                          <div className="text-[10px] font-normal text-[var(--ink-muted)]">
                            {formatVndCompact(row.localEntityAnnualUsd, lang)}
                          </div>
                        </td>
                        <td className="font-mono-num px-4 py-3 text-right font-bold text-indigo-700 dark:text-indigo-400">
                          <div>{formatUsdExact(row.eorAnnualUsd)}</div>
                          <div className="text-[10px] font-normal text-[var(--ink-muted)]">
                            +{formatPercent(row.eorTotalBurdenPct, 1)} total
                          </div>
                        </td>
                        <td className="font-mono-num px-4 py-3 text-right font-extrabold text-emerald-700 dark:text-emerald-400">
                          {formatUsdExact(row.b2bContractorAnnualUsd)}
                        </td>
                        <td className="font-mono-num px-4 py-3 text-right">
                          {row.code === 'VN' ? (
                            <span className="rounded-md bg-emerald-600/15 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
                              {isVi ? 'CHUẨN B2B' : 'BENCHMARK'}
                            </span>
                          ) : (
                            <span className="font-extrabold text-emerald-700 dark:text-emerald-400">
                              -{deltaPct.toFixed(1)}% ({formatUsdExact(deltaVsVnB2b)})
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* SECTION 2: 4-YEAR STARTUP EQUITY / ESOP VESTING & 1-YEAR CLIFF TAX SIMULATOR */}
      {viewFocus !== 'eor' && <EsopVestingPanel lang={lang} currency={currency} />}
    </div>
  );
}

export default GlobalEorLab;
