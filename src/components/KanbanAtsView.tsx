import { useMemo, useState } from 'react';
import {
  ATS_STAGES,
  DEFAULT_CANDIDATES,
  addCandidate,
  computeAtsMetrics,
  moveCandidateStage,
  removeCandidate,
  validateSalaryBand,
  type AtsStageId,
  type Candidate,
  type NewCandidateDraft,
} from '../engines/ats';
import { calculateGrossToNet, type RegionCode } from '../engines/payroll2026';
import {
  COPY,
  formatMoney,
  type Currency,
  type Lang,
} from '../i18n/translations';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  DatabaseIcon,
  PlusIcon,
  TrashIcon,
} from './Icons';

interface KanbanAtsViewProps {
  candidates: Candidate[];
  lang: Lang;
  currency: Currency;
  onChangeCandidates: (next: Candidate[]) => void;
}

const STAGE_DOT_COLORS: Record<string, string> = {
  slate: 'bg-slate-400',
  blue: 'bg-blue-600',
  indigo: 'bg-indigo-600',
  amber: 'bg-orange-500',
  emerald: 'bg-emerald-600',
};

const DEPARTMENTS: Array<Candidate['department']> = [
  'Engineering',
  'Product',
  'Retail Ops',
  'Data & AI',
];

const INITIAL_DRAFT: NewCandidateDraft = {
  fullName: '',
  role: '',
  department: 'Engineering',
  stage: 'applied',
  fitScore: 86,
  expectedGross: 50_000_000,
  bandMin: 45_000_000,
  bandMax: 60_000_000,
  yearsExp: 5,
  region: 'I',
  skills: ['.NET 8', 'TypeScript', 'Redis'],
  owner: 'Minh Quân',
  notes: '',
};

