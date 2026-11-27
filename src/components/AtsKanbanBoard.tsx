import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ATS_STAGES,
  DEFAULT_CANDIDATES,
  addCandidate,
  computeAtsMetrics,
  modelCandidateOffer,
  moveCandidateStage,
  moveCandidateToStage,
  removeCandidate,
  updateCandidateOffer,
  validateSalaryBand,
  type AtsStageId,
  type Candidate,
  type NewCandidateDraft,
} from '../engines/ats';
import { calculateGrossToNet, type RegionCode } from '../engines/payroll2026';
import {
  COPY,
  formatMoney,
  formatPercent,
  type Currency,
  type Lang,
} from '../i18n/translations';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  DatabaseIcon,
  GripVerticalIcon,
  PlusIcon,
  SlidersIcon,
  TrashIcon,
} from './Icons';

export interface AtsKanbanBoardProps {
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

const REGIONS: RegionCode[] = ['I', 'II', 'III', 'IV'];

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

interface PointerDragState {
  candidateId: string;
  sourceStage: AtsStageId;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
  cardWidth: number;
  currentX: number;
  currentY: number;
  active: boolean;
}

export function AtsKanbanBoard({
  candidates,
  lang,
  currency,
  onChangeCandidates,
}: AtsKanbanBoardProps) {
  const [deptFilter, setDeptFilter] = useState<string>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<NewCandidateDraft>(INITIAL_DRAFT);
  const [skillsText, setSkillsText] = useState('.NET 8, TypeScript, Redis');
  const [toast, setToast] = useState<string | null>(null);

  // Pointer Drag-and-Drop state
  const [dragState, setDragState] = useState<PointerDragState | null>(null);
  const [hoverStage, setHoverStage] = useState<AtsStageId | null>(null);
  const columnRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const lastDraggedCardRef = useRef<{ id: string; at: number } | null>(null);
  const candidatesRef = useRef(candidates);
  candidatesRef.current = candidates;
  const onChangeRef = useRef(onChangeCandidates);
  onChangeRef.current = onChangeCandidates;

  // Offer Gross<->Net 2026 Compensation Modeler state
  const [offerCandId, setOfferCandId] = useState<string | null>(null);
  const [offerMode, setOfferMode] = useState<'gross_to_net' | 'net_to_gross'>('gross_to_net');
  const [offerAmount, setOfferAmount] = useState<number>(60_000_000);
  const [offerDependents, setOfferDependents] = useState<number>(1);
  const [offerRegion, setOfferRegion] = useState<RegionCode>('I');
  const [offerAllowance, setOfferAllowance] = useState<number>(0);
  const [offerSigningBonus, setOfferSigningBonus] = useState<number>(0);
  const [offerInclude13th, setOfferInclude13th] = useState<boolean>(true);
  const [offerStage, setOfferStage] = useState<AtsStageId>('offer_extended');

  const t = COPY[lang].ats;

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  const visibleCandidates = useMemo(() => {
    if (deptFilter === 'ALL') return candidates;
    return candidates.filter((c) => c.department === deptFilter);
  }, [candidates, deptFilter]);

  const metrics = useMemo(() => computeAtsMetrics(visibleCandidates), [visibleCandidates]);

  const draftBandCheck = useMemo(
    () => validateSalaryBand(draft.expectedGross, { minGross: draft.bandMin, maxGross: draft.bandMax }),
    [draft.expectedGross, draft.bandMin, draft.bandMax]
  );

  const selectedOfferCandidate = useMemo(
    () => (offerCandId ? candidates.find((c) => c.id === offerCandId) ?? null : null),
    [offerCandId, candidates]
  );

  const offerModel = useMemo(() => {
    if (!selectedOfferCandidate) return null;
    return modelCandidateOffer({
      mode: offerMode,
      amountVnd: offerAmount,
      dependents: offerDependents,
      region: offerRegion,
      nonTaxableAllowance: offerAllowance,
      signingBonusVnd: offerSigningBonus,
      includeThirteenthMonth: offerInclude13th,
      salaryBand: selectedOfferCandidate.salaryBand,
    });
  }, [
    selectedOfferCandidate,
    offerMode,
    offerAmount,
    offerDependents,
    offerRegion,
    offerAllowance,
    offerSigningBonus,
    offerInclude13th,
  ]);

  const openOfferModeler = (cand: Candidate) => {
    setOfferCandId(cand.id);
    setOfferMode('gross_to_net');
    setOfferAmount(cand.expectedGross);
    setOfferDependents(1);
    setOfferRegion(cand.region);
    setOfferAllowance(0);
    setOfferSigningBonus(0);
    setOfferInclude13th(true);
    setOfferStage(cand.stage);
  };

  const handleSwitchOfferMode = (nextMode: 'gross_to_net' | 'net_to_gross') => {
    if (nextMode === offerMode || !offerModel) return;
    setOfferMode(nextMode);
    setOfferAmount(
      nextMode === 'gross_to_net'
        ? offerModel.payroll.grossSalary
        : offerModel.payroll.net2026
    );
  };

  const handleApplyOffer = () => {
    if (!selectedOfferCandidate || !offerModel) return;
    onChangeCandidates(
      updateCandidateOffer(candidates, selectedOfferCandidate.id, {
        expectedGross: offerModel.payroll.grossSalary,
        region: offerRegion,
        stage: offerStage,
      })
    );
    setOfferCandId(null);
    showToast(t.offerAppliedToast);
  };

  const findStageAtPoint = (clientX: number, clientY: number): AtsStageId | null => {
    for (const stage of ATS_STAGES) {
      const el = columnRefs.current[stage.id];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      ) {
        return stage.id;
      }
    }
    return null;
  };

  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (e: PointerEvent) => {
      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;
      const movedEnough = dragState.active || Math.hypot(dx, dy) >= 6;
      if (!movedEnough) return;

      setDragState((prev) =>
        prev
          ? {
              ...prev,
              active: true,
              currentX: e.clientX,
              currentY: e.clientY,
            }
          : null
      );
      setHoverStage(findStageAtPoint(e.clientX, e.clientY));
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (dragState.active) {
        lastDraggedCardRef.current = { id: dragState.candidateId, at: Date.now() };
        const dropStage = findStageAtPoint(e.clientX, e.clientY);
        if (dropStage && dropStage !== dragState.sourceStage) {
          onChangeRef.current(
            moveCandidateToStage(candidatesRef.current, dragState.candidateId, dropStage)
          );
        }
      }
      setDragState(null);
      setHoverStage(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDragState(null);
        setHoverStage(null);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [dragState]);

  const startPointerDrag = (
    e: React.PointerEvent<HTMLElement>,
    cand: Candidate,
    fromHandle = false
  ) => {
    if (e.button !== 0) return;
    if (!fromHandle && e.pointerType === 'touch') return;
    const target = e.target as HTMLElement;
    if (!fromHandle && target.closest('button, a, input, select')) return;

    const cardEl = (e.currentTarget.closest('article') ?? e.currentTarget) as HTMLElement;
    const rect = cardEl.getBoundingClientRect();

    setDragState({
      candidateId: cand.id,
      sourceStage: cand.stage,
      startX: e.clientX,
      startY: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      cardWidth: rect.width,
      currentX: e.clientX,
      currentY: e.clientY,
      active: false,
    });
  };

  const handleCardClick = (cand: Candidate) => {
    const recent = lastDraggedCardRef.current;
    if (recent && recent.id === cand.id && Date.now() - recent.at < 180) {
      return;
    }
    openOfferModeler(cand);
  };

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

  const draggedCandidate = useMemo(
    () =>
      dragState?.active
        ? candidates.find((c) => c.id === dragState.candidateId) ?? null
        : null,
    [dragState, candidates]
  );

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

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-600/25 bg-emerald-600/10 px-4 py-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-300"
        >
          <CheckIcon className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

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

      {/* Department Filter Pills + Drag-Drop Helper */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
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
        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-muted)]">
          <GripVerticalIcon className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
          <span>{t.dragHint}</span>
        </div>
      </div>

