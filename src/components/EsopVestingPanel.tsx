import { useDeferredValue, useMemo, useState } from 'react';
import {
  simulateEsopVesting,
  type EsopTaxRegime,
} from '../engines/esopVestingEngine';
import { USD_EXCHANGE_RATE } from '../engines/pricing';
import { formatPercent, type Currency, type Lang } from '../i18n/translations';
import { ShieldCheckIcon, SlidersIcon, TrendingUpIcon } from './Icons';

export interface EsopVestingPanelProps {
  lang: Lang;
  currency: Currency;
}

function formatUsdOrVnd(usd: number, currency: Currency, lang: Lang, compact = false): string {
  if (currency === 'VND') {
    const vnd = Math.round(usd * USD_EXCHANGE_RATE);
    if (compact && Math.abs(vnd) >= 1_000_000_000) {
      return `${(vnd / 1_000_000_000).toFixed(2)}${lang === 'vi' ? ' tỷ' : 'B₫'}`;
    }
    if (compact && Math.abs(vnd) >= 1_000_000) {
      return `${(vnd / 1_000_000).toFixed(1)}${lang === 'vi' ? 'tr' : 'M₫'}`;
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
    maximumFractionDigits: Math.abs(usd) >= 100 ? 0 : 2,
  }).format(usd);
}

function formatShares(shares: number): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(shares);
}

