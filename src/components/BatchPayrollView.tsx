import { startTransition, useDeferredValue, useMemo, useState } from 'react';
import {
  DEFAULT_PAYROLL_EMPLOYEES,
  DEPARTMENT_LIST,
  calculateGrossToNet,
  computeBatchPayroll,
  computeDepartmentAnalytics,
  exportBankBatchCsvBom,
  exportPayrollToCsvBom,
  type BankBatchFormat,
  type BankCode,
  type DepartmentName,
  type EmployeePayrollRecord,
  type RegionCode,
} from '../engines/payroll2026';
import {
  COPY,
  formatMoney,
  formatPercent,
  type Currency,
  type Lang,
} from '../i18n/translations';
import {
  ChartBarIcon,
  CheckIcon,
  CloseIcon,
  DatabaseIcon,
  DownloadIcon,
  LandmarkIcon,
  PlusIcon,
  PrinterIcon,
  RefreshIcon,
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

const BANK_CODES: BankCode[] = ['MB', 'VCB', 'TCB', 'ACB'];

const DEPT_COLORS: Record<DepartmentName, string> = {
  Engineering: '#1d4ed8',
  Sales: '#059669',
  Operations: '#ea580c',
  Product: '#7c3aed',
};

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
  bankCode: 'MB',
  bankAccount: '0325454012',
};

