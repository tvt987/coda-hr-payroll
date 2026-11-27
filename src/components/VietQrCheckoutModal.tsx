import { useMemo } from 'react';
import {
  MBBANK_VIETQR_CONFIG,
  buildVietQrEmvPayload,
  type PlanQuote,
} from '../engines/pricing';
import { COPY, formatVndExact, type Lang } from '../i18n/translations';
import { CloseIcon, CopyIcon } from './Icons';
import { VietQrSvg } from './VietQrSvg';

export interface VietQrCheckoutModalProps {
  quote: PlanQuote;
  lang: Lang;
  copiedField: 'memo' | 'account' | null;
  onCopy: (text: string, field: 'memo' | 'account') => void;
  onClose: () => void;
}

export function VietQrCheckoutModal({
  quote,
  lang,
  copiedField,
  onCopy,
  onClose,
}: VietQrCheckoutModalProps) {
  const t = COPY[lang].pricing;

  const modalQrPayload = useMemo(
    () =>
      buildVietQrEmvPayload({
        amountVnd: quote.billedTotalVnd,
        memo: quote.invoiceMemo,
        bankBin: MBBANK_VIETQR_CONFIG.bankBin,
        accountNumber: MBBANK_VIETQR_CONFIG.accountNumber,
      }),
    [quote]
  );

  return (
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
            onClick={onClose}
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
                onClick={() => onCopy(MBBANK_VIETQR_CONFIG.accountNumber, 'account')}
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
                {t.amountLabel} ({quote.billingCycle === 'annual' ? '12M' : '1M'})
              </p>
              <p className="font-mono-num mt-0.5 text-lg font-extrabold text-blue-700 dark:text-blue-400">
                {formatVndExact(quote.billedTotalVnd)}
              </p>
            </div>

            <div className="surface-elevated rounded-xl p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
                  {t.memoLabel}
                </p>
                <button
                  type="button"
                  onClick={() => onCopy(quote.invoiceMemo, 'memo')}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-blue-800"
                >
                  <CopyIcon className="h-3 w-3" />
                  <span>{copiedField === 'memo' ? t.copied : t.copyMemo}</span>
                </button>
              </div>
              <p className="font-mono-num mt-1.5 break-all text-xs font-extrabold text-[var(--ink-primary)]">
                {quote.invoiceMemo}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default VietQrCheckoutModal;
