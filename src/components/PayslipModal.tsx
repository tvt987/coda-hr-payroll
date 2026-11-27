import type { PayrollResult } from '../engines/payroll2026';
import { COPY, formatVndExact, formatPercent, type Lang } from '../i18n/translations';
import { BrandLogoIcon, CloseIcon, PrinterIcon } from './Icons';

export interface PayslipTarget {
  code: string;
  fullName: string;
  title: string;
  department: string;
  bankLast4: string;
  payroll: PayrollResult;
}

interface PayslipModalProps {
  target: PayslipTarget | null;
  lang: Lang;
  onClose: () => void;
}

export function PayslipModal({ target, lang, onClose }: PayslipModalProps) {
  if (!target) return null;

  const t = COPY[lang].payslip;
  const tc = COPY[lang].calc;
  const { payroll } = target;

  return (
    <div
      className="print-only-container fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
    >
      <div className="print-sheet flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white text-slate-900 shadow-2xl ring-1 ring-slate-200">
        {/* Top Action Bar (hidden when printing) */}
        <div className="no-print flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
            <span>A4 Formal Payslip Preview</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-800"
            >
              <PrinterIcon className="h-3.5 w-3.5" />
              <span>{t.printBtn}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
            >
              <CloseIcon className="h-3.5 w-3.5" />
              <span>{t.closeBtn}</span>
            </button>
          </div>
        </div>

        {/* Formal A4 Content */}
        <div className="thin-scroll overflow-y-auto p-6 sm:p-8">
          {/* Letterhead */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
            <div className="flex items-center gap-3">
              <BrandLogoIcon className="h-10 w-10 shrink-0" />
              <div>
                <p className="text-sm font-extrabold tracking-tight text-slate-900">{t.company}</p>
                <p className="text-xs text-slate-500">{t.taxCode}</p>
              </div>
            </div>
            <div className="text-left sm:text-right">
              <h2 className="text-base font-extrabold tracking-tight text-blue-800">{t.title}</h2>
              <p className="mt-0.5 text-[11px] font-medium text-slate-500">{t.subtitle}</p>
            </div>
          </div>

          {/* Employee Metadata Grid */}
          <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-4">
            <div>
              <span className="block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                {lang === 'vi' ? 'Mã nhân viên' : 'Emp Code'}
              </span>
              <span className="font-mono-num mt-0.5 block font-bold text-slate-900">{target.code}</span>
            </div>
            <div>
              <span className="block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                {lang === 'vi' ? 'Họ và tên' : 'Full Name'}
              </span>
              <span className="mt-0.5 block font-bold text-slate-900">{target.fullName}</span>
            </div>
            <div>
              <span className="block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                {lang === 'vi' ? 'Chức danh / Khối' : 'Role / Dept'}
              </span>
              <span className="mt-0.5 block font-medium text-slate-700">
                {target.title} · {target.department}
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                {lang === 'vi' ? 'Vùng / Phụ thuộc / TK' : 'Region / Dep / Bank'}
              </span>
              <span className="font-mono-num mt-0.5 block font-medium text-slate-700">
                R-{payroll.region} · {payroll.dependents} NPT · ****{target.bankLast4}
              </span>
            </div>
          </div>

          {/* Section I & II */}
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            {/* Section I: Earnings & Insurance */}
            <div className="rounded-xl border border-slate-200 p-4">
              <h3 className="text-xs font-bold tracking-wide text-slate-900 uppercase">
                {t.incomeSection}
              </h3>
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                  <dt className="text-slate-600">{tc.grossSalary}</dt>
                  <dd className="font-mono-num font-bold text-slate-900">
                    {formatVndExact(payroll.grossSalary)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">{tc.empBhxh}</dt>
                  <dd className="font-mono-num text-slate-700">
                    -{formatVndExact(payroll.employeeInsurance.bhxh)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">{tc.empBhyt}</dt>
                  <dd className="font-mono-num text-slate-700">
                    -{formatVndExact(payroll.employeeInsurance.bhyt)}
                  </dd>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                  <dt className="text-slate-600">{tc.empBhtn}</dt>
                  <dd className="font-mono-num text-slate-700">
                    -{formatVndExact(payroll.employeeInsurance.bhtn)}
                  </dd>
                </div>
                <div className="flex items-center justify-between pt-0.5 font-semibold">
                  <dt className="text-slate-800">{tc.rowIncomeBeforeTax}</dt>
                  <dd className="font-mono-num text-slate-900">
                    {formatVndExact(payroll.incomeBeforeTax)}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Section II: 2026 PIT Assessment */}
            <div className="rounded-xl border border-slate-200 p-4">
              <h3 className="text-xs font-bold tracking-wide text-slate-900 uppercase">
                {t.taxSection}
              </h3>
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">{tc.rowSelfDed} (2026)</dt>
                  <dd className="font-mono-num text-slate-700">
                    -{formatVndExact(payroll.selfDeduction2026)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">
                    {tc.rowDepDed} ({payroll.dependents} × 6.2M)
                  </dt>
                  <dd className="font-mono-num text-slate-700">
                    -{formatVndExact(payroll.dependentDeduction2026)}
                  </dd>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                  <dt className="text-slate-600">{tc.rowTaxable}</dt>
                  <dd className="font-mono-num font-semibold text-slate-900">
                    {formatVndExact(payroll.taxableIncome2026)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="font-semibold text-orange-700">
                    {tc.pit2026} ({formatPercent(payroll.effectiveTaxRate2026)})
                  </dt>
                  <dd className="font-mono-num font-bold text-orange-700">
                    -{formatVndExact(payroll.pit2026)}
                  </dd>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <dt>{lang === 'vi' ? 'So sánh Luật cũ 2025' : 'Legacy 2025 Reference'}</dt>
                  <dd className="font-mono-num line-through">{formatVndExact(payroll.pit2025)}</dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Net Transfer & Law 2026 Tax Saving Banner */}
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-blue-950 p-4 text-white sm:col-span-2">
              <p className="text-[10px] font-semibold tracking-wider text-blue-200 uppercase">
                {t.netBoxLabel}
              </p>
              <p className="font-mono-num mt-1 text-2xl font-extrabold tracking-tight">
                {formatVndExact(payroll.net2026)}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
              <p className="text-[10px] font-semibold tracking-wider text-emerald-700 uppercase">
                {t.savingBoxLabel}
              </p>
              <p className="font-mono-num mt-1 text-lg font-extrabold text-emerald-700">
                +{formatVndExact(payroll.monthlyTaxSaving)}
              </p>
              <p className="font-mono-num text-[11px] text-emerald-800/80">
                +{formatVndExact(payroll.annualTaxSaving)} {tc.perYear}
              </p>
            </div>
          </div>

          {/* Employer Contributions Transparency */}
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-[11px] text-slate-600">
            <p className="font-semibold text-slate-800">{t.employerNote}</p>
            <div className="font-mono-num mt-1.5 flex flex-wrap gap-x-5 gap-y-1">
              <span>BHXH 17.5%: {formatVndExact(payroll.employer.bhxh)}</span>
              <span>BHYT 3%: {formatVndExact(payroll.employer.bhyt)}</span>
              <span>BHTN 1%: {formatVndExact(payroll.employer.bhtn)}</span>
              <span>Union 2%: {formatVndExact(payroll.employer.unionFee)}</span>
              <span className="font-bold text-slate-900">
                Total CTC: {formatVndExact(payroll.employer.totalEmployerCost)}
              </span>
            </div>
          </div>

          {/* Signatures */}
          <div className="mt-7 grid grid-cols-2 gap-8 border-t border-slate-200 pt-5 text-center text-xs">
            <div>
              <p className="font-bold text-slate-800">{t.sigHr}</p>
              <p className="mt-10 text-[11px] text-slate-400">
                {lang === 'vi' ? '(Ký số xác thực CodaHR)' : '(Digitally verified via CodaHR)'}
              </p>
            </div>
            <div>
              <p className="font-bold text-slate-800">{t.sigEmp}</p>
              <p className="mt-10 font-semibold text-slate-700">{target.fullName}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
