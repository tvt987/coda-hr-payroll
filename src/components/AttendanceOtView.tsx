import { useEffect, useMemo, useState } from 'react';
import {
  cycleShiftStatus,
  loadShiftsFromStorage,
  saveShiftsToStorage,
  type ShiftAttendanceRecord,
  type ShiftStatus,
} from '../engines/attendance';
import {
  calculateMonthlyOtSchedule,
  type EmployeePayrollRecord,
} from '../engines/payroll2026';
import {
  COPY,
  formatMoney,
  formatPercent,
  type Currency,
  type Lang,
} from '../i18n/translations';
import { ClockIcon, DatabaseIcon } from './Icons';

interface AttendanceOtViewProps {
  employees: EmployeePayrollRecord[];
  lang: Lang;
  currency: Currency;
}

const STATUS_BADGE: Record<ShiftStatus, string> = {
  on_shift: 'border-emerald-600/30 bg-emerald-600/12 text-emerald-700 dark:text-emerald-400',
  remote: 'border-blue-600/30 bg-blue-600/12 text-blue-700 dark:text-blue-400',
  late: 'border-orange-500/30 bg-orange-500/12 text-orange-700 dark:text-orange-400',
  leave: 'border-slate-400/30 bg-slate-500/12 text-slate-600 dark:text-slate-300',
};