      {/* 5-Stage Pointer Drag-and-Drop Kanban Board */}
      <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-5">
        {ATS_STAGES.map((stage) => {
          const items = visibleCandidates.filter((c) => c.stage === stage.id);
          const isDropTarget =
            dragState?.active && hoverStage === stage.id && dragState.sourceStage !== stage.id;

          return (
            <div
              key={stage.id}
              ref={(el) => {
                columnRefs.current[stage.id] = el;
              }}
              data-ats-stage={stage.id}
              data-testid={`ats-column-${stage.id}`}
              className={`surface-elevated flex min-h-[360px] flex-col rounded-2xl p-3 transition-all ${
                isDropTarget
                  ? 'ring-2 ring-blue-600 bg-blue-600/8 dark:ring-blue-400'
                  : ''
              }`}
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
                  const isBeingDragged =
                    dragState?.active && dragState.candidateId === cand.id;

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
                      tabIndex={0}
                      data-testid={`candidate-card-${cand.id}`}
                      onPointerDown={(e) => startPointerDrag(e, cand, false)}
                      onClick={() => handleCardClick(cand)}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowLeft' && canMoveLeft) {
                          e.preventDefault();
                          handleMove(cand.id, 'left');
                        } else if (e.key === 'ArrowRight' && canMoveRight) {
                          e.preventDefault();
                          handleMove(cand.id, 'right');
                        } else if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openOfferModeler(cand);
                        }
                      }}
                      className={`surface-card flex select-none flex-col justify-between rounded-xl p-3.5 transition hover:border-blue-600/50 focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                        isBeingDragged
                          ? 'opacity-35 ring-2 ring-dashed ring-blue-500'
                          : 'cursor-grab active:cursor-grabbing'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-1.5">
                          <div className="flex min-w-0 items-start gap-1.5">
                            <span
                              role="presentation"
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                startPointerDrag(e, cand, true);
                              }}
                              style={{ touchAction: 'none' }}
                              className="mt-0.5 shrink-0 text-[var(--ink-muted)] hover:text-blue-700"
                              title={t.dragHint}
                            >
                              <GripVerticalIcon className="h-3.5 w-3.5" />
                            </span>
                            <div className="min-w-0">
                              <h3 className="truncate text-xs font-extrabold text-[var(--ink-primary)]">
                                {cand.fullName}
                              </h3>
                              <p className="mt-0.5 line-clamp-1 text-[11px] font-medium text-[var(--ink-secondary)]">
                                {cand.role}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(cand.id);
                            }}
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

                      {/* Stage Move Controls + Offer Modeler Trigger */}
                      <div className="mt-3 flex items-center justify-between gap-1 border-t border-[var(--border-subtle)] pt-2.5">
                        <button
                          type="button"
                          data-testid={`open-offer-modeler-${cand.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            openOfferModeler(cand);
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-blue-600/25 bg-blue-600/8 px-2 py-1 text-[10px] font-bold text-blue-700 transition hover:bg-blue-600/15 dark:text-blue-300"
                        >
                          <SlidersIcon className="h-3 w-3" />
                          <span>{t.modelOfferBtn}</span>
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={!canMoveLeft}
                            data-testid={`move-left-${cand.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMove(cand.id, 'left');
                            }}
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
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMove(cand.id, 'right');
                            }}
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

      {/* Floating Card Preview during active Kanban Pointer Drag */}
      {draggedCandidate && dragState?.active && (
        <div
          aria-hidden="true"
          className="surface-card pointer-events-none fixed top-0 left-0 z-50 rounded-xl border-2 border-blue-600 p-3.5 shadow-2xl"
          style={{
            width: dragState.cardWidth,
            transform: `translate3d(${dragState.currentX - dragState.offsetX}px, ${
              dragState.currentY - dragState.offsetY
            }px, 0) rotate(1.5deg)`,
          }}
        >
          <p className="truncate text-xs font-extrabold text-[var(--ink-primary)]">
            {draggedCandidate.fullName}
          </p>
          <p className="mt-0.5 truncate text-[11px] font-medium text-[var(--ink-secondary)]">
            {draggedCandidate.role}
          </p>
          <div className="font-mono-num mt-2 flex items-center justify-between rounded-lg bg-blue-600/10 px-2 py-1 text-[11px] font-bold text-blue-700 dark:text-blue-300">
            <span>{formatMoney(draggedCandidate.expectedGross, currency, lang, true)}</span>
            <span>{draggedCandidate.fitScore}% Fit</span>
          </div>
        </div>
      )}

      {/* Offer Gross<->Net 2026 Compensation Modeler Modal */}
      {selectedOfferCandidate && offerModel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          data-testid="offer-modeler-modal"
        >
          <div className="surface-card thin-scroll max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl p-6">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-blue-700 px-2 py-0.5 text-[10px] font-extrabold text-white">
                    LAW 109/2025
                  </span>
                  <span className="text-xs font-bold text-[var(--ink-muted)]">
                    {selectedOfferCandidate.department} · {selectedOfferCandidate.yearsExp}y exp
                  </span>
                </div>
                <h2 className="mt-1.5 text-base font-extrabold text-[var(--ink-primary)]">
                  {t.offerModalTitle}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                  {selectedOfferCandidate.fullName} — {selectedOfferCandidate.role}
                </p>
              </div>
              <button
                type="button"
                data-testid="close-offer-modeler-btn"
                onClick={() => setOfferCandId(null)}
                aria-label="Close Offer Modeler"
                className="cursor-pointer rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-elevated)]"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 grid gap-5 lg:grid-cols-12">
              {/* Left Controls */}
              <div className="space-y-4 text-xs lg:col-span-6">
                {/* Gross -> Net vs Net -> Gross Mode Switch */}
                <div className="inline-flex w-full rounded-xl bg-[var(--bg-elevated)] p-1 font-bold">
                  <button
                    type="button"
                    data-testid="offer-mode-gross"
                    onClick={() => handleSwitchOfferMode('gross_to_net')}
                    className={`flex-1 cursor-pointer rounded-lg px-3 py-2 transition ${
                      offerMode === 'gross_to_net'
                        ? 'bg-blue-700 text-white shadow-xs'
                        : 'text-[var(--ink-secondary)]'
                    }`}
                  >
                    {t.offerModeGross}
                  </button>
                  <button
                    type="button"
                    data-testid="offer-mode-net"
                    onClick={() => handleSwitchOfferMode('net_to_gross')}
                    className={`flex-1 cursor-pointer rounded-lg px-3 py-2 transition ${
                      offerMode === 'net_to_gross'
                        ? 'bg-blue-700 text-white shadow-xs'
                        : 'text-[var(--ink-secondary)]'
                    }`}
                  >
                    {t.offerModeNet}
                  </button>
                </div>

                {/* Amount Input + Slider */}
                <div>
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-[var(--ink-secondary)]">
                      {offerMode === 'gross_to_net' ? t.offerGrossInput : t.offerNetInput}
                    </label>
                    <span className="font-mono-num text-[11px] font-bold text-blue-700 dark:text-blue-400">
                      Band: {formatMoney(selectedOfferCandidate.salaryBand.minGross, currency, lang, true)} –{' '}
                      {formatMoney(selectedOfferCandidate.salaryBand.maxGross, currency, lang, true)}
                    </span>
                  </div>
                  <input
                    type="number"
                    min={5_000_000}
                    step={1_000_000}
                    data-testid="offer-amount-input"
                    value={offerAmount}
                    onChange={(e) => setOfferAmount(Math.max(0, Number(e.target.value) || 0))}
                    className="input-field font-mono-num mt-1.5 w-full rounded-xl px-3 py-2.5 text-sm font-extrabold"
                  />
                  <input
                    type="range"
                    min={15_000_000}
                    max={150_000_000}
                    step={1_000_000}
                    value={Math.min(150_000_000, Math.max(15_000_000, offerAmount))}
                    onChange={(e) => setOfferAmount(Number(e.target.value))}
                    className="coda-slider mt-2.5 w-full"
                  />
                </div>

                {/* Dependents & Region */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-[var(--ink-secondary)]">
                      {t.offerDependents}
                    </label>
                    <select
                      data-testid="offer-dependents-select"
                      value={offerDependents}
                      onChange={(e) => setOfferDependents(Number(e.target.value))}
                      className="input-field font-mono-num mt-1 w-full rounded-xl px-3 py-2 font-bold"
                    >
                      {[0, 1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {n} ({n * 6.2}M ₫)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-[var(--ink-secondary)]">
                      {t.offerRegion}
                    </label>
                    <select
                      data-testid="offer-region-select"
                      value={offerRegion}
                      onChange={(e) => setOfferRegion(e.target.value as RegionCode)}
                      className="input-field mt-1 w-full rounded-xl px-3 py-2 font-semibold"
                    >
                      {REGIONS.map((r) => (
                        <option key={r} value={r}>
                          Region {r}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Allowance & Signing Bonus */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-[var(--ink-secondary)]">
                      {t.offerAllowance}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={500_000}
                      value={offerAllowance}
                      onChange={(e) => setOfferAllowance(Math.max(0, Number(e.target.value) || 0))}
                      className="input-field font-mono-num mt-1 w-full rounded-xl px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-[var(--ink-secondary)]">
                      {t.offerSigningBonus}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={5_000_000}
                      value={offerSigningBonus}
                      onChange={(e) => setOfferSigningBonus(Math.max(0, Number(e.target.value) || 0))}
                      className="input-field font-mono-num mt-1 w-full rounded-xl px-3 py-2"
                    />
                  </div>
                </div>

                {/* Stage Selector & 13th Month Checkbox */}
                <div className="grid grid-cols-2 items-end gap-3">
                  <div>
                    <label className="font-semibold text-[var(--ink-secondary)]">
                      {t.offerStageSelect}
                    </label>
                    <select
                      data-testid="offer-stage-select"
                      value={offerStage}
                      onChange={(e) => setOfferStage(e.target.value as AtsStageId)}
                      className="input-field mt-1 w-full rounded-xl px-3 py-2 font-semibold"
                    >
                      {ATS_STAGES.map((st) => (
                        <option key={st.id} value={st.id}>
                          {lang === 'vi' ? st.labelVi : st.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>
                  <label className="surface-elevated flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 font-semibold text-[var(--ink-primary)]">
                    <input
                      type="checkbox"
                      checked={offerInclude13th}
                      onChange={(e) => setOfferInclude13th(e.target.checked)}
                      className="h-4 w-4 accent-blue-700"
                    />
                    <span className="leading-tight">{t.offerInclude13th}</span>
                  </label>
                </div>
              </div>

              {/* Right Live Compensation Readout */}
              <div className="space-y-3 lg:col-span-6">
                {/* Candidate Take-Home Hero Box */}
                <div className="rounded-2xl bg-blue-950 p-4 text-white">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold tracking-wider text-blue-200 uppercase">
                      {t.offerCandidateNet}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                        offerModel.bandValidation.status === 'within'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : offerModel.bandValidation.status === 'above'
                            ? 'bg-orange-500/25 text-orange-200'
                            : 'bg-sky-500/25 text-sky-200'
                      }`}
                    >
                      {offerModel.bandValidation.status === 'within'
                        ? t.bandWithin
                        : offerModel.bandValidation.status === 'above'
                          ? `${t.bandAbove} (+${Math.round(offerModel.bandValidation.deltaPct)}%)`
                          : t.bandBelow}
                    </span>
                  </div>
                  <p
                    data-testid="offer-computed-net"
                    className="font-mono-num mt-1.5 text-2xl font-extrabold tracking-tight"
                  >
                    {formatMoney(offerModel.payroll.net2026, currency, lang)}
                  </p>
                  <div className="font-mono-num mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-2 text-[11px] text-blue-100">
                    <span>
                      {t.offerRequiredGross}:{' '}
                      <strong data-testid="offer-computed-gross">
                        {formatMoney(offerModel.payroll.grossSalary, currency, lang)}
                      </strong>
                    </span>
                    <span className="font-bold text-emerald-300">
                      +{formatMoney(offerModel.payroll.monthlyTaxSaving, currency, lang)} vs 2025
                    </span>
                  </div>
                </div>

                {/* Employee Deductions vs Employer 23.5% Cost Breakdown */}
                <div className="surface-elevated rounded-xl p-3.5 text-xs">
                  <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
                    <span className="font-bold text-[var(--ink-primary)]">
                      {t.offerEmployerMonthly}
                    </span>
                    <span
                      data-testid="offer-employer-cost"
                      className="font-mono-num text-sm font-extrabold text-blue-700 dark:text-blue-400"
                    >
                      {formatMoney(offerModel.monthlyEmployerCost, currency, lang)}
                    </span>
                  </div>
                  <dl className="font-mono-num mt-2.5 space-y-1.5 text-[11px]">
                    <div className="flex justify-between text-[var(--ink-secondary)]">
                      <dt>BHXH DN (17.5%, cap 50.6M)</dt>
                      <dd>{formatMoney(offerModel.payroll.employer.bhxh, currency, lang)}</dd>
                    </div>
                    <div className="flex justify-between text-[var(--ink-secondary)]">
                      <dt>BHYT DN (3.0%, cap 50.6M)</dt>
                      <dd>{formatMoney(offerModel.payroll.employer.bhyt, currency, lang)}</dd>
                    </div>
                    <div className="flex justify-between text-[var(--ink-secondary)]">
                      <dt>BHTN DN (1.0%, Region {offerRegion})</dt>
                      <dd>{formatMoney(offerModel.payroll.employer.bhtn, currency, lang)}</dd>
                    </div>
                    <div className="flex justify-between text-[var(--ink-secondary)]">
                      <dt>Trade Union (2.0%, cap 50.6M)</dt>
                      <dd>{formatMoney(offerModel.payroll.employer.unionFee, currency, lang)}</dd>
                    </div>
                    <div className="flex justify-between border-t border-[var(--border-subtle)] pt-1.5 font-bold text-[var(--ink-primary)]">
                      <dt>
                        Employer On-Cost ({formatPercent(offerModel.employerEffectiveOnCostPct)})
                      </dt>
                      <dd>
                        +{formatMoney(offerModel.payroll.employer.totalContributions, currency, lang)}
                      </dd>
                    </div>
                    <div className="flex justify-between text-[var(--ink-muted)]">
                      <dt>Employee Ins (10.5%) + PIT 2026</dt>
                      <dd>
                        -{formatMoney(offerModel.payroll.employeeInsurance.total, currency, lang)} / -
                        {formatMoney(offerModel.payroll.pit2026, currency, lang)}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Annual Budget Totals */}
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="surface-card rounded-xl p-3">
                    <p className="text-[10px] font-semibold text-[var(--ink-muted)]">
                      {t.offerEmployerAnnual}
                    </p>
                    <p className="font-mono-num mt-1 text-sm font-extrabold text-[var(--ink-primary)]">
                      {formatMoney(offerModel.annualTotalEmployerCost, currency, lang, true)}
                    </p>
                  </div>
                  <div className="surface-card rounded-xl p-3">
                    <p className="text-[10px] font-semibold text-[var(--ink-muted)]">
                      {t.offerAnnualNetEst}
                    </p>
                    <p className="font-mono-num mt-1 text-sm font-extrabold text-emerald-700 dark:text-emerald-400">
                      {formatMoney(offerModel.annualCandidateNetEstimate, currency, lang, true)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
              <button
                type="button"
                onClick={() => setOfferCandId(null)}
                className="cursor-pointer rounded-xl border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)]"
              >
                {COPY[lang].batch.cancelBtn}
              </button>
              <button
                type="button"
                data-testid="apply-offer-btn"
                onClick={handleApplyOffer}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-blue-800"
              >
                <CheckIcon className="h-4 w-4" />
                <span>{t.offerApplyBtn}</span>
              </button>
            </div>
          </div>
        </div>
      )}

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
                    {REGIONS.map((r) => (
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

export default AtsKanbanBoard;
