import { useMemo, useState } from 'react';
import {
  DEFAULT_SHIFT_RECORDS,
  cycleShiftStatus,
  type ShiftAttendanceRecord,
  type ShiftStatus,
} from '../engines/attendance';
import { calculateOvertimePay, type OvertimeType } from '../engines/payroll2026';
import {
  COPY,
  formatMoney,
  type Currency,
  type Lang,
} from '../i18n/translations';
import { ClockIcon } from './Icons';

interface AttendanceOtViewProps {
  lang: Lang;
  currency: Currency;
}

const STATUS_BADGE: Record<ShiftStatus, string> = {
  on_shift: 'border-emerald-600/30 bg-emerald-600/12 text-emerald-700 dark:text-emerald-400',
  remote: 'border-blue-600/30 bg-blue-600/12 text-blue-700 dark:text-blue-400',
  late: 'border-orange-500/30 bg-orange-500/12 text-orange-700 dark:text-orange-400',
  leave: 'border-slate-400/30 bg-slate-500/12 text-slate-600 dark:text-slate-300',
};

export function AttendanceOtView({ lang, currency }: AttendanceOtViewProps) {
  const [shifts, setShifts] = useState<ShiftAttendanceRecord[]>(DEFAULT_SHIFT_RECORDS);
  const [otGross, setOtGross] = useState<number>(44_000_000);
  const [otHours, setOtHours] = useState<number>(12);
  const [otType, setOtType] = useState<OvertimeType>('weekend');
  const [isNightShift, setIsNightShift] = useState<boolean>(false);

  const t = COPY[lang].attendance;

  const counts = useMemo(() => {
    const map: Record<ShiftStatus, number> = { on_shift: 0, remote: 0, late: 0, leave: 0 };
    for (const s of shifts) map[s.status] += 1;
    return map;
  }, [shifts]);

  const otCalc = useMemo(
    () => calculateOvertimePay(otGross, otHours, otType, isNightShift),
    [otGross, otHours, otType, isNightShift]
  );

  const handleToggleStatus = (id: string) => {
    setShifts((prev) =>
      prev.map((row) =>
        row.id === id ? { ...row, status: cycleShiftStatus(row.status) } : row
      )
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
          {t.title}
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">{t.subtitle}</p>
      </div>

      {/* Status KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="surface-card rounded-xl p-4">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">{t.kpiOnShift}</p>
          <p className="font-mono-num mt-1 text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
            {counts.on_shift}
          </p>
        </div>
        <div className="surface-card rounded-xl p-4">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">{t.kpiRemote}</p>
          <p className="font-mono-num mt-1 text-2xl font-extrabold text-blue-700 dark:text-blue-400">
            {counts.remote}
          </p>
        </div>
        <div className="surface-card rounded-xl p-4">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">{t.kpiLate}</p>
          <p className="font-mono-num mt-1 text-2xl font-extrabold text-orange-600 dark:text-orange-400">
            {counts.late}
          </p>
        </div>
        <div className="surface-card rounded-xl p-4">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">{t.kpiLeave}</p>
          <p className="font-mono-num mt-1 text-2xl font-extrabold text-[var(--ink-secondary)]">
            {counts.leave}
          </p>
        </div>
      </div>

      {/* Main Grid: Shift Roster + Overtime Tax-Exempt Engine */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Roster Table */}
        <div className="surface-card overflow-hidden rounded-2xl lg:col-span-7">
          <div className="border-b border-[var(--border-subtle)] px-5 py-3.5">
            <h2 className="text-sm font-extrabold text-[var(--ink-primary)]">{t.rosterTitle}</h2>
          </div>
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[11px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
                  <th className="px-4 py-2.5">{t.colEmployee}</th>
                  <th className="px-3 py-2.5">{t.colSite}</th>
                  <th className="px-3 py-2.5">{t.colShift}</th>
                  <th className="px-3 py-2.5 text-right">{t.colOt}</th>
                  <th className="px-4 py-2.5 text-right">{t.colStatus}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {shifts.map((row) => (
                  <tr key={row.id} className="hover:bg-[var(--bg-elevated)]/60">
                    <td className="px-4 py-3">
                      <p className="font-bold text-[var(--ink-primary)]">{row.fullName}</p>
                      <p className="font-mono-num text-[10px] text-[var(--ink-muted)]">{row.empCode}</p>
                    </td>
                    <td className="px-3 py-3 text-[var(--ink-secondary)]">{row.site}</td>
                    <td className="font-mono-num px-3 py-3 text-[var(--ink-secondary)]">
                      {row.shiftWindow}
                      <span className="block text-[10px] text-[var(--ink-muted)]">In: {row.checkIn}</span>
                    </td>
                    <td className="font-mono-num px-3 py-3 text-right font-semibold">
                      {row.otHoursMonth}h
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(row.id)}
                        className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${STATUS_BADGE[row.status]}`}
                      >
                        {t.statusLabels[row.status]}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Vietnam Labor Code 2019 Overtime & Tax-Exempt Calculator */}
        <div className="surface-card rounded-2xl p-5 lg:col-span-5">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-sm font-extrabold text-[var(--ink-primary)]">{t.otTitle}</h2>
            <ClockIcon className="h-5 w-5 shrink-0 text-blue-700 dark:text-blue-400" />
          </div>

          <div className="mt-4 space-y-3.5 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-[var(--ink-secondary)]">{t.otGross}</label>
                <input
                  type="number"
                  min={0}
                  step={1_000_000}
                  value={otGross}
                  onChange={(e) => setOtGross(Math.max(0, Number(e.target.value) || 0))}
                  className="input-field font-mono-num mt-1 w-full rounded-xl px-3 py-2 font-bold"
                />
              </div>
              <div>
                <label className="font-semibold text-[var(--ink-secondary)]">{t.otHours}</label>
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={otHours}
                  onChange={(e) => setOtHours(Math.max(0, Number(e.target.value) || 0))}
                  className="input-field font-mono-num mt-1 w-full rounded-xl px-3 py-2 font-bold"
                />
              </div>
            </div>

            <div>
              <span className="block font-semibold text-[var(--ink-secondary)]">{t.otType}</span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['weekday', t.otWeekday],
                    ['weekend', t.otWeekend],
                    ['holiday', t.otHoliday],
                  ] as Array<[OvertimeType, string]>
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setOtType(key)}
                    className={`cursor-pointer rounded-xl border px-2 py-2 text-[11px] font-bold transition ${
                      otType === key
                        ? 'border-blue-600 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5">
              <input
                type="checkbox"
                checked={isNightShift}
                onChange={(e) => setIsNightShift(e.target.checked)}
                className="h-4 w-4 accent-blue-700"
              />
              <span className="font-semibold text-[var(--ink-primary)]">{t.otNight}</span>
            </label>

            <div className="rounded-xl border border-blue-600/25 bg-blue-600/6 p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[var(--ink-secondary)]">{t.otTotal}</span>
                <span className="font-mono-num rounded bg-blue-700 px-2 py-0.5 text-[11px] font-bold text-white">
                  ×{otCalc.multiplier}
                </span>
              </div>
              <p className="font-mono-num mt-1 text-2xl font-extrabold text-blue-700 dark:text-blue-400">
                {formatMoney(otCalc.totalOtPay, currency, lang)}
              </p>

              <dl className="mt-3 space-y-1.5 border-t border-blue-600/15 pt-3 text-[11px]">
                <div className="flex justify-between">
                  <dt className="text-[var(--ink-secondary)]">{t.otHourly}</dt>
                  <dd className="font-mono-num font-semibold">
                    {formatMoney(otCalc.hourlyBaseRate, currency, lang)}/h
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[var(--ink-secondary)]">{t.otTaxable}</dt>
                  <dd className="font-mono-num font-semibold">
                    {formatMoney(otCalc.taxableBasePart, currency, lang)}
                  </dd>
                </div>
                <div className="flex justify-between font-bold text-emerald-700 dark:text-emerald-400">
                  <dt>{t.otExempt}</dt>
                  <dd className="font-mono-num">
                    {formatMoney(otCalc.taxExemptDifferentialPart, currency, lang)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
