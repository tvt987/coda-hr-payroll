import { useMemo, useState } from 'react';
import {
  MBBANK_VIETQR_CONFIG,
  SAAS_PLANS,
  buildVietQrEmvPayload,
  calculatePlanQuote,
  type BillingCycle,
  type PlanId,
  type PlanQuote,
} from '../engines/pricing';
import {
  COPY,
  formatMoney,
  formatVndExact,
  type Currency,
  type Lang,
} from '../i18n/translations';
import { CheckIcon, CloseIcon, CopyIcon, QrCodeIcon } from './Icons';
import { VietQrSvg } from './VietQrSvg';

interface PricingVietQrViewProps {
  lang: Lang;
  currency: Currency;
}

export function PricingVietQrView({ lang, currency }: PricingVietQrViewProps) {
  const [seats, setSeats] = useState<number>(100);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [selectedPlanId, setSelectedPlanId] = useState<PlanId>('enterprise');
  const [modalQuote, setModalQuote] = useState<PlanQuote | null>(null);
  const [copiedField, setCopiedField] = useState<'memo' | 'account' | null>(null);

  const t = COPY[lang].pricing;

  const liveQuote = useMemo(
    () => calculatePlanQuote(selectedPlanId, seats, billingCycle),
    [selectedPlanId, seats, billingCycle]
  );

  const liveQrPayload = useMemo(
    () =>
      buildVietQrEmvPayload({
        amountVnd: liveQuote.billedTotalVnd,
        memo: liveQuote.invoiceMemo,
        bankBin: MBBANK_VIETQR_CONFIG.bankBin,
        accountNumber: MBBANK_VIETQR_CONFIG.accountNumber,
      }),
    [liveQuote]
  );

  const modalQrPayload = useMemo(() => {
    if (!modalQuote) return '';
    return buildVietQrEmvPayload({
      amountVnd: modalQuote.billedTotalVnd,
      memo: modalQuote.invoiceMemo,
      bankBin: MBBANK_VIETQR_CONFIG.bankBin,
      accountNumber: MBBANK_VIETQR_CONFIG.accountNumber,
    });
  }, [modalQuote]);

  const handleCopy = async (text: string, field: 'memo' | 'account') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback gracefully when clipboard permissions are unavailable
    }
    setCopiedField(field);
    window.setTimeout(() => setCopiedField(null), 2000);
  };

  const handleSelectPlan = (planId: PlanId) => {
    setSelectedPlanId(planId);
    setModalQuote(calculatePlanQuote(planId, seats, billingCycle));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="max-w-3xl">
        <h1 className="text-xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
          {t.title}
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">{t.subtitle}</p>
      </div>

      {/* Seat Slider & Billing Cycle Control Card */}
      <div className="surface-card flex flex-col gap-5 rounded-2xl p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[var(--ink-secondary)]">{t.seatsLabel}</span>
            <span
              data-testid="pricing-seat-display"
              className="font-mono-num rounded-lg bg-blue-600/10 px-2.5 py-1 text-sm font-extrabold text-blue-700 dark:text-blue-400"
            >
              {seats} {t.seatsUnit}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={500}
            step={5}
            value={seats}
            aria-label={t.seatsLabel}
            onChange={(e) => setSeats(Math.max(10, Number(e.target.value)))}
            className="coda-slider mt-3 w-full"
          />
          <div className="font-mono-num mt-1.5 flex justify-between text-[10px] font-semibold text-[var(--ink-muted)]">
            <span>10</span>
            <span>125</span>
            <span>250</span>
            <span>375</span>
            <span>500+</span>
          </div>
        </div>

        <div className="inline-flex shrink-0 rounded-xl bg-[var(--bg-elevated)] p-1 text-xs font-bold">
          <button
            type="button"
            data-testid="billing-monthly"
            onClick={() => setBillingCycle('monthly')}
            className={`cursor-pointer rounded-lg px-4 py-2 transition ${
              billingCycle === 'monthly'
                ? 'bg-blue-700 text-white shadow-xs'
                : 'text-[var(--ink-secondary)]'
            }`}
          >
            {t.monthly}
          </button>
          <button
            type="button"
            data-testid="billing-annual"
            onClick={() => setBillingCycle('annual')}
            className={`cursor-pointer rounded-lg px-4 py-2 transition ${
              billingCycle === 'annual'
                ? 'bg-blue-700 text-white shadow-xs'
                : 'text-[var(--ink-secondary)]'
            }`}
          >
            {t.annual}
          </button>
        </div>
      </div>

      {/* 3 Plan Cards */}
      <div className="grid gap-5 lg:grid-cols-3">
        {SAAS_PLANS.map((plan) => {
          const quote = calculatePlanQuote(plan.id, seats, billingCycle);
          const features = lang === 'vi' ? plan.featuresVi : plan.featuresEn;
          const badge = lang === 'vi' ? plan.badgeVi : plan.badgeEn;
          const isSelected = selectedPlanId === plan.id;

          return (
            <div
              key={plan.id}
              onClick={() => setSelectedPlanId(plan.id)}
              className={`surface-card flex cursor-pointer flex-col justify-between rounded-2xl p-6 transition ${
                isSelected
                  ? 'ring-2 ring-blue-700 dark:ring-blue-500'
                  : 'hover:border-[var(--border-strong)]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-extrabold text-[var(--ink-primary)]">
                    {lang === 'vi' ? plan.nameVi : plan.nameEn}
                  </h2>
                  {badge && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        plan.id === 'enterprise'
                          ? 'bg-blue-700 text-white'
                          : 'bg-emerald-600/12 text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {lang === 'vi' ? plan.taglineVi : plan.taglineEn}
                </p>

                <div className="mt-5 border-y border-[var(--border-subtle)] py-4">
                  <div className="flex items-baseline gap-1">
                    <span className="font-mono-num text-2xl font-extrabold text-[var(--ink-primary)]">
                      {formatMoney(quote.effectiveMonthlyPerSeatVnd, currency, lang)}
                    </span>
                    <span className="text-xs text-[var(--ink-muted)]">{t.perSeatMo}</span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-xs">
                    <span className="text-[var(--ink-secondary)]">
                      {t.estimatedTotal} ({quote.seats} {t.seatsUnit})
                    </span>
                    <span className="font-mono-num font-extrabold text-blue-700 dark:text-blue-400">
                      {formatMoney(quote.monthlyTotalVnd, currency, lang)}/mo
                    </span>
                  </div>

                  {quote.annualSavingsVnd > 0 && (
                    <p className="font-mono-num mt-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                      {t.annualSaving}: {formatMoney(quote.annualSavingsVnd, currency, lang)}
                    </p>
                  )}
                </div>

                <ul className="mt-4 space-y-2.5 text-xs text-[var(--ink-secondary)]">
                  {features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                data-testid={`select-plan-${plan.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelectPlan(plan.id);
                }}
                className={`mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                  isSelected
                    ? 'bg-blue-700 text-white shadow-xs hover:bg-blue-800'
                    : 'border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-blue-600 hover:text-blue-700 dark:hover:text-blue-400'
                }`}
              >
                <QrCodeIcon className="h-4 w-4" />
                <span>{t.selectAndPay}</span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Always-Live MBBank VietQR Instant Settlement Panel */}
      <section
        data-testid="live-mbbank-vietqr-panel"
        className="surface-card rounded-2xl p-6"
      >
        <div className="flex flex-col gap-2 border-b border-[var(--border-subtle)] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-extrabold text-[var(--ink-primary)]">{t.liveQrTitle}</h2>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">{t.liveQrSub}</p>
          </div>
          <span className="font-mono-num inline-flex w-fit items-center rounded-lg bg-blue-700 px-3 py-1 text-xs font-bold text-white">
            {liveQuote.planId.toUpperCase()} · {liveQuote.seats} SEATS
          </span>
        </div>

        <div className="mt-5 grid items-center gap-6 md:grid-cols-12">
          <div className="flex justify-center md:col-span-4">
            <VietQrSvg payload={liveQrPayload} size={196} />
          </div>

          <div className="grid gap-3 text-xs sm:grid-cols-2 md:col-span-8">
            <div className="surface-elevated rounded-xl p-3.5">
              <p className="text-[10px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
                {t.bankLabel}
              </p>
              <p className="mt-1 text-sm font-extrabold text-[var(--ink-primary)]">
                {MBBANK_VIETQR_CONFIG.bankName} (BIN {MBBANK_VIETQR_CONFIG.bankBin})
              </p>
            </div>

            <div className="surface-elevated flex items-center justify-between gap-2 rounded-xl p-3.5">
              <div>
                <p className="text-[10px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
                  {t.accountNoLabel}
                </p>
                <p className="font-mono-num mt-1 text-sm font-extrabold text-[var(--ink-primary)]">
                  {MBBANK_VIETQR_CONFIG.accountNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(MBBANK_VIETQR_CONFIG.accountNumber, 'account')}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] font-semibold"
              >
                <CopyIcon className="h-3.5 w-3.5" />
                <span>{copiedField === 'account' ? t.copied : 'Copy'}</span>
              </button>
            </div>

            <div className="surface-elevated rounded-xl p-3.5">
              <p className="text-[10px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
                {t.accountNameLabel}
              </p>
              <p className="mt-1 text-sm font-extrabold text-[var(--ink-primary)]">
                {MBBANK_VIETQR_CONFIG.accountName}
              </p>
            </div>

            <div className="rounded-xl border border-blue-600/25 bg-blue-600/8 p-3.5">
              <p className="text-[10px] font-semibold tracking-wide text-blue-700 uppercase dark:text-blue-400">
                {t.amountLabel} ({liveQuote.billingCycle === 'annual' ? '12M' : '1M'})
              </p>
              <p
                data-testid="live-vietqr-amount"
                className="font-mono-num mt-1 text-lg font-extrabold text-blue-700 dark:text-blue-400"
              >
                {formatVndExact(liveQuote.billedTotalVnd)}
              </p>
            </div>

            <div className="surface-elevated rounded-xl p-3.5 sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
                  {t.memoLabel}
                </p>
                <button
                  type="button"
                  onClick={() => handleCopy(liveQuote.invoiceMemo, 'memo')}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-blue-800"
                >
                  <CopyIcon className="h-3 w-3" />
                  <span>{copiedField === 'memo' ? t.copied : t.copyMemo}</span>
                </button>
              </div>
              <p className="font-mono-num mt-1.5 break-all text-xs font-extrabold text-[var(--ink-primary)]">
                {liveQuote.invoiceMemo}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Enlarged MBBank VietQR Checkout Modal */}
      {modalQuote && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          data-testid="vietqr-modal"
        >
          <div className="surface-card max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl p-6">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
              <div>
                <h2 className="text-base font-extrabold text-[var(--ink-primary)]">
                  {t.qrModalTitle}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">{t.qrModalSub}</p>
              </div>
              <button
                type="button"
                onClick={() => setModalQuote(null)}
                aria-label={t.close}
                className="cursor-pointer rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-elevated)]"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 grid items-center gap-5 sm:grid-cols-2">
              <div className="flex justify-center">
                <VietQrSvg payload={modalQrPayload} size={196} />
              </div>

              <div className="space-y-3 text-xs">
                <div className="surface-elevated rounded-xl p-3">
                  <p className="text-[10px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
                    {t.bankLabel}
                  </p>
                  <p className="mt-0.5 font-bold text-[var(--ink-primary)]">
                    {MBBANK_VIETQR_CONFIG.bankName} (BIN {MBBANK_VIETQR_CONFIG.bankBin})
                  </p>
                </div>

                <div className="surface-elevated flex items-center justify-between gap-2 rounded-xl p-3">
                  <div>
                    <p className="text-[10px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
                      {t.accountNoLabel}
                    </p>
                    <p className="font-mono-num mt-0.5 text-sm font-extrabold text-[var(--ink-primary)]">
                      {MBBANK_VIETQR_CONFIG.accountNumber}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(MBBANK_VIETQR_CONFIG.accountNumber, 'account')}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-semibold"
                  >
                    <CopyIcon className="h-3.5 w-3.5" />
                    <span>{copiedField === 'account' ? t.copied : 'Copy'}</span>
                  </button>
                </div>

                <div className="surface-elevated rounded-xl p-3">
                  <p className="text-[10px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
                    {t.accountNameLabel}
                  </p>
                  <p className="mt-0.5 font-extrabold text-[var(--ink-primary)]">
                    {MBBANK_VIETQR_CONFIG.accountName}
                  </p>
                </div>

                <div className="rounded-xl border border-blue-600/25 bg-blue-600/8 p-3">
                  <p className="text-[10px] font-semibold tracking-wide text-blue-700 uppercase dark:text-blue-400">
                    {t.amountLabel} ({modalQuote.billingCycle === 'annual' ? '12M' : '1M'})
                  </p>
                  <p className="font-mono-num mt-0.5 text-lg font-extrabold text-blue-700 dark:text-blue-400">
                    {formatVndExact(modalQuote.billedTotalVnd)}
                  </p>
                </div>

                <div className="surface-elevated rounded-xl p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
                      {t.memoLabel}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCopy(modalQuote.invoiceMemo, 'memo')}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-blue-800"
                    >
                      <CopyIcon className="h-3 w-3" />
                      <span>{copiedField === 'memo' ? t.copied : t.copyMemo}</span>
                    </button>
                  </div>
                  <p className="font-mono-num mt-1.5 break-all text-xs font-extrabold text-[var(--ink-primary)]">
                    {modalQuote.invoiceMemo}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