export function AttendanceOtView({ employees, lang, currency }: AttendanceOtViewProps) {
  const [shifts, setShifts] = useState<ShiftAttendanceRecord[]>(() => loadShiftsFromStorage());
  const [selectedEmpId, setSelectedEmpId] = useState<string>('custom');
  const [otGross, setOtGross] = useState<number>(44_000_000);
  const [workDays, setWorkDays] = useState<number>(22);
  const [weekdayHours, setWeekdayHours] = useState<number>(8);
  const [weekendHours, setWeekendHours] = useState<number>(6);
  const [holidayHours, setHolidayHours] = useState<number>(4);
  const [nightRegHours, setNightRegHours] = useState<number>(8);
  const [weekdayNightOtHours, setWeekdayNightOtHours] = useState<number>(4);

  useEffect(() => {
    saveShiftsToStorage(shifts);
  }, [shifts]);

  const t = COPY[lang].attendance;

  const counts = useMemo(() => {
    const map: Record<ShiftStatus, number> = { on_shift: 0, remote: 0, late: 0, leave: 0 };
    for (const s of shifts) map[s.status] += 1;
    return map;
  }, [shifts]);

  const otSchedule = useMemo(
    () =>
      calculateMonthlyOtSchedule({
        monthlyGross: otGross,
        standardWorkingDays: workDays,
        weekdayOtHours: weekdayHours,
        weekendOtHours: weekendHours,
        holidayOtHours: holidayHours,
        nightShiftRegularHours: nightRegHours,
        weekdayNightOtHours,
        dependents: 1,
        region: 'I',
      }),
    [otGross, workDays, weekdayHours, weekendHours, holidayHours, nightRegHours, weekdayNightOtHours]
  );

  const handleToggleStatus = (id: string) => {
    setShifts((prev) =>
      prev.map((row) =>
        row.id === id ? { ...row, status: cycleShiftStatus(row.status) } : row
      )
    );
  };

  const handleSelectEmployee = (empId: string) => {
    setSelectedEmpId(empId);
    if (empId === 'custom') return;
    const found = employees.find((e) => e.id === empId);
    if (found) {
      setOtGross(found.grossSalary);
    }
  };

  const taxablePct =
    otSchedule.totalPay > 0 ? (otSchedule.totalTaxableBase / otSchedule.totalPay) * 100 : 0;
  const exemptPct = otSchedule.exemptSharePct;

  return (
    <div className="space-y-5">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-600/25 bg-emerald-600/8 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
          <DatabaseIcon className="h-3 w-3" />
          <span>Labor Code 2019 Art. 98 · Vault Auto-Sync</span>
        </div>
        <h1 className="mt-1.5 text-xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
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

      {/* Main Grid: Shift Roster + Multi-Bucket Overtime Tax-Exempt Engine */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Roster Table */}
        <div className="surface-card overflow-hidden rounded-2xl lg:col-span-6">
          <div className="border-b border-[var(--border-subtle)] px-5 py-3.5">
            <h2 className="text-sm font-extrabold text-[var(--ink-primary)]">{t.rosterTitle}</h2>
          </div>
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[500px] border-collapse text-left text-xs">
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
                      <p className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                        {row.empCode}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-[var(--ink-secondary)]">{row.site}</td>
                    <td className="font-mono-num px-3 py-3 text-[var(--ink-secondary)]">
                      {row.shiftWindow}
                      <span className="block text-[10px] text-[var(--ink-muted)]">
                        In: {row.checkIn}
                      </span>
                    </td>
                    <td className="font-mono-num px-3 py-3 text-right font-semibold">
                      {row.otHoursMonth}h
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        data-testid={`shift-status-${row.id}`}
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

        {/* Multi-Bucket Vietnam Labor Code 2019 Overtime & Tax-Exempt Calculator */}
        <div
          data-testid="ot-tax-exemption-calculator"
          className="surface-card rounded-2xl p-5 lg:col-span-6"
        >
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-sm font-extrabold text-[var(--ink-primary)]">{t.otTitle}</h2>
            <ClockIcon className="h-5 w-5 shrink-0 text-blue-700 dark:text-blue-400" />
          </div>

          <div className="mt-4 space-y-3.5 text-xs">
            {/* Employee Quick Select + Gross & Standard Working Days */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="font-semibold text-[var(--ink-secondary)]">
                  {t.otSelectEmp}
                </label>
                <select
                  value={selectedEmpId}
                  onChange={(e) => handleSelectEmployee(e.target.value)}
                  className="input-field mt-1 w-full rounded-xl px-2.5 py-2 font-semibold"
                >
                  <option value="custom">{t.otCustomEmp}</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.code} · {emp.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold text-[var(--ink-secondary)]">{t.otGross}</label>
                <input
                  type="number"
                  data-testid="ot-gross-input"
                  min={0}
                  step={1_000_000}
                  value={otGross}
                  onChange={(e) => {
                    setSelectedEmpId('custom');
                    setOtGross(Math.max(0, Number(e.target.value) || 0));
                  }}
                  className="input-field font-mono-num mt-1 w-full rounded-xl px-3 py-2 font-bold"
                />
              </div>
              <div>
                <label className="font-semibold text-[var(--ink-secondary)]">{t.otWorkDays}</label>
                <div className="mt-1 grid grid-cols-3 gap-1">
                  {[22, 24, 26].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setWorkDays(d)}
                      className={`font-mono-num cursor-pointer rounded-xl border py-2 text-xs font-bold transition ${
                        workDays === d
                          ? 'border-blue-600 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 5 Rate Buckets: 150%, 200%, 300%, +30% Night Shift, 210% Night OT */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <div className="surface-elevated rounded-xl p-2.5">
                <label className="block text-[11px] font-bold text-[var(--ink-primary)]">
                  {t.otWeekdayHours}
                </label>
                <input
                  type="number"
                  data-testid="ot-weekday-hours"
                  min={0}
                  max={200}
                  value={weekdayHours}
                  onChange={(e) => setWeekdayHours(Math.max(0, Number(e.target.value) || 0))}
                  className="input-field font-mono-num mt-1.5 w-full rounded-lg px-2.5 py-1.5 font-bold"
                />
              </div>
              <div className="surface-elevated rounded-xl p-2.5">
                <label className="block text-[11px] font-bold text-[var(--ink-primary)]">
                  {t.otWeekendHours}
                </label>
                <input
                  type="number"
                  data-testid="ot-weekend-hours"
                  min={0}
                  max={200}
                  value={weekendHours}
                  onChange={(e) => setWeekendHours(Math.max(0, Number(e.target.value) || 0))}
                  className="input-field font-mono-num mt-1.5 w-full rounded-lg px-2.5 py-1.5 font-bold"
                />
              </div>
              <div className="surface-elevated rounded-xl p-2.5">
                <label className="block text-[11px] font-bold text-[var(--ink-primary)]">
                  {t.otHolidayHours}
                </label>
                <input
                  type="number"
                  data-testid="ot-holiday-hours"
                  min={0}
                  max={200}
                  value={holidayHours}
                  onChange={(e) => setHolidayHours(Math.max(0, Number(e.target.value) || 0))}
                  className="input-field font-mono-num mt-1.5 w-full rounded-lg px-2.5 py-1.5 font-bold"
                />
              </div>
              <div className="surface-elevated rounded-xl p-2.5">
                <label className="block text-[11px] font-bold text-[var(--ink-primary)]">
                  {t.otNightRegHours}
                </label>
                <input
                  type="number"
                  data-testid="ot-night-reg-hours"
                  min={0}
                  max={200}
                  value={nightRegHours}
                  onChange={(e) => setNightRegHours(Math.max(0, Number(e.target.value) || 0))}
                  className="input-field font-mono-num mt-1.5 w-full rounded-lg px-2.5 py-1.5 font-bold"
                />
              </div>
              <div className="surface-elevated col-span-2 rounded-xl p-2.5 sm:col-span-2">
                <label className="block text-[11px] font-bold text-[var(--ink-primary)]">
                  {t.otWeekdayNightHours}
                </label>
                <input
                  type="number"
                  data-testid="ot-night-ot-hours"
                  min={0}
                  max={200}
                  value={weekdayNightOtHours}
                  onChange={(e) =>
                    setWeekdayNightOtHours(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="input-field font-mono-num mt-1.5 w-full rounded-lg px-2.5 py-1.5 font-bold"
                />
              </div>
            </div>

            {/* Output Card with SVG Taxable vs Tax-Exempt Separation */}
            <div className="rounded-xl border border-blue-600/25 bg-blue-600/6 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[var(--ink-secondary)]">
                  {t.otTotal} ({otSchedule.totalHours}h)
                </span>
                <span className="font-mono-num rounded bg-blue-700 px-2 py-0.5 text-[10px] font-bold text-white">
                  {formatMoney(otSchedule.hourlyBaseRate, currency, lang)}/h
                </span>
              </div>
              <p
                data-testid="ot-total-pay"
                className="font-mono-num mt-1 text-2xl font-extrabold text-blue-700 dark:text-blue-400"
              >
                {formatMoney(otSchedule.totalPay, currency, lang)}
              </p>

              {/* SVG Taxable Base vs Tax-Exempt OT Premium Bar */}
              <div className="mt-3">
                <div className="flex items-center justify-between text-[10px] font-bold">
                  <span className="text-[var(--ink-muted)]">{t.otSplitBarLabel}</span>
                  <span className="font-mono-num text-emerald-700 dark:text-emerald-400">
                    {formatPercent(exemptPct)} Exempt
                  </span>
                </div>
                <svg
                  viewBox="0 0 400 18"
                  className="mt-1.5 h-4 w-full"
                  role="img"
                  aria-label={t.otSplitBarLabel}
                >
                  <rect x="0" y="2" width="400" height="14" rx="7" className="fill-[var(--bg-elevated)]" />
                  <rect
                    x="0"
                    y="2"
                    width={Math.round((taxablePct / 100) * 400)}
                    height="14"
                    rx="7"
                    fill="#1d4ed8"
                  />
                  <rect
                    x={Math.round((taxablePct / 100) * 400)}
                    y="2"
                    width={Math.max(0, 400 - Math.round((taxablePct / 100) * 400))}
                    height="14"
                    rx="7"
                    fill="#059669"
                  />
                </svg>
              </div>

              <dl className="mt-3 space-y-1.5 border-t border-blue-600/15 pt-3 text-[11px]">
                <div className="flex justify-between">
                  <dt className="text-[var(--ink-secondary)]">{t.otTaxable}</dt>
                  <dd className="font-mono-num font-bold text-blue-700 dark:text-blue-400">
                    {formatMoney(otSchedule.totalTaxableBase, currency, lang)}
                  </dd>
                </div>
                <div className="flex justify-between font-bold text-emerald-700 dark:text-emerald-400">
                  <dt>{t.otExempt}</dt>
                  <dd data-testid="ot-exempt-pay" className="font-mono-num">
                    {formatMoney(otSchedule.totalTaxExemptPremium, currency, lang)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-blue-600/15 pt-1.5 font-extrabold text-emerald-700 dark:text-emerald-400">
                  <dt>{t.otPitSaved}</dt>
                  <dd className="font-mono-num">
                    +{formatMoney(otSchedule.pitSavedFromExemption2026, currency, lang)}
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