function triggerCsvDownload(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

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

  const deferredSearch = useDeferredValue(search);
  const deferredDeptFilter = useDeferredValue(deptFilter);

  const fullBatch = useMemo(() => computeBatchPayroll(employees), [employees]);
  const deptAnalytics = useMemo(() => computeDepartmentAnalytics(employees), [employees]);

  const filteredEmployees = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return employees.filter((emp) => {
      if (deferredDeptFilter !== 'ALL' && emp.department !== deferredDeptFilter) return false;
      if (!q) return true;
      return (
        emp.fullName.toLowerCase().includes(q) ||
        emp.code.toLowerCase().includes(q) ||
        emp.title.toLowerCase().includes(q)
      );
    });
  }, [employees, deferredSearch, deferredDeptFilter]);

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

  // SVG Donut ring geometry (r = 56, C = 351.858)
  const donutSegments = useMemo(() => {
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    return deptAnalytics.map((item) => {
      const length = (item.costSharePct / 100) * circumference;
      const seg = {
        ...item,
        color: DEPT_COLORS[item.department],
        dashArray: `${Math.max(0, length - 2)} ${circumference}`,
        dashOffset: -offset,
      };
      offset += length;
      return seg;
    });
  }, [deptAnalytics]);

  const maxDeptEmployerCost = useMemo(
    () => Math.max(1, ...deptAnalytics.map((d) => d.totalEmployerCost)),
    [deptAnalytics]
  );

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3400);
  };

  const openAddModal = () => {
    setEditingId(null);
    const nextCodeNum = 145 + employees.length;
    setForm({
      ...EMPTY_FORM,
      code: `CHR-0${nextCodeNum}`,
      bankAccount: `032545${String(4000 + employees.length).slice(-4)}`,
      bankLast4: String(4000 + employees.length).slice(-4),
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
      bankCode: emp.bankCode ?? 'MB',
      bankAccount: emp.bankAccount ?? `032545${emp.bankLast4}`,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.title.trim()) return;
    const cleanAccount = (form.bankAccount ?? '').replace(/\s+/g, '') || `032545${form.bankLast4}`;
    const derivedLast4 = cleanAccount.replace(/\D/g, '').slice(-4) || form.bankLast4 || '0000';

    if (editingId) {
      onChangeEmployees(
        employees.map((item) =>
          item.id === editingId
            ? {
                ...form,
                id: editingId,
                fullName: form.fullName.trim(),
                title: form.title.trim(),
                bankAccount: cleanAccount,
                bankLast4: derivedLast4,
              }
            : item
        )
      );
    } else {
      const next: EmployeePayrollRecord = {
        ...form,
        id: `emp-${Date.now().toString(36)}`,
        fullName: form.fullName.trim(),
        title: form.title.trim(),
        bankAccount: cleanAccount,
        bankLast4: derivedLast4,
      };
      onChangeEmployees([next, ...employees]);
    }
    setModalOpen(false);
  };

  const handleDelete = (id: string) => {
    onChangeEmployees(employees.filter((e) => e.id !== id));
  };

  const handleResetVault = () => {
    onChangeEmployees(DEFAULT_PAYROLL_EMPLOYEES);
    setDeptFilter('ALL');
    setSearch('');
  };

  const handleExportCsv = () => {
    const csv = exportPayrollToCsvBom(filteredEmployees, lang);
    triggerCsvDownload(csv, `CodaHR_Payroll_2026_11_${lang.toUpperCase()}.csv`);
    showToast(t.csvExportedToast);
  };

  const handleExportBankBatch = (bankFormat: BankBatchFormat) => {
    const csv = exportBankBatchCsvBom(filteredEmployees, bankFormat, 'T11/2026');
    const filename =
      bankFormat === 'mbbank'
        ? 'CodaHR_MBBank_Biz_BulkSalary_T11_2026.csv'
        : 'CodaHR_VCB_DigiBiz_BulkSalary_T11_2026.csv';
    triggerCsvDownload(csv, filename);
    showToast(bankFormat === 'mbbank' ? t.mbExportedToast : t.vcbExportedToast);
  };

  return (
    <div className="space-y-5">
      {/* Header + 1-Click Bank Transfer & Ledger Export Toolbar */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-600/25 bg-emerald-600/8 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
            <DatabaseIcon className="h-3 w-3" />
            <span>{t.vaultSynced}</span>
          </div>
          <h1 className="mt-1.5 text-xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
            {t.title}
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">{t.subtitle}</p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="export-mbbank-csv-btn"
            onClick={() => handleExportBankBatch('mbbank')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-blue-600/35 bg-blue-600/8 px-3 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-600/15 dark:text-blue-300"
          >
            <LandmarkIcon className="h-3.5 w-3.5" />
            <span>{t.exportMbCsv}</span>
          </button>
          <button
            type="button"
            data-testid="export-vcb-csv-btn"
            onClick={() => handleExportBankBatch('vcb')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-600/35 bg-emerald-600/8 px-3 py-2 text-xs font-bold text-emerald-700 transition hover:bg-emerald-600/15 dark:text-emerald-300"
          >
            <LandmarkIcon className="h-3.5 w-3.5" />
            <span>{t.exportVcbCsv}</span>
          </button>
          <button
            type="button"
            data-testid="export-csv-btn"
            onClick={handleExportCsv}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-bold text-[var(--ink-primary)] transition hover:bg-[var(--bg-elevated)]"
          >
            <DownloadIcon className="h-3.5 w-3.5 text-emerald-600" />
            <span>{t.exportCsv}</span>
          </button>
          <button
            type="button"
            onClick={handleResetVault}
            title={t.resetVault}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs font-semibold text-[var(--ink-secondary)] transition hover:bg-[var(--bg-elevated)]"
          >
            <RefreshIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.resetVault}</span>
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
        <div
          data-testid="batch-export-toast"
          className="flex items-center gap-2 rounded-xl border border-emerald-600/30 bg-emerald-600/10 px-4 py-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-300"
        >
          <CheckIcon className="h-4 w-4 shrink-0" />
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

      {/* Interactive Department Cost & Headcount Analytics SVG Dashboard */}
      <section
        data-testid="dept-analytics-dashboard"
        className="grid gap-5 lg:grid-cols-12"
      >
        {/* Left: Department Payroll Cost Comparison SVG Bar Chart */}
        <div className="surface-card rounded-2xl p-5 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <ChartBarIcon className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                <h2 className="text-sm font-extrabold text-[var(--ink-primary)]">
                  {t.analyticsTitle}
                </h2>
              </div>
              <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">{t.analyticsSubtitle}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[10px] font-bold">
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" />
                {t.chartLegendNet}
              </span>
              <span className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400">
                <span className="h-2.5 w-2.5 rounded-xs bg-blue-600" />
                {t.chartLegendGross}
              </span>
              <span className="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-400">
                <span className="h-2.5 w-2.5 rounded-xs bg-indigo-500" />
                {t.chartLegendEmployer}
              </span>
            </div>
          </div>

          <div className="mt-4 w-full overflow-hidden">
            <svg
              viewBox="0 0 640 228"
              className="h-auto w-full"
              role="img"
              aria-label={t.analyticsTitle}
            >
              {deptAnalytics.map((dept, idx) => {
                const y = 8 + idx * 54;
                const barMaxW = 360;
                const netW = Math.max(2, Math.round((dept.totalNet / maxDeptEmployerCost) * barMaxW));
                const grossW = Math.max(2, Math.round((dept.totalGross / maxDeptEmployerCost) * barMaxW));
                const empCostW = Math.max(
                  2,
                  Math.round((dept.totalEmployerCost / maxDeptEmployerCost) * barMaxW)
                );
                const isSelected = deptFilter === dept.department;

                return (
                  <g
                    key={dept.department}
                    className="cursor-pointer"
                    onClick={() =>
                      setDeptFilter((prev) => (prev === dept.department ? 'ALL' : dept.department))
                    }
                  >
                    <rect
                      x="0"
                      y={y}
                      width="640"
                      height="46"
                      rx="10"
                      className={
                        isSelected
                          ? 'fill-blue-600/10 stroke-blue-600/40'
                          : 'fill-transparent hover:fill-[var(--bg-elevated)]/65'
                      }
                      strokeWidth={isSelected ? '1.2' : '0'}
                    />
                    <circle
                      cx="12"
                      cy={y + 16}
                      r="4"
                      fill={DEPT_COLORS[dept.department]}
                    />
                    <text
                      x="22"
                      y={y + 20}
                      className="fill-[var(--ink-primary)] text-[11px] font-extrabold"
                    >
                      {dept.department}
                    </text>
                    <text
                      x="22"
                      y={y + 34}
                      className="font-mono-num fill-[var(--ink-muted)] text-[10px] font-semibold"
                    >
                      {dept.headcount} HC · {formatPercent(dept.costSharePct, 0)}
                    </text>

                    {/* 3 Stacked Mini Comparison Bars: Net, Gross, Total Employer Cost */}
                    <rect x="132" y={y + 8} width={barMaxW} height="8" rx="4" className="fill-[var(--bg-elevated)]" />
                    <rect x="132" y={y + 8} width={netW} height="8" rx="4" fill="#059669" />

                    <rect x="132" y={y + 19} width={barMaxW} height="8" rx="4" className="fill-[var(--bg-elevated)]" />
                    <rect x="132" y={y + 19} width={grossW} height="8" rx="4" fill="#1d4ed8" />

                    <rect x="132" y={y + 30} width={barMaxW} height="8" rx="4" className="fill-[var(--bg-elevated)]" />
                    <rect x="132" y={y + 30} width={empCostW} height="8" rx="4" fill="#6366f1" />

                    {/* Right Numeric Summary */}
                    <text
                      x="632"
                      y={y + 19}
                      textAnchor="end"
                      className="font-mono-num fill-[var(--ink-primary)] text-[11px] font-extrabold"
                    >
                      {formatMoney(dept.totalEmployerCost, currency, lang, true)}
                    </text>
                    <text
                      x="632"
                      y={y + 34}
                      textAnchor="end"
                      className="font-mono-num fill-emerald-700 text-[10px] font-bold dark:fill-emerald-400"
                    >
                      Net {formatMoney(dept.totalNet, currency, lang, true)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right: Headcount & Budget Share SVG Donut */}
        <div className="surface-card flex flex-col justify-between rounded-2xl p-5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[var(--ink-primary)]">{t.donutTitle}</h2>
            <span className="font-mono-num text-[11px] font-bold text-[var(--ink-muted)]">
              {fullBatch.headcount} HC
            </span>
          </div>

          <div className="my-3 flex items-center justify-center">
            <svg
              viewBox="0 0 156 156"
              className="h-36 w-36"
              role="img"
              aria-label={t.donutTitle}
            >
              <circle
                cx="78"
                cy="78"
                r="56"
                fill="none"
                strokeWidth="16"
                className="stroke-[var(--bg-elevated)]"
              />
              {donutSegments.map((seg) => (
                <circle
                  key={seg.department}
                  cx="78"
                  cy="78"
                  r="56"
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={deptFilter === seg.department ? '20' : '16'}
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                  transform="rotate(-90 78 78)"
                  className="cursor-pointer transition-all duration-200"
                  onClick={() =>
                    setDeptFilter((prev) => (prev === seg.department ? 'ALL' : seg.department))
                  }
                />
              ))}
              <text
                x="78"
                y="74"
                textAnchor="middle"
                className="font-mono-num fill-[var(--ink-primary)] text-[14px] font-extrabold"
              >
                {formatMoney(fullBatch.totalEmployerCost, currency, lang, true)}
              </text>
              <text
                x="78"
                y="90"
                textAnchor="middle"
                className="fill-[var(--ink-muted)] text-[9px] font-bold uppercase"
              >
                Total CTC / Mo
              </text>
            </svg>
          </div>

          <div className="space-y-1.5 text-[11px]">
            {deptAnalytics.map((item) => {
              const active = deptFilter === item.department;
              return (
                <button
                  key={item.department}
                  type="button"
                  onClick={() =>
                    setDeptFilter((prev) => (prev === item.department ? 'ALL' : item.department))
                  }
                  className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-2.5 py-1.5 transition ${
                    active
                      ? 'border-blue-600 bg-blue-600/10'
                      : 'border-transparent hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <span className="flex items-center gap-2 font-bold text-[var(--ink-primary)]">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: DEPT_COLORS[item.department] }}
                    />
                    {item.department}
                  </span>
                  <span className="font-mono-num text-[var(--ink-secondary)]">
                    {item.headcount} · {t.avgGrossLabel}{' '}
                    {formatMoney(item.avgGross, currency, lang, true)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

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
          {['ALL', ...DEPARTMENT_LIST].map((dept) => {
            const active = deptFilter === dept;
            return (
              <button
                key={dept}
                type="button"
                data-testid={`dept-filter-${dept}`}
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
          <table className="w-full min-w-[880px] border-collapse text-left text-xs">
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
                <tr key={employee.id} className="transition hover:bg-[var(--bg-elevated)]/65">
                  <td className="px-4 py-3">
                    <p className="font-bold text-[var(--ink-primary)]">{employee.fullName}</p>
                    <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                      <span className="font-mono-num font-semibold">{employee.code}</span> ·{' '}
                      {employee.title}
                    </p>
                  </td>
                  <td className="px-3 py-3">
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: DEPT_COLORS[employee.department] }}
                      />
                      {employee.department}
                    </span>
                    <p className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
                      R-{employee.region} · {employee.dependents} NPT · {employee.bankCode ?? 'MB'} ****
                      {employee.bankLast4}
                    </p>
                  </td>
                  <td className="font-mono-num px-3 py-3 text-right font-semibold">
                    {formatMoney(payroll.grossSalary, currency, lang)}
                  </td>
                  <td className="font-mono-num px-3 py-3 text-right text-[var(--ink-secondary)]">
                    -{formatMoney(payroll.employeeInsurance.total, currency, lang)}
                  </td>
                  <td className="font-mono-num whitespace-nowrap px-3 py-3 text-right font-semibold text-orange-600 dark:text-orange-400">
                    {payroll.pit2026 > 0
                      ? `-${formatMoney(payroll.pit2026, currency, lang)}`
                      : formatMoney(0, currency, lang)}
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
                          startTransition(() =>
                            onOpenPayslip({
                              code: employee.code,
                              fullName: employee.fullName,
                              title: employee.title,
                              department: employee.department,
                              bankLast4: employee.bankLast4,
                              payroll,
                            })
                          )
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
                <td className="font-mono-num px-3 py-3 text-right">
                  {formatMoney(batch.totalGross, currency, lang)}
                </td>
                <td className="font-mono-num px-3 py-3 text-right">
                  -{formatMoney(batch.totalEmployeeInsurance, currency, lang)}
                </td>
                <td className="font-mono-num px-3 py-3 text-right text-orange-600 dark:text-orange-400">
                  -{formatMoney(batch.totalPit2026, currency, lang)}
                </td>
                <td className="font-mono-num px-3 py-3 text-right text-emerald-700 dark:text-emerald-400">
                  +{formatMoney(batch.totalMonthlyTaxSaving, currency, lang)}
                </td>
                <td className="font-mono-num px-3 py-3 text-right text-blue-700 dark:text-blue-400">
                  {formatMoney(batch.totalNet, currency, lang)}
                </td>
                <td className="font-mono-num px-3 py-3 text-right">
                  {formatMoney(batch.totalEmployerCost, currency, lang)}
                </td>
                <td className="px-4 py-3" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Add / Edit Employee Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="surface-card max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl p-6">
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
                        department: e.target.value as DepartmentName,
                      }))
                    }
                    className="input-field mt-1 w-full rounded-xl px-3 py-2"
                  >
                    {DEPARTMENT_LIST.map((d) => (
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
                      setForm((f) => ({
                        ...f,
                        grossSalary: Math.max(0, Number(e.target.value) || 0),
                      }))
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
                      setForm((f) => ({
                        ...f,
                        dependents: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="input-field font-mono-num mt-1 w-full rounded-xl px-3 py-2 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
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
                  <label className="font-semibold text-[var(--ink-secondary)]">{t.fieldBankCode}</label>
                  <select
                    value={form.bankCode ?? 'MB'}
                    onChange={(e) => setForm((f) => ({ ...f, bankCode: e.target.value as BankCode }))}
                    className="input-field mt-1 w-full rounded-xl px-3 py-2 font-semibold"
                  >
                    {BANK_CODES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-[var(--ink-secondary)]">
                    {t.fieldBankAccount}
                  </label>
                  <input
                    value={form.bankAccount ?? ''}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        bankAccount: e.target.value.replace(/[^0-9A-Za-z]/g, '').slice(0, 18),
                      }))
                    }
                    placeholder="0325456574"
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
