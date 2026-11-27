import { useMemo, useState } from 'react';
import {
  calculateGrossToNet,
  computeBatchPayroll,
  exportPayrollToCsvBom,
  type EmployeePayrollRecord,
  type RegionCode,
} from '../engines/payroll2026';
import {
  COPY,
  formatMoney,
  type Currency,
  type Lang,
} from '../i18n/translations';
import {
  CheckIcon,
  CloseIcon,
  DownloadIcon,
  PlusIcon,
  PrinterIcon,
  SearchIcon,
  TrashIcon,
} from './Icons';
import type { PayslipTarget } from './PayslipModal';

interface BatchPayrollViewProps {
  employees: EmployeePayrollRecord[];
  lang: Lang;
  currency: Currency;
  onChangeEmployees: (next: EmployeePayrollRecord[]) => void;
  onOpenPayslip: (target: PayslipTarget) => void;
}

const DEPARTMENTS: Array<EmployeePayrollRecord['department']> = [
  'Engineering',
  'Product',
  'Retail Ops',
  'People & Finance',
];

const EMPTY_FORM: Omit<EmployeePayrollRecord, 'id'> = {
  code: 'CHR-0150',
  fullName: '',
  title: '',
  department: 'Engineering',
  region: 'I',
  grossSalary: 45_000_000,
  dependents: 0,
  insuranceMode: 'full',
  bankLast4: '4012',
};