export function KanbanAtsView({
  candidates,
  lang,
  currency,
  onChangeCandidates,
}: KanbanAtsViewProps) {
  const [deptFilter, setDeptFilter] = useState<string>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<NewCandidateDraft>(INITIAL_DRAFT);
  const [skillsText, setSkillsText] = useState('.NET 8, TypeScript, Redis');

  const t = COPY[lang].ats;

  const visibleCandidates = useMemo(() => {
    if (deptFilter === 'ALL') return candidates;
    return candidates.filter((c) => c.department === deptFilter);
  }, [candidates, deptFilter]);

  const metrics = useMemo(() => computeAtsMetrics(visibleCandidates), [visibleCandidates]);

  const draftBandCheck = useMemo(
    () => validateSalaryBand(draft.expectedGross, { minGross: draft.bandMin, maxGross: draft.bandMax }),
    [draft.expectedGross, draft.bandMin, draft.bandMax]
  );

  const handleMove = (id: string, dir: 'left' | 'right') => {
    onChangeCandidates(moveCandidateStage(candidates, id, dir));
  };

  const handleDelete = (id: string) => {
    onChangeCandidates(removeCandidate(candidates, id));
  };

  const handleReset = () => {
    onChangeCandidates(DEFAULT_CANDIDATES);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.fullName.trim() || !draft.role.trim()) return;
    const skills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    onChangeCandidates(addCandidate(candidates, { ...draft, skills }));
    setDraft(INITIAL_DRAFT);
    setSkillsText('.NET 8, TypeScript, Redis');
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-600/25 bg-emerald-600/8 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
            <DatabaseIcon className="h-3 w-3" />
            <span>{t.vaultSynced}</span>
          </div>
          <h1 className="mt-1.5 text-xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
            {t.title}
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">{t.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="cursor-pointer rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-secondary)] transition hover:bg-[var(--bg-elevated)]"
          >
            {t.resetBoard}
          </button>
          <button
            type="button"
            data-testid="add-candidate-btn"
            onClick={() => setModalOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-blue-800"
          >
            <PlusIcon className="h-4 w-4" />
            <span>{t.addCandidate}</span>
          </button>
        </div>
      </div>

      {/* Pipeline Executive KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="surface-card rounded-xl p-4">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">{t.kpiTotal}</p>
          <p className="font-mono-num mt-1 text-xl font-extrabold text-[var(--ink-primary)]">
            {metrics.totalCandidates}
          </p>
        </div>
        <div className="surface-card rounded-xl p-4">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">{t.kpiAvgFit}</p>
          <p className="font-mono-num mt-1 text-xl font-extrabold text-blue-700 dark:text-blue-400">
            {metrics.avgFitScore}/100
          </p>
        </div>
        <div className="surface-card rounded-xl p-4">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">{t.kpiWithinBand}</p>
          <p className="font-mono-num mt-1 text-xl font-extrabold text-emerald-700 dark:text-emerald-400">
            {metrics.withinBandCount}/{metrics.totalCandidates}
          </p>
        </div>
        <div className="surface-card rounded-xl p-4">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">{t.kpiCommitCost}</p>
          <p className="font-mono-num mt-1 text-lg font-extrabold text-[var(--ink-primary)]">
            {formatMoney(metrics.projectedMonthlyEmployerCost, currency, lang, true)}
          </p>
        </div>
      </div>

      {/* Department Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {['ALL', ...DEPARTMENTS].map((dept) => {
          const active = deptFilter === dept;
          return (
            <button
              key={dept}
              type="button"
              onClick={() => setDeptFilter(dept)}
              className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'border-blue-600 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              {dept === 'ALL' ? (lang === 'vi' ? 'Tất cả khối' : 'All Teams') : dept}
            </button>
          );
        })}
      </div>

      {/* 5-Stage Kanban Board */}
      <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-5">
        {ATS_STAGES.map((stage) => {
          const items = visibleCandidates.filter((c) => c.stage === stage.id);
          return (
            <div
              key={stage.id}
              data-testid={`ats-column-${stage.id}`}
              className="surface-elevated flex min-h-[340px] flex-col rounded-2xl p-3"
            >
              {/* Column Header */}
              <div className="mb-3 flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${STAGE_DOT_COLORS[stage.accent]}`} />
                  <h2 className="text-xs font-extrabold tracking-tight text-[var(--ink-primary)]">
                    {lang === 'vi' ? stage.labelVi : stage.labelEn}
                  </h2>
                </div>
                <span className="font-mono-num rounded-md bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink-secondary)] ring-1 ring-[var(--border-subtle)]">
                  {items.length}
                </span>
              </div>

              {/* Cards */}
              <div className="flex flex-1 flex-col gap-2.5">
                {items.map((cand) => {
                  const band = validateSalaryBand(cand.expectedGross, cand.salaryBand);
                  const netEst = calculateGrossToNet({
                    grossSalary: cand.expectedGross,
                    dependents: 0,
                    region: cand.region,
                  }).net2026;
                  const canMoveLeft = stage.order > 0;
                  const canMoveRight = stage.order < ATS_STAGES.length - 1;

                  const bandBadgeStyle =
                    band.status === 'within'
                      ? 'bg-emerald-600/10 text-emerald-700 dark:text-emerald-400 border-emerald-600/20'
                      : band.status === 'above'
                        ? 'bg-orange-500/12 text-orange-700 dark:text-orange-400 border-orange-500/25'
                        : 'bg-blue-600/10 text-blue-700 dark:text-blue-400 border-blue-600/20';

                  const bandText =
                    band.status === 'within'
                      ? t.bandWithin
                      : band.status === 'above'
                        ? `${t.bandAbove} (+${Math.round(band.deltaPct)}%)`
                        : t.bandBelow;

                  return (
                    <article
                      key={cand.id}
                      data-testid={`candidate-card-${cand.id}`}
                      className="surface-card flex flex-col justify-between rounded-xl p-3.5 transition hover:border-blue-600/40"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="truncate text-xs font-extrabold text-[var(--ink-primary)]">
                              {cand.fullName}
                            </h3>
                            <p className="mt-0.5 line-clamp-1 text-[11px] font-medium text-[var(--ink-secondary)]">
                              {cand.role}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDelete(cand.id)}
                            aria-label={`Remove ${cand.fullName}`}
                            className="shrink-0 cursor-pointer rounded-md p-1 text-[var(--ink-muted)] transition hover:bg-rose-500/10 hover:text-rose-600"
                          >
                            <TrashIcon className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {/* Fit Score Meter */}
                        <div className="mt-2.5">
                          <div className="flex items-center justify-between text-[10px] font-bold">
                            <span className="text-[var(--ink-muted)]">FIT SCORE</span>
                            <span
                              className={`font-mono-num ${
                                cand.fitScore >= 90
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : cand.fitScore >= 80
                                    ? 'text-blue-700 dark:text-blue-400'
                                    : 'text-orange-600 dark:text-orange-400'
                              }`}
                            >
                              {cand.fitScore}%
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                            <div
                              className={`h-full rounded-full ${
                                cand.fitScore >= 90
                                  ? 'bg-emerald-600'
                                  : cand.fitScore >= 80
                                    ? 'bg-blue-600'
                                    : 'bg-orange-500'
                              }`}
                              style={{ width: `${cand.fitScore}%` }}
                            />
                          </div>
                        </div>

                        {/* Expected Salary + Band Validation */}
                        <div className="mt-2.5 rounded-lg bg-[var(--bg-elevated)] px-2.5 py-2 text-[11px]">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="font-mono-num shrink-0 whitespace-nowrap font-bold text-[var(--ink-primary)]">
                              {formatMoney(cand.expectedGross, currency, lang, true)}
                            </span>
                            <span
                              className={`shrink-0 whitespace-nowrap rounded border px-1.5 py-0.5 text-[9px] font-bold ${bandBadgeStyle}`}
                            >
                              {bandText}
                            </span>
                          </div>
                          <div className="font-mono-num mt-1 flex items-center justify-between gap-1 text-[10px] text-[var(--ink-muted)]">
                            <span className="truncate">
                              Net 2026: {formatMoney(netEst, currency, lang, true)}
                            </span>
                            <span className="shrink-0 font-semibold">{cand.yearsExp}y</span>
                          </div>
                        </div>

                        {/* Skills */}
                        <div className="mt-2.5 flex flex-wrap gap-1">
                          {cand.skills.slice(0, 3).map((sk) => (
                            <span
                              key={sk}
                              className="rounded-md bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)]"
                            >
                              {sk}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Stage Move Controls */}
                      <div className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5">
                        <span className="text-[10px] font-medium text-[var(--ink-muted)]">
                          {cand.owner}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={!canMoveLeft}
                            data-testid={`move-left-${cand.id}`}
                            onClick={() => handleMove(cand.id, 'left')}
                            title={t.moveLeft}
                            aria-label={`${t.moveLeft} ${cand.fullName}`}
                            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] transition hover:bg-[var(--bg-elevated)] disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <ChevronLeftIcon className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={!canMoveRight}
                            data-testid={`move-right-${cand.id}`}
                            onClick={() => handleMove(cand.id, 'right')}
                            title={t.moveRight}
                            aria-label={`${t.moveRight} ${cand.fullName}`}
                            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-blue-700 text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <ChevronRightIcon className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Candidate Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="surface-card max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl p-6">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h2 className="text-base font-extrabold text-[var(--ink-primary)]">{t.modalTitle}</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="cursor-pointer rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-elevated)]"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-[var(--ink-secondary)]">{t.fieldName}</label>
                  <input
                    required
                    data-testid="cand-name-input"
                    value={draft.fullName}
                    onChange={(e) => setDraft((d) => ({ ...d, fullName: e.target.value }))}
                    placeholder="Lê Minh Khôi"
                    className="input-field mt-1 w-full rounded-xl px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[var(--ink-secondary)]">{t.fieldRole}</label>
                  <input
                    required
                    data-testid="cand-role-input"
                    value={draft.role}
                    onChange={(e) => setDraft((d) => ({ ...d, role: e.target.value }))}
                    placeholder="Senior .NET Architect"
                    className="input-field mt-1 w-full rounded-xl px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-[var(--ink-secondary)]">{t.fieldDept}</label>
                  <select
                    value={draft.department}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, department: e.target.value as Candidate['department'] }))
                    }
                    className="input-field mt-1 w-full rounded-xl px-3 py-2"
                  >
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-[var(--ink-secondary)]">{t.fieldStage}</label>
                  <select
                    value={draft.stage}
                    onChange={(e) => setDraft((d) => ({ ...d, stage: e.target.value as AtsStageId }))}
                    className="input-field mt-1 w-full rounded-xl px-3 py-2"
                  >
                    {ATS_STAGES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {lang === 'vi' ? st.labelVi : st.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-[var(--ink-secondary)]">{t.fieldFit}</label>
                  <span className="font-mono-num font-bold text-blue-700 dark:text-blue-400">
                    {draft.fitScore}%
                  </span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={100}
                  value={draft.fitScore}
                  onChange={(e) => setDraft((d) => ({ ...d, fitScore: Number(e.target.value) }))}
                  className="coda-slider mt-2 w-full"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="font-semibold text-[var(--ink-secondary)]">{t.fieldExpected}</label>
                  <input
                    type="number"
                    min={0}
                    step={1_000_000}
                    value={draft.expectedGross}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, expectedGross: Math.max(0, Number(e.target.value) || 0) }))
                    }
                    className="input-field font-mono-num mt-1 w-full rounded-xl px-2.5 py-2 font-bold"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[var(--ink-secondary)]">{t.fieldBandMin}</label>
                  <input
                    type="number"
                    min={0}
                    step={1_000_000}
                    value={draft.bandMin}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, bandMin: Math.max(0, Number(e.target.value) || 0) }))
                    }
                    className="input-field font-mono-num mt-1 w-full rounded-xl px-2.5 py-2"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[var(--ink-secondary)]">{t.fieldBandMax}</label>
                  <input
                    type="number"
                    min={0}
                    step={1_000_000}
                    value={draft.bandMax}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, bandMax: Math.max(0, Number(e.target.value) || 0) }))
                    }
                    className="input-field font-mono-num mt-1 w-full rounded-xl px-2.5 py-2"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[var(--bg-elevated)] px-3 py-2">
                <span className="text-[11px] font-semibold text-[var(--ink-secondary)]">
                  Salary Band Validation
                </span>
                <span
                  className={`font-mono-num text-[11px] font-bold ${
                    draftBandCheck.status === 'within'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : draftBandCheck.status === 'above'
                        ? 'text-orange-600 dark:text-orange-400'
                        : 'text-blue-700 dark:text-blue-400'
                  }`}
                >
                  {draftBandCheck.status === 'within'
                    ? t.bandWithin
                    : draftBandCheck.status === 'above'
                      ? `${t.bandAbove} (+${Math.round(draftBandCheck.deltaPct)}%)`
                      : t.bandBelow}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="font-semibold text-[var(--ink-secondary)]">{t.fieldExp}</label>
                  <input
                    type="number"
                    min={0}
                    max={40}
                    value={draft.yearsExp}
                    onChange={(e) => setDraft((d) => ({ ...d, yearsExp: Number(e.target.value) || 0 }))}
                    className="input-field font-mono-num mt-1 w-full rounded-xl px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[var(--ink-secondary)]">Region</label>
                  <select
                    value={draft.region}
                    onChange={(e) => setDraft((d) => ({ ...d, region: e.target.value as RegionCode }))}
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
                  <label className="font-semibold text-[var(--ink-secondary)]">{t.fieldOwner}</label>
                  <input
                    value={draft.owner}
                    onChange={(e) => setDraft((d) => ({ ...d, owner: e.target.value }))}
                    className="input-field mt-1 w-full rounded-xl px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-[var(--ink-secondary)]">{t.fieldSkills}</label>
                <input
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  className="input-field mt-1 w-full rounded-xl px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="cursor-pointer rounded-xl border border-[var(--border-strong)] px-4 py-2 font-semibold text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)]"
                >
                  {COPY[lang].batch.cancelBtn}
                </button>
                <button
                  type="submit"
                  data-testid="save-candidate-submit"
                  className="cursor-pointer rounded-xl bg-blue-700 px-4 py-2 font-bold text-white hover:bg-blue-800"
                >
                  {t.addCandidate}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