export function EsopVestingPanel({ lang, currency }: EsopVestingPanelProps) {
  const [optionGrantShares, setOptionGrantShares] = useState<number>(60_000);
  const [strikePriceUsd, setStrikePriceUsd] = useState<number>(1.0);
  const [current409AFmvUsd, setCurrent409AFmvUsd] = useState<number>(2.5);
  const [exitMultiple, setExitMultiple] = useState<number>(5);
  const [cliffMonths, setCliffMonths] = useState<number>(12);
  const [selectedTaxRegime, setSelectedTaxRegime] = useState<EsopTaxRegime>('VN_SECURITIES_0_1');
  const [inspectMonth, setInspectMonth] = useState<number>(12);

  const isVi = lang === 'vi';
  const deferredGrantShares = useDeferredValue(optionGrantShares);
  const deferredStrike = useDeferredValue(strikePriceUsd);
  const deferredFmv = useDeferredValue(current409AFmvUsd);
  const deferredExitMultiple = useDeferredValue(exitMultiple);

  const result = useMemo(
    () =>
      simulateEsopVesting({
        optionGrantShares: deferredGrantShares,
        strikePriceUsd: deferredStrike,
        current409AFmvUsd: deferredFmv,
        exitMultiple: deferredExitMultiple,
        totalMonths: 48,
        cliffMonths,
        selectedTaxRegime,
      }),
    [
      deferredGrantShares,
      deferredStrike,
      deferredFmv,
      deferredExitMultiple,
      cliffMonths,
      selectedTaxRegime,
    ]
  );

  const inspectedPoint = result.schedule[Math.min(48, Math.max(0, inspectMonth))] ?? result.schedule[48];

  // SVG 48-Month Cumulative Vested Equity & Net Exit Payout Curve geometry
  const svgW = 640;
  const svgH = 268;
  const padLeft = 66;
  const padRight = 24;
  const padTop = 34;
  const padBottom = 38;
  const plotW = svgW - padLeft - padRight;
  const plotH = svgH - padTop - padBottom;

  const maxPayout = Math.max(10_000, result.totalVnNetExitPayoutUsd, result.totalUsNetExitPayoutUsd);
  const yCeiling = Math.ceil((maxPayout * 1.12) / 10_000) * 10_000;

  const toX = (month: number) => padLeft + (month / 48) * plotW;
  const toY = (valUsd: number) => padTop + plotH - (Math.max(0, valUsd) / Math.max(1, yCeiling)) * plotH;

  // Build crisp staircase/step paths so the Month-12 Cliff vertical jump is exact
  const vnLinePath = useMemo(() => {
    const segs: string[] = [];
    for (let i = 0; i < result.schedule.length; i += 1) {
      const pt = result.schedule[i];
      const x = toX(pt.month);
      const y = toY(pt.vnNetExitPayoutUsd);
      if (i === 0) {
        segs.push(`M ${x.toFixed(1)} ${y.toFixed(1)}`);
      } else {
        const prevY = toY(result.schedule[i - 1].vnNetExitPayoutUsd);
        // Step horizontally to current month then jump vertically (clearly shows M12 cliff wall)
        segs.push(`L ${x.toFixed(1)} ${prevY.toFixed(1)}`);
        segs.push(`L ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
    }
    return segs.join(' ');
  }, [result.schedule, yCeiling]);

  const vnAreaPath = useMemo(() => {
    const baseY = (padTop + plotH).toFixed(1);
    return `${vnLinePath} L ${toX(48).toFixed(1)} ${baseY} L ${toX(0).toFixed(1)} ${baseY} Z`;
  }, [vnLinePath]);

  const usLinePath = useMemo(() => {
    const segs: string[] = [];
    for (let i = 0; i < result.schedule.length; i += 1) {
      const pt = result.schedule[i];
      const x = toX(pt.month);
      const y = toY(pt.usNetExitPayoutUsd);
      if (i === 0) {
        segs.push(`M ${x.toFixed(1)} ${y.toFixed(1)}`);
      } else {
        const prevY = toY(result.schedule[i - 1].usNetExitPayoutUsd);
        segs.push(`L ${x.toFixed(1)} ${prevY.toFixed(1)}`);
        segs.push(`L ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
    }
    return segs.join(' ');
  }, [result.schedule, yCeiling]);

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => Math.round(yCeiling * ratio));
  const xTicks = [0, 12, 24, 36, 48];
  const cliffPoint = result.schedule[12];

  return (
    <section
      data-testid="esop-vesting-panel"
      className="surface-card rounded-2xl p-5 sm:p-6"
      aria-label="4-Year Startup Equity and ESOP Vesting Tax Simulator"
    >
      {/* Section Header */}
      <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-600/25 bg-emerald-600/10 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-emerald-700 dark:text-emerald-300">
            <TrendingUpIcon className="h-3 w-3" />
            <span>
              {isVi
                ? 'MÔ PHỎNG ESOP 4 NĂM · CLIFF 12 THÁNG & THUẾ CHUYỂN NHƯỢNG'
                : '4-YEAR ESOP VESTING LAB · 1-YEAR CLIFF & EXIT TAX SIMULATOR'}
            </span>
          </div>
          <h2 className="mt-1.5 text-lg font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-xl">
            {isVi
              ? 'Mô phỏng Lịch Vesting Cổ phần ESOP 48 Tháng & So sánh Thuế VN (0.1%) vs Mỹ (20%)'
              : '4-Year Startup ESOP Vesting Curve & Vietnam (0.1%) vs US (20%) Exit Tax Lab'}
          </h2>
          <p className="mt-1 max-w-3xl text-xs text-[var(--ink-secondary)] sm:text-sm">
            {isVi
              ? 'Tính chính xác mốc mở khóa Cliff 25% tại Tháng 12, tốc độ vest 1/48 mỗi tháng, chi phí thực hiện quyền (Exercise Cost) và lợi thế thuế chuyển nhượng chứng khoán 0.1% tại Việt Nam so với thuế LTCG 20% tại Mỹ.'
              : 'Models 4-Year / 1-Year Cliff (25% unlock at Month 12 + 1/48th monthly), option exercise cost, projected exit multiple, and Vietnam 0.1% Securities Transfer Tax vs US 20% Federal Long-Term Capital Gains Tax.'}
          </p>
        </div>

        {/* Tax Regime Toggle */}
        <div className="inline-flex shrink-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 text-xs font-bold">
          <button
            type="button"
            data-testid="esop-tax-vn"
            onClick={() => setSelectedTaxRegime('VN_SECURITIES_0_1')}
            className={`cursor-pointer rounded-lg px-3 py-1.5 transition ${
              selectedTaxRegime === 'VN_SECURITIES_0_1'
                ? 'bg-[var(--bg-surface)] text-blue-700 shadow-2xs dark:text-blue-400'
                : 'text-[var(--ink-secondary)]'
            }`}
          >
            {isVi ? 'VN 0.1% Chuyển nhượng' : 'VN 0.1% Securities Tax'}
          </button>
          <button
            type="button"
            data-testid="esop-tax-us"
            onClick={() => setSelectedTaxRegime('US_LTCG_20')}
            className={`cursor-pointer rounded-lg px-3 py-1.5 transition ${
              selectedTaxRegime === 'US_LTCG_20'
                ? 'bg-[var(--bg-surface)] text-blue-700 shadow-2xs dark:text-blue-400'
                : 'text-[var(--ink-secondary)]'
            }`}
          >
            {isVi ? 'US 20% Capital Gains' : 'US 20% Capital Gains'}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="surface-elevated rounded-xl p-3.5">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
            {isVi ? 'Giá cổ phiếu khi Exit' : 'Projected Exit Price'}
          </p>
          <p
            data-testid="esop-exit-price"
            className="font-mono-num mt-1 text-xl font-extrabold text-[var(--ink-primary)]"
          >
            ${result.projectedExitSharePriceUsd.toFixed(2)}
            <span className="ml-1 text-xs font-semibold text-[var(--ink-muted)]">
              ({exitMultiple}×)
            </span>
          </p>
          <p className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
            409A ${current409AFmvUsd.toFixed(2)} · Strike ${strikePriceUsd.toFixed(2)}
          </p>
        </div>

        <div className="surface-elevated rounded-xl p-3.5">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
            {isVi ? 'Thực lĩnh Net Exit (Thuế VN 0.1%)' : 'VN Net Exit Payout (0.1% Tax)'}
          </p>
          <p
            data-testid="esop-vn-net-payout"
            className="font-mono-num mt-1 text-xl font-extrabold text-blue-700 dark:text-blue-400"
          >
            {formatUsdOrVnd(result.totalVnNetExitPayoutUsd, currency, lang, true)}
          </p>
          <p className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
            {isVi ? 'Thuế VN:' : 'VN Tax:'}{' '}
            {formatUsdOrVnd(result.totalVnSecuritiesTaxUsd, currency, lang)}
          </p>
        </div>

        <div className="surface-elevated rounded-xl p-3.5">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
            {isVi ? 'Thực lĩnh Net Exit (Thuế Mỹ 20%)' : 'US Net Exit Payout (20% LTCG)'}
          </p>
          <p
            data-testid="esop-us-net-payout"
            className="font-mono-num mt-1 text-xl font-extrabold text-[var(--ink-primary)]"
          >
            {formatUsdOrVnd(result.totalUsNetExitPayoutUsd, currency, lang, true)}
          </p>
          <p className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
            {isVi ? 'Thuế Mỹ:' : 'US Tax:'}{' '}
            {formatUsdOrVnd(result.totalUsCapitalGainsTaxUsd, currency, lang)}
          </p>
        </div>

        <div className="rounded-xl border border-emerald-600/25 bg-emerald-600/8 p-3.5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
              {isVi ? 'Tiết kiệm Thuế tại VN vs Mỹ' : 'VN vs US Tax Savings'}
            </p>
            <ShieldCheckIcon className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p
            data-testid="esop-vn-tax-savings"
            className="font-mono-num mt-1 text-xl font-extrabold text-emerald-700 dark:text-emerald-400"
          >
            +{formatUsdOrVnd(result.vnVsUsTaxSavingsUsd, currency, lang, true)}
          </p>
          <p className="font-mono-num mt-0.5 text-[10px] font-semibold text-emerald-800/80 dark:text-emerald-300/80">
            {isVi ? 'M12 Cliff:' : 'M12 Cliff:'} {formatShares(result.cliffUnlockShares)}{' '}
            {isVi ? 'cổ phiếu' : 'shares'}
          </p>
        </div>
      </div>

      {/* Main Split Grid: Left Controls + Right Interactive SVG 48-Month Cliff Curve */}
      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        {/* Left: Interactive ESOP Sliders */}
        <div className="surface-elevated space-y-4 rounded-2xl p-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--ink-primary)]">
              <SlidersIcon className="h-4 w-4 text-blue-700 dark:text-blue-400" />
              <span>{isVi ? 'Thông số Gói Quyền chọn ESOP' : 'Option Grant & Valuation Inputs'}</span>
            </div>
            <span className="font-mono-num rounded-md bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink-muted)]">
              {cliffMonths === 12 ? '4Y / 1Y Cliff' : '4Y / No Cliff'}
            </span>
          </div>

          {/* Option Grant Shares */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="esop-grant-slider" className="font-semibold text-[var(--ink-secondary)]">
                {isVi ? 'Số lượng quyền chọn (Option Grant)' : 'Option Grant Shares'}
              </label>
              <span
                data-testid="esop-grant-value"
                className="font-mono-num font-extrabold text-blue-700 dark:text-blue-400"
              >
                {formatShares(optionGrantShares)} {isVi ? 'CP' : 'sh'}
              </span>
            </div>
            <input
              id="esop-grant-slider"
              data-testid="esop-grant-slider"
              type="range"
              min={10_000}
              max={250_000}
              step={5_000}
              value={optionGrantShares}
              onChange={(e) => setOptionGrantShares(Number(e.target.value))}
              className="coda-slider mt-2 w-full"
            />
            <div className="font-mono-num mt-1 flex justify-between text-[10px] text-[var(--ink-muted)]">
              <span>10,000</span>
              <span>120,000</span>
              <span>250,000</span>
            </div>
          </div>

          {/* Strike Price */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="esop-strike-slider" className="font-semibold text-[var(--ink-secondary)]">
                {isVi ? 'Giá thực hiện quyền (Strike Price)' : 'Exercise Strike Price'}
              </label>
              <span className="font-mono-num font-extrabold text-[var(--ink-primary)]">
                ${strikePriceUsd.toFixed(2)}
              </span>
            </div>
            <input
              id="esop-strike-slider"
              data-testid="esop-strike-slider"
              type="range"
              min={0.5}
              max={5.0}
              step={0.25}
              value={strikePriceUsd}
              onChange={(e) => setStrikePriceUsd(Number(e.target.value))}
              className="coda-slider mt-2 w-full"
            />
            <div className="font-mono-num mt-1 flex justify-between text-[10px] text-[var(--ink-muted)]">
              <span>$0.50</span>
              <span>$2.50</span>
              <span>$5.00</span>
            </div>
          </div>

          {/* Current 409A FMV */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="esop-fmv-slider" className="font-semibold text-[var(--ink-secondary)]">
                {isVi ? 'Giá định giá 409A hiện tại (FMV)' : 'Current 409A Fair Market Value'}
              </label>
              <span className="font-mono-num font-extrabold text-[var(--ink-primary)]">
                ${current409AFmvUsd.toFixed(2)}
              </span>
            </div>
            <input
              id="esop-fmv-slider"
              data-testid="esop-fmv-slider"
              type="range"
              min={0.5}
              max={15.0}
              step={0.25}
              value={current409AFmvUsd}
              onChange={(e) => setCurrent409AFmvUsd(Number(e.target.value))}
              className="coda-slider mt-2 w-full"
            />
            <div className="font-mono-num mt-1 flex justify-between text-[10px] text-[var(--ink-muted)]">
              <span>$0.50</span>
              <span>$7.50</span>
              <span>$15.00</span>
            </div>
          </div>

          {/* Projected Exit Multiple */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="esop-multiple-slider" className="font-semibold text-[var(--ink-secondary)]">
                {isVi ? 'Hệ số nhân khi Exit / IPO' : 'Projected Exit Multiple (vs 409A)'}
              </label>
              <span
                data-testid="esop-multiple-value"
                className="font-mono-num rounded bg-blue-600/12 px-2 py-0.5 font-extrabold text-blue-700 dark:text-blue-400"
              >
                {exitMultiple.toFixed(1)}× → ${result.projectedExitSharePriceUsd.toFixed(2)}
              </span>
            </div>
            <input
              id="esop-multiple-slider"
              data-testid="esop-multiple-slider"
              type="range"
              min={2}
              max={15}
              step={0.5}
              value={exitMultiple}
              onChange={(e) => setExitMultiple(Number(e.target.value))}
              className="coda-slider mt-2 w-full"
            />
            <div className="font-mono-num mt-1 flex justify-between text-[10px] text-[var(--ink-muted)]">
              <span>2×</span>
              <span>5× (Series B/C)</span>
              <span>10×</span>
              <span>15× (IPO)</span>
            </div>
          </div>

          {/* Vesting Cliff Switch */}
          <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
            <span className="text-xs font-semibold text-[var(--ink-secondary)]">
              {isVi ? 'Lịch trình Vesting' : 'Vesting Schedule'}
            </span>
            <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 text-[11px] font-bold">
              <button
                type="button"
                data-testid="esop-cliff-12"
                onClick={() => setCliffMonths(12)}
                className={`cursor-pointer rounded-md px-2.5 py-1 transition ${
                  cliffMonths === 12
                    ? 'bg-blue-700 text-white'
                    : 'text-[var(--ink-secondary)]'
                }`}
              >
                {isVi ? 'Cliff 12T (25%)' : '12M Cliff (25%)'}
              </button>
              <button
                type="button"
                data-testid="esop-cliff-0"
                onClick={() => setCliffMonths(0)}
                className={`cursor-pointer rounded-md px-2.5 py-1 transition ${
                  cliffMonths === 0
                    ? 'bg-blue-700 text-white'
                    : 'text-[var(--ink-secondary)]'
                }`}
              >
                {isVi ? 'Tháng 1/48' : 'No Cliff'}
              </button>
            </div>
          </div>

          {/* Exercise Cost & Annualized Equity Summary */}
          <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs">
            <div>
              <p className="text-[10px] font-semibold text-[var(--ink-muted)]">
                {isVi ? 'Chi phí mua quyền (48T)' : 'Total Exercise Cost'}
              </p>
              <p className="font-mono-num mt-0.5 font-extrabold text-[var(--ink-primary)]">
                {formatUsdOrVnd(result.totalExerciseCostUsd, currency, lang)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-[var(--ink-muted)]">
                {isVi ? 'Cổ phần Net / năm (TB 4 năm)' : 'Annualized Net Equity / Yr'}
              </p>
              <p className="font-mono-num mt-0.5 font-extrabold text-emerald-700 dark:text-emerald-400">
                {formatUsdOrVnd(result.annualizedNetEquityCompUsd, currency, lang, true)}
              </p>
            </div>
          </div>
        </div>

        {/* Right: Interactive SVG 48-Month Cumulative Vested Equity & Net Exit Payout Curve */}
        <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[var(--ink-primary)]">
                {isVi
                  ? 'Đường cong Tích lũy Vesting 48 Tháng & Thực lĩnh Net Exit (SVG)'
                  : '48-Month Cumulative Vested Equity & Net Exit Payout Curve (SVG)'}
              </h3>
              <p className="text-[11px] text-[var(--ink-muted)]">
                {isVi
                  ? 'Bước nhảy 25% tại M12 Cliff · So sánh đường Net VN (0.1%) vs Net Mỹ (20% LTCG)'
                  : '25% Cliff Jump at Month 12 · Compares VN Net Payout (0.1%) vs US Net Payout (20% LTCG)'}
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1.5 text-blue-700 dark:text-blue-400">
                <span className="h-2.5 w-2.5 rounded-full bg-blue-700 dark:bg-blue-400" />
                VN Net (0.1%)
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                <span className="h-0.5 w-3.5 border-t-2 border-dashed border-amber-600" />
                US Net (20%)
              </span>
            </div>
          </div>

          <div className="mt-3 w-full overflow-hidden">
            <svg
              data-testid="esop-vesting-svg"
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="h-auto w-full select-none"
              role="img"
              aria-label="48-month ESOP vesting curve showing Month-12 25% cliff jump and Vietnam vs US net exit payout"
            >
              <defs>
                <linearGradient id="esopVnAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {/* Horizontal Gridlines & Y-axis Labels */}
              {yTicks.map((tickVal) => {
                const y = toY(tickVal);
                return (
                  <g key={tickVal}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={svgW - padRight}
                      y2={y}
                      stroke="var(--border-subtle)"
                      strokeDasharray={tickVal === 0 ? undefined : '3 3'}
                      strokeWidth={1}
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fill="var(--ink-muted)"
                      fontSize="10"
                      className="font-mono-num"
                    >
                      {formatUsdOrVnd(tickVal, currency, lang, true)}
                    </text>
                  </g>
                );
              })}

              {/* Pre-cliff shaded zone (Month 0..12) when 12M cliff is active */}
              {cliffMonths === 12 && (
                <rect
                  x={toX(0)}
                  y={padTop}
                  width={toX(12) - toX(0)}
                  height={plotH}
                  fill="rgba(100, 116, 139, 0.06)"
                />
              )}

              {/* Area under VN Net curve */}
              <path d={vnAreaPath} fill="url(#esopVnAreaGrad)" />

              {/* US Net (20% LTCG) Dashed Curve */}
              <path
                d={usLinePath}
                fill="none"
                stroke="#d97706"
                strokeWidth={2}
                strokeDasharray="5 4"
                strokeLinejoin="round"
              />

              {/* VN Net (0.1% Securities Tax) Primary Curve */}
              <path
                d={vnLinePath}
                fill="none"
                stroke="#1d4ed8"
                strokeWidth={2.75}
                strokeLinejoin="round"
              />

              {/* Month-12 Cliff Vertical Highlight Marker */}
              {cliffMonths === 12 && (
                <g data-testid="esop-cliff-marker">
                  <line
                    x1={toX(12)}
                    y1={padTop}
                    x2={toX(12)}
                    y2={padTop + plotH}
                    stroke="#059669"
                    strokeWidth={1.6}
                    strokeDasharray="4 3"
                  />
                  <circle
                    cx={toX(12)}
                    cy={toY(cliffPoint.vnNetExitPayoutUsd)}
                    r={5.5}
                    fill="#059669"
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                  <rect
                    x={toX(12) - 71}
                    y={padTop - 25}
                    width={142}
                    height={20}
                    rx={6}
                    fill="#059669"
                  />
                  <text
                    x={toX(12)}
                    y={padTop - 12}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="9.5"
                    fontWeight="700"
                    className="font-mono-num"
                  >
                    M12 Cliff · 25% Unlock
                  </text>
                </g>
              )}

              {/* Active Inspected Month Indicator */}
              <g>
                <line
                  x1={toX(inspectedPoint.month)}
                  y1={padTop}
                  x2={toX(inspectedPoint.month)}
                  y2={padTop + plotH}
                  stroke="#1d4ed8"
                  strokeOpacity={0.35}
                  strokeWidth={1.2}
                />
                <circle
                  cx={toX(inspectedPoint.month)}
                  cy={toY(inspectedPoint.vnNetExitPayoutUsd)}
                  r={6}
                  fill="#1d4ed8"
                  stroke="#ffffff"
                  strokeWidth={2}
                />
                <circle
                  cx={toX(inspectedPoint.month)}
                  cy={toY(inspectedPoint.usNetExitPayoutUsd)}
                  r={4.5}
                  fill="#d97706"
                  stroke="#ffffff"
                  strokeWidth={1.5}
                />
              </g>

              {/* X-Axis Labels */}
              {xTicks.map((m) => (
                <g key={m}>
                  <line
                    x1={toX(m)}
                    y1={padTop + plotH}
                    x2={toX(m)}
                    y2={padTop + plotH + 5}
                    stroke="var(--border-strong)"
                  />
                  <text
                    x={toX(m)}
                    y={padTop + plotH + 19}
                    textAnchor="middle"
                    fill={m === 12 && cliffMonths === 12 ? '#059669' : 'var(--ink-muted)'}
                    fontSize="10.5"
                    fontWeight={m === 12 && cliffMonths === 12 ? '800' : '600'}
                    className="font-mono-num"
                  >
                    {m === 12 && cliffMonths === 12 ? 'M12 Cliff' : `M${m}`}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          {/* Interactive Month Scrubber + Live Readout */}
          <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {[6, 12, 24, 36, 48].map((m) => (
                  <button
                    key={m}
                    type="button"
                    data-testid={`esop-jump-m${m}`}
                    onClick={() => setInspectMonth(m)}
                    className={`font-mono-num cursor-pointer rounded-md px-2 py-1 text-[11px] font-bold transition ${
                      inspectMonth === m
                        ? 'bg-blue-700 text-white'
                        : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {m === 12 && cliffMonths === 12 ? 'M12 Cliff' : `M${m}`}
                  </button>
                ))}
              </div>
              <span
                data-testid="esop-inspect-readout"
                className="font-mono-num text-xs font-extrabold text-blue-700 dark:text-blue-400"
              >
                M{inspectedPoint.month}: {formatShares(inspectedPoint.cumulativeVestedShares)} sh (
                {formatPercent(inspectedPoint.vestedPercent, 0)}) · VN Net{' '}
                {formatUsdOrVnd(inspectedPoint.vnNetExitPayoutUsd, currency, lang, true)}
              </span>
            </div>
            <input
              aria-label="Inspect vesting month from 0 to 48"
              data-testid="esop-month-scrubber"
              type="range"
              min={0}
              max={48}
              step={1}
              value={inspectMonth}
              onChange={(e) => setInspectMonth(Number(e.target.value))}
              className="coda-slider mt-2.5 w-full"
            />
          </div>
        </div>
      </div>

      {/* Annual Milestone Schedule Table */}
      <div className="mt-5 overflow-x-auto thin-scroll rounded-xl border border-[var(--border-subtle)]">
        <table className="w-full min-w-[660px] text-left text-xs">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[11px] font-bold text-[var(--ink-secondary)]">
            <tr>
              <th className="px-3.5 py-2.5">{isVi ? 'Cột mốc Vesting' : 'Vesting Milestone'}</th>
              <th className="px-3.5 py-2.5 text-right">{isVi ? 'CP đã Vest' : 'Vested Shares'}</th>
              <th className="px-3.5 py-2.5 text-right">{isVi ? 'Chi phí mua' : 'Exercise Cost'}</th>
              <th className="px-3.5 py-2.5 text-right">{isVi ? 'Giá trị Exit' : 'Gross Exit'}</th>
              <th className="px-3.5 py-2.5 text-right">{isVi ? 'Thuế VN (0.1%)' : 'VN Tax (0.1%)'}</th>
              <th className="px-3.5 py-2.5 text-right">{isVi ? 'Thuế Mỹ (20%)' : 'US Tax (20%)'}</th>
              <th className="px-3.5 py-2.5 text-right">{isVi ? 'Net VN thực lĩnh' : 'VN Net Payout'}</th>
              <th className="px-3.5 py-2.5 text-right">{isVi ? 'Lợi thế Thuế VN' : 'VN Tax Savings'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {result.milestones.map((row) => (
              <tr
                key={row.month}
                onClick={() => setInspectMonth(row.month)}
                className={`cursor-pointer transition hover:bg-[var(--bg-hover)] ${
                  inspectMonth === row.month ? 'bg-blue-600/6' : ''
                }`}
              >
                <td className="px-3.5 py-2.5 font-bold text-[var(--ink-primary)]">
                  <span>{isVi ? row.labelVi : row.labelEn}</span>
                  {row.month === 12 && cliffMonths === 12 && (
                    <span className="ml-2 rounded bg-emerald-600/15 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
                      25% CLIFF
                    </span>
                  )}
                </td>
                <td className="font-mono-num px-3.5 py-2.5 text-right font-semibold text-[var(--ink-primary)]">
                  {formatShares(row.cumulativeVestedShares)} ({row.vestedPercent}%)
                </td>
                <td className="font-mono-num px-3.5 py-2.5 text-right text-[var(--ink-secondary)]">
                  {formatUsdOrVnd(row.exerciseCostUsd, currency, lang, true)}
                </td>
                <td className="font-mono-num px-3.5 py-2.5 text-right font-semibold text-[var(--ink-primary)]">
                  {formatUsdOrVnd(row.grossExitProceedsUsd, currency, lang, true)}
                </td>
                <td className="font-mono-num px-3.5 py-2.5 text-right text-emerald-700 dark:text-emerald-400">
                  {formatUsdOrVnd(row.vnSecuritiesTaxUsd, currency, lang)}
                </td>
                <td className="font-mono-num px-3.5 py-2.5 text-right text-amber-700 dark:text-amber-400">
                  {formatUsdOrVnd(row.usCapitalGainsTaxUsd, currency, lang, true)}
                </td>
                <td className="font-mono-num px-3.5 py-2.5 text-right font-extrabold text-blue-700 dark:text-blue-400">
                  {formatUsdOrVnd(row.vnNetExitPayoutUsd, currency, lang, true)}
                </td>
                <td className="font-mono-num px-3.5 py-2.5 text-right font-extrabold text-emerald-700 dark:text-emerald-400">
                  +{formatUsdOrVnd(row.vnTaxAdvantageUsd, currency, lang, true)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default EsopVestingPanel;