export function BatchPayrollView({
  employees,
  lang,
  currency,
  onChangeEmployees,
  onOpenPayslip,
}: BatchPayrollViewProps) {
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState<string>('ALL');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Omit<EmployeePayrollRecord, 'id'>>(EMPTY_FORM);
  const [toast, setToast] = useState<string | null>(null);

  const t = COPY[lang].batch;

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp) => {
      if (deptFilter !== 'ALL' && emp.department !== deptFilter) return false;
      if (!q) return true;
      return (
        emp.fullName.toLowerCase().includes(q) ||
        emp.code.toLowerCase().includes(q) ||
        emp.title.toLowerCase().includes(q)
      );
    });
  }, [employees, search, deptFilter]);

  const batch = useMemo(() => computeBatchPayroll(filteredEmployees), [filteredEmployees]);
  const modalPreview = useMemo(
    () =>
      calculateGrossToNet({
        grossSalary: form.grossSalary,
        dependents: form.dependents,
        region: form.region,
      }),
    [form.grossSalary, form.dependents, form.region]
  );

  const openAddModal = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      code: `CHR-0${145 + employees.length}`,
    });
    setModalOpen(true);
  };

  const openEditModal = (emp: EmployeePayrollRecord) => {
    setEditingId(emp.id);
    setForm({
      code: emp.code,
      fullName: emp.fullName,
      title: emp.title,
      department: emp.department,
      region: emp.region,
      grossSalary: emp.grossSalary,
      dependents: emp.dependents,
      insuranceMode: emp.insuranceMode,
      customInsuranceBase: emp.customInsuranceBase,
      bankLast4: emp.bankLast4,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.title.trim()) return;

    if (editingId) {
      onChangeEmployees(
        employees.map((item) =>
          item.id === editingId ? { ...form, id: editingId, fullName: form.fullName.trim(), title: form.title.trim() } : item
        )
      );
    } else {
      const next: EmployeePayrollRecord = {
        ...form,
        id: `emp-${Date.now().toString(36)}`,
        fullName: form.fullName.trim(),
        title: form.title.trim(),
      };
      onChangeEmployees([next, ...employees]);
    }
    setModalOpen(false);
  };

  const handleDelete = (id: string) => {
    onChangeEmployees(employees.filter((e) => e.id !== id));
  };

  const handleExportCsv = () => {
    const csv = exportPayrollToCsvBom(filteredEmployees, lang);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CodaHR_Payroll_2026_11_${lang.toUpperCase()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setToast(t.csvExportedToast);
    window.setTimeout(() => setToast(null), 3200);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
            {t.title}
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">{t.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="export-csv-btn"
            onClick={handleExportCsv}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink-primary)] transition hover:bg-[var(--bg-elevated)]"
          >
            <DownloadIcon className="h-4 w-4 text-emerald-600" />
            <span>{t.exportCsv}</span>
          </button>
          <button
            type="button"
            data-testid="add-employee-btn"
            onClick={openAddModal}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-blue-800"
          >
            <PlusIcon className="h-4 w-4" />
            <span>{t.addEmployee}</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-600/30 bg-emerald-600/10 px-4 py-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
          <CheckIcon className="h-4 w-4" />
          <span>{toast}</span>
        </div>
      )}

      {/* 5 Executive Batch KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="surface-card rounded-xl p-4">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">{t.kpiHeadcount}</p>
          <p className="font-mono-num mt-1 text-xl font-extrabold text-[var(--ink-primary)]">
            {batch.headcount}
          </p>
        </div>
        <div className="surface-card rounded-xl p-4">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">{t.kpiTotalGross}</p>
          <p className="font-mono-num mt-1 text-lg font-extrabold text-[var(--ink-primary)]">
            {formatMoney(batch.totalGross, currency, lang, true)}
          </p>
        </div>
        <div className="surface-card rounded-xl p-4">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">{t.kpiTotalNet}</p>
          <p className="font-mono-num mt-1 text-lg font-extrabold text-blue-700 dark:text-blue-400">
            {formatMoney(batch.totalNet, currency, lang, true)}
          </p>
        </div>
        <div className="surface-card rounded-xl p-4">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">{t.kpiTaxSaved}</p>
          <p className="font-mono-num mt-1 text-lg font-extrabold text-emerald-700 dark:text-emerald-400">
            +{formatMoney(batch.totalMonthlyTaxSaving, currency, lang, true)}
          </p>
        </div>
        <div className="surface-card col-span-2 rounded-xl p-4 lg:col-span-1">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">{t.kpiEmployerTotal}</p>
          <p className="font-mono-num mt-1 text-lg font-extrabold text-[var(--ink-primary)]">
            {formatMoney(batch.totalEmployerCost, currency, lang, true)}
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="input-field w-full rounded-xl py-2 pr-3 pl-9 text-xs"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['ALL', ...DEPARTMENTS].map((dept) => {
            const active = deptFilter === dept;
            return (
              <button
                key={dept}
                type="button"
                onClick={() => setDeptFilter(dept)}
                className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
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
      </div>

      {/* Payroll Ledger Table */}
      <div className="surface-card overflow-hidden rounded-2xl">
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[11px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
                <th className="px-4 py-3">{t.colEmp}</th>
                <th className="px-3 py-3">{t.colDept}</th>
                <th className="px-3 py-3 text-right">{t.colGross}</th>
                <th className="px-3 py-3 text-right">{t.colIns}</th>
                <th className="px-3 py-3 text-right">{t.colPit2026}</th>
                <th className="px-3 py-3 text-right">{t.colSaved}</th>
                <th className="px-3 py-3 text-right">{t.colNet}</th>
                <th className="px-3 py-3 text-right">{t.colErCost}</th>
                <th className="px-4 py-3 text-right">{t.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {batch.rows.map(({ employee, payroll }) => (
                <tr
                  key={employee.id}
                  className="transition hover:bg-[var(--bg-elevated)]/65"
                >
                  <td className="px-4 py-3">
                    <p className="font-bold text-[var(--ink-primary)]">{employee.fullName}</p>
                    <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                      <span className="font-mono-num font-semibold">{employee.code}</span> · {employee.title}
                    </p>
                  </td>
                  <td className="px-3 py-3">
                    <span className="inline-block rounded-md bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                      {employee.department}
                    </span>
                    <p className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
                      R-{employee.region} · {employee.dependents} NPT
                    </p>
                  </td>
                  <td className="font-mono-num px-3 py-3 text-right font-semibold">
                    {formatMoney(payroll.grossSalary, currency, lang)}
                  </td>
                  <td className="font-mono-num px-3 py-3 text-right text-[var(--ink-secondary)]">
                    -{formatMoney(payroll.employeeInsurance.total, currency, lang)}
                  </td>
                  <td className="font-mono-num whitespace-nowrap px-3 py-3 text-right font-semibold text-orange-600 dark:text-orange-400">
                    {payroll.pit2026 > 0 ? `-${formatMoney(payroll.pit2026, currency, lang)}` : formatMoney(0, currency, lang)}
                  </td>
                  <td className="font-mono-num whitespace-nowrap px-3 py-3 text-right font-bold text-emerald-700 dark:text-emerald-400">
                    +{formatMoney(payroll.monthlyTaxSaving, currency, lang)}
                  </td>
                  <td className="font-mono-num whitespace-nowrap px-3 py-3 text-right font-extrabold text-blue-700 dark:text-blue-400">
                    {formatMoney(payroll.net2026, currency, lang)}
                  </td>
                  <td className="font-mono-num whitespace-nowrap px-3 py-3 text-right text-[var(--ink-secondary)]">
                    {formatMoney(payroll.employer.totalEmployerCost, currency, lang)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenPayslip({
                            code: employee.code,
                            fullName: employee.fullName,
                            title: employee.title,
                            department: employee.department,
                            bankLast4: employee.bankLast4,
                            payroll,
                          })
                        }
                        className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg bg-blue-600/10 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 transition hover:bg-blue-600/20 dark:text-blue-300"
                      >
                        <PrinterIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>{t.payslipBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(employee)}
                        className="cursor-pointer whitespace-nowrap rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--ink-secondary)] transition hover:bg-[var(--bg-elevated)]"
                      >
                        {t.editBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(employee.id)}
                        aria-label={`${t.deleteBtn} ${employee.fullName}`}
                        className="cursor-pointer rounded-lg p-1 text-[var(--ink-muted)] transition hover:bg-rose-500/10 hover:text-rose-600"
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[var(--border-strong)] bg-[var(--bg-elevated)] font-bold">
                <td className="px-4 py-3 text-[var(--ink-primary)]" colSpan={2}>
                  TOTAL ({batch.headcount})
                </td>
                <td className="font-mono-num px-3 py-3 text-right">{formatMoney(batch.totalGross, currency, lang)}</td>
                <td className="font-mono-num px-3 py-3 text-right">-{formatMoney(batch.totalEmployeeInsurance, currency, lang)}</td>
                <td className="font-mono-num px-3 py-3 text-right text-orange-600 dark:text-orange-400">
                  -{formatMoney(batch.totalPit2026, currency, lang)}
                </td>
                <td className="font-mono-num px-3 py-3 text-right text-emerald-700 dark:text-emerald-400">
                  +{formatMoney(batch.totalMonthlyTaxSaving, currency, lang)}
                </td>
                <td className="font-mono-num px-3 py-3 text-right text-blue-700 dark:text-blue-400">
                  {formatMoney(batch.totalNet, currency, lang)}
                </td>
                <td className="font-mono-num px-3 py-3 text-right">{formatMoney(batch.totalEmployerCost, currency, lang)}</td>
                <td className="px-4 py-3" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Add / Edit Employee Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="surface-card w-full max-w-lg rounded-2xl p-6">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h2 className="text-base font-extrabold text-[var(--ink-primary)]">
                {editingId ? t.modalEditTitle : t.modalAddTitle}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="cursor-pointer rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-elevated)]"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-[var(--ink-secondary)]">{t.fieldCode}</label>
                  <input
                    required
                    value={form.code}
                    onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                    className="input-field font-mono-num mt-1 w-full rounded-xl px-3 py-2"
                  />
                </div>
                <div className="col-span-2">
                  <label className="font-semibold text-[var(--ink-secondary)]">{t.fieldName}</label>
                  <input
                    required
                    data-testid="emp-name-input"
                    value={form.fullName}
                    onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                    placeholder="Nguyễn Văn An"
                    className="input-field mt-1 w-full rounded-xl px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-[var(--ink-secondary)]">{t.fieldTitle}</label>
                  <input
                    required
                    data-testid="emp-title-input"
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    placeholder="Senior Backend Engineer"
                    className="input-field mt-1 w-full rounded-xl px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[var(--ink-secondary)]">{t.fieldDept}</label>
                  <select
                    value={form.department}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        department: e.target.value as EmployeePayrollRecord['department'],
                      }))
                    }
                    className="input-field mt-1 w-full rounded-xl px-3 py-2"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="font-semibold text-[var(--ink-secondary)]">{t.fieldGross}</label>
                  <input
                    type="number"
                    required
                    min={0}
                    step={500_000}
                    value={form.grossSalary}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, grossSalary: Math.max(0, Number(e.target.value) || 0) }))
                    }
                    className="input-field font-mono-num mt-1 w-full rounded-xl px-3 py-2 font-bold"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[var(--ink-secondary)]">{t.fieldDeps}</label>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={form.dependents}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, dependents: Math.max(0, Number(e.target.value) || 0) }))
                    }
                    className="input-field font-mono-num mt-1 w-full rounded-xl px-3 py-2 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-[var(--ink-secondary)]">{t.fieldRegion}</label>
                  <select
                    value={form.region}
                    onChange={(e) => setForm((f) => ({ ...f, region: e.target.value as RegionCode }))}
                    className="input-field mt-1 w-full rounded-xl px-3 py-2"
                  >
                    {(['I', 'II', 'III', 'IV'] as RegionCode[]).map((r) => (
                      <option key={r} value={r}>
                        Region {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-[var(--ink-secondary)]">{t.fieldBank4}</label>
                  <input
                    maxLength={4}
                    value={form.bankLast4}
                    onChange={(e) => setForm((f) => ({ ...f, bankLast4: e.target.value.replace(/\D/g, '').slice(0, 4) }))}
                    className="input-field font-mono-num mt-1 w-full rounded-xl px-3 py-2"
                  />
                </div>
              </div>

              {/* Live 2026 Net Preview inside modal */}
              <div className="flex items-center justify-between rounded-xl border border-emerald-600/25 bg-emerald-600/8 px-3.5 py-2.5">
                <div>
                  <span className="text-[11px] font-semibold text-[var(--ink-secondary)]">
                    2026 Net Take-Home
                  </span>
                  <p className="font-mono-num text-sm font-extrabold text-blue-700 dark:text-blue-400">
                    {formatMoney(modalPreview.net2026, currency, lang)}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    Saved vs 2025
                  </span>
                  <p className="font-mono-num text-sm font-extrabold text-emerald-700 dark:text-emerald-400">
                    +{formatMoney(modalPreview.monthlyTaxSaving, currency, lang)}
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="cursor-pointer rounded-xl border border-[var(--border-strong)] px-4 py-2 font-semibold text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)]"
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="submit"
                  data-testid="save-employee-submit"
                  className="cursor-pointer rounded-xl bg-blue-700 px-4 py-2 font-bold text-white hover:bg-blue-800"
                >
                  {t.saveBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
