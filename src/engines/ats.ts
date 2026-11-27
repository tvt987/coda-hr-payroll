import {
  calculateGrossToNet,
  solveNetToGross,
  type PayrollResult,
  type RegionCode,
} from './payroll2026';

export type AtsStageId =
  | 'applied'
  | 'tech_screen'
  | 'system_design'
  | 'offer_extended'
  | 'hired';

export interface AtsStageDefinition {
  id: AtsStageId;
  order: number;
  labelVi: string;
  labelEn: string;
  accent: 'slate' | 'blue' | 'indigo' | 'amber' | 'emerald';
}

export const ATS_STAGES: readonly AtsStageDefinition[] = [
  { id: 'applied', order: 0, labelVi: 'Ứng tuyển', labelEn: 'Applied', accent: 'slate' },
  { id: 'tech_screen', order: 1, labelVi: 'Sàng lọc Kỹ thuật', labelEn: 'Technical Screen', accent: 'blue' },
  { id: 'system_design', order: 2, labelVi: 'System Design', labelEn: 'System Design', accent: 'indigo' },
  { id: 'offer_extended', order: 3, labelVi: 'Đã gửi Offer', labelEn: 'Offer Extended', accent: 'amber' },
  { id: 'hired', order: 4, labelVi: 'Đã tuyển', labelEn: 'Hired', accent: 'emerald' },
] as const;

export interface SalaryBand {
  minGross: number;
  maxGross: number;
}

export type SalaryBandStatus = 'below' | 'within' | 'above';

export interface Candidate {
  id: string;
  fullName: string;
  role: string;
  department: 'Engineering' | 'Product' | 'Retail Ops' | 'Data & AI';
  stage: AtsStageId;
  fitScore: number; // 0-100
  expectedGross: number;
  salaryBand: SalaryBand;
  yearsExp: number;
  region: RegionCode;
  skills: string[];
  owner: string;
  appliedDate: string;
  notes: string;
}

export interface NewCandidateDraft {
  fullName: string;
  role: string;
  department: Candidate['department'];
  stage: AtsStageId;
  fitScore: number;
  expectedGross: number;
  bandMin: number;
  bandMax: number;
  yearsExp: number;
  region: RegionCode;
  skills: string[];
  owner: string;
  notes: string;
}

export interface AtsMetrics {
  totalCandidates: number;
  stageCounts: Record<AtsStageId, number>;
  avgFitScore: number;
  withinBandCount: number;
  aboveBandCount: number;
  projectedMonthlyGrossCommit: number;
  projectedMonthlyEmployerCost: number;
  offerToHireRate: number;
}

export const ATS_STORAGE_KEY = 'codahr_ats_candidates_v1';

export function validateSalaryBand(
  expectedGross: number,
  band: SalaryBand
): { status: SalaryBandStatus; deltaVnd: number; deltaPct: number } {
  if (expectedGross < band.minGross) {
    const deltaVnd = expectedGross - band.minGross;
    const deltaPct = band.minGross > 0 ? (deltaVnd / band.minGross) * 100 : 0;
    return { status: 'below', deltaVnd, deltaPct };
  }
  if (expectedGross > band.maxGross) {
    const deltaVnd = expectedGross - band.maxGross;
    const deltaPct = band.maxGross > 0 ? (deltaVnd / band.maxGross) * 100 : 0;
    return { status: 'above', deltaVnd, deltaPct };
  }
  return { status: 'within', deltaVnd: 0, deltaPct: 0 };
}

export function getNextStage(current: AtsStageId, direction: 'left' | 'right'): AtsStageId {
  const index = ATS_STAGES.findIndex((s) => s.id === current);
  if (index === -1) return current;
  const targetIndex = direction === 'right' ? index + 1 : index - 1;
  if (targetIndex < 0 || targetIndex >= ATS_STAGES.length) {
    return current;
  }
  return ATS_STAGES[targetIndex].id;
}

export function moveCandidateStage(
  candidates: Candidate[],
  candidateId: string,
  direction: 'left' | 'right'
): Candidate[] {
  return candidates.map((candidate) => {
    if (candidate.id !== candidateId) return candidate;
    return {
      ...candidate,
      stage: getNextStage(candidate.stage, direction),
    };
  });
}

export function moveCandidateToStage(
  candidates: Candidate[],
  candidateId: string,
  targetStage: AtsStageId
): Candidate[] {
  return candidates.map((candidate) => {
    if (candidate.id !== candidateId) return candidate;
    if (candidate.stage === targetStage) return candidate;
    return {
      ...candidate,
      stage: targetStage,
    };
  });
}

export interface StageTransitionCheck {
  allowed: boolean;
  isSequential: boolean;
  reason: string;
}

export function validateStageTransition(
  from: AtsStageId,
  to: AtsStageId
): StageTransitionCheck {
  if (from === to) {
    return { allowed: false, isSequential: false, reason: 'Candidate is already in this stage.' };
  }
  const fromOrder = ATS_STAGES.find((s) => s.id === from)?.order ?? -1;
  const toOrder = ATS_STAGES.find((s) => s.id === to)?.order ?? -1;
  if (fromOrder < 0 || toOrder < 0) {
    return { allowed: false, isSequential: false, reason: 'Unknown ATS stage.' };
  }
  const diff = toOrder - fromOrder;
  const isSequential = Math.abs(diff) === 1;
  if (from === 'hired') {
    return {
      allowed: false,
      isSequential: false,
      reason: 'Hired candidates are terminal and cannot regress to an earlier stage.',
    };
  }
  if (diff > 1) {
    return {
      allowed: false,
      isSequential: false,
      reason: 'Strict pipeline policy requires advancing one hiring stage at a time.',
    };
  }
  return { allowed: true, isSequential, reason: 'Valid stage transition.' };
}

export interface CandidateOfferPatch {
  expectedGross?: number;
  region?: RegionCode;
  stage?: AtsStageId;
  notes?: string;
}

export function updateCandidateOffer(
  candidates: Candidate[],
  candidateId: string,
  patch: CandidateOfferPatch
): Candidate[] {
  return candidates.map((candidate) => {
    if (candidate.id !== candidateId) return candidate;
    return {
      ...candidate,
      expectedGross:
        patch.expectedGross !== undefined
          ? Math.max(0, Math.round(patch.expectedGross))
          : candidate.expectedGross,
      region: patch.region ?? candidate.region,
      stage: patch.stage ?? candidate.stage,
      notes: patch.notes !== undefined ? patch.notes.trim() : candidate.notes,
    };
  });
}

export interface OfferModelInput {
  mode: 'gross_to_net' | 'net_to_gross';
  amountVnd: number;
  dependents: number;
  region: RegionCode;
  nonTaxableAllowance?: number;
  signingBonusVnd?: number;
  includeThirteenthMonth?: boolean;
  salaryBand: SalaryBand;
}

export interface OfferModelResult {
  payroll: PayrollResult;
  bandValidation: { status: SalaryBandStatus; deltaVnd: number; deltaPct: number };
  signingBonusVnd: number;
  includeThirteenthMonth: boolean;
  monthlyEmployerCost: number;
  employerEffectiveOnCostPct: number;
  annualBaseEmployerCost: number;
  annualTotalEmployerCost: number;
  annualCandidateNetEstimate: number;
}

export function modelCandidateOffer(input: OfferModelInput): OfferModelResult {
  const safeAmount = Math.max(0, Math.round(input.amountVnd));
  const safeDependents = Math.max(0, Math.min(10, Math.floor(input.dependents)));
  const safeAllowance = Math.max(0, Math.round(input.nonTaxableAllowance ?? 0));
  const signingBonusVnd = Math.max(0, Math.round(input.signingBonusVnd ?? 0));
  const includeThirteenthMonth = Boolean(input.includeThirteenthMonth ?? true);

  const payroll =
    input.mode === 'gross_to_net'
      ? calculateGrossToNet({
          grossSalary: safeAmount,
          dependents: safeDependents,
          region: input.region,
          nonTaxableAllowance: safeAllowance,
        })
      : solveNetToGross(safeAmount, {
          dependents: safeDependents,
          region: input.region,
          nonTaxableAllowance: safeAllowance,
        });

  const bandValidation = validateSalaryBand(payroll.grossSalary, input.salaryBand);
  const monthlyEmployerCost = payroll.employer.totalEmployerCost;
  const employerEffectiveOnCostPct =
    payroll.grossSalary > 0
      ? (payroll.employer.totalContributions / payroll.grossSalary) * 100
      : 0;

  const annualBaseEmployerCost = monthlyEmployerCost * 12;
  // 13th month bonus has no statutory BHXH/BHYT/BHTN contribution; signing bonus is one-time gross outlay
  const thirteenthMonthCost = includeThirteenthMonth ? payroll.grossSalary : 0;
  const annualTotalEmployerCost =
    annualBaseEmployerCost + thirteenthMonthCost + signingBonusVnd;

  // Approximate candidate annual net take-home (12 regular months + bonus net after marginal tax)
  const regularAnnualNet = payroll.net2026 * 12;
  const bonusGross = thirteenthMonthCost + signingBonusVnd;
  const marginalEffectiveRate = Math.min(0.35, Math.max(0.05, payroll.effectiveTaxRate2026 / 100));
  const bonusNetEstimate =
    bonusGross > 0 ? Math.round(bonusGross * (1 - marginalEffectiveRate)) : 0;
  const annualCandidateNetEstimate = regularAnnualNet + bonusNetEstimate;

  return {
    payroll,
    bandValidation,
    signingBonusVnd,
    includeThirteenthMonth,
    monthlyEmployerCost,
    employerEffectiveOnCostPct,
    annualBaseEmployerCost,
    annualTotalEmployerCost,
    annualCandidateNetEstimate,
  };
}

export function addCandidate(candidates: Candidate[], draft: NewCandidateDraft): Candidate[] {
  const id = `cand-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const clampedFit = Math.max(0, Math.min(100, Math.round(draft.fitScore)));
  const minGross = Math.max(0, Math.round(Math.min(draft.bandMin, draft.bandMax)));
  const maxGross = Math.max(minGross, Math.round(Math.max(draft.bandMin, draft.bandMax)));

  const next: Candidate = {
    id,
    fullName: draft.fullName.trim(),
    role: draft.role.trim(),
    department: draft.department,
    stage: draft.stage,
    fitScore: clampedFit,
    expectedGross: Math.max(0, Math.round(draft.expectedGross)),
    salaryBand: { minGross, maxGross },
    yearsExp: Math.max(0, Math.round(draft.yearsExp)),
    region: draft.region,
    skills: draft.skills.map((s) => s.trim()).filter(Boolean).slice(0, 5),
    owner: draft.owner.trim() || 'HR Ops',
    appliedDate: new Date().toISOString().slice(0, 10),
    notes: draft.notes.trim(),
  };

  return [next, ...candidates];
}

export function removeCandidate(candidates: Candidate[], candidateId: string): Candidate[] {
  return candidates.filter((c) => c.id !== candidateId);
}

export function computeAtsMetrics(candidates: Candidate[]): AtsMetrics {
  const stageCounts: Record<AtsStageId, number> = {
    applied: 0,
    tech_screen: 0,
    system_design: 0,
    offer_extended: 0,
    hired: 0,
  };

  let fitSum = 0;
  let withinBandCount = 0;
  let aboveBandCount = 0;
  let projectedMonthlyGrossCommit = 0;
  let projectedMonthlyEmployerCost = 0;

  for (const c of candidates) {
    stageCounts[c.stage] += 1;
    fitSum += c.fitScore;
    const band = validateSalaryBand(c.expectedGross, c.salaryBand);
    if (band.status === 'within') withinBandCount += 1;
    if (band.status === 'above') aboveBandCount += 1;

    if (c.stage === 'offer_extended' || c.stage === 'hired') {
      projectedMonthlyGrossCommit += c.expectedGross;
      const calc = calculateGrossToNet({
        grossSalary: c.expectedGross,
        dependents: 0,
        region: c.region,
      });
      projectedMonthlyEmployerCost += calc.employer.totalEmployerCost;
    }
  }

  const offerPlusHired = stageCounts.offer_extended + stageCounts.hired;

  return {
    totalCandidates: candidates.length,
    stageCounts,
    avgFitScore: candidates.length > 0 ? Math.round(fitSum / candidates.length) : 0,
    withinBandCount,
    aboveBandCount,
    projectedMonthlyGrossCommit,
    projectedMonthlyEmployerCost,
    offerToHireRate: offerPlusHired > 0 ? Math.round((stageCounts.hired / offerPlusHired) * 100) : 0,
  };
}

export const DEFAULT_CANDIDATES: Candidate[] = [
  {
    id: 'cand-01',
    fullName: 'Đỗ Hoàng Nam',
    role: 'Senior .NET 8 Backend Engineer',
    department: 'Engineering',
    stage: 'system_design',
    fitScore: 94,
    expectedGross: 64_000_000,
    salaryBand: { minGross: 55_000_000, maxGross: 70_000_000 },
    yearsExp: 6,
    region: 'I',
    skills: ['.NET 8', 'Dapper', 'Redis', 'SQL Server'],
    owner: 'Minh Quân',
    appliedDate: '2026-11-18',
    notes: 'Strong high-concurrency POS & voucher locking experience.',
  },
  {
    id: 'cand-02',
    fullName: 'Lý Thanh Trúc',
    role: 'Staff React & TypeScript Engineer',
    department: 'Engineering',
    stage: 'offer_extended',
    fitScore: 92,
    expectedGross: 58_000_000,
    salaryBand: { minGross: 50_000_000, maxGross: 62_000_000 },
    yearsExp: 5,
    region: 'I',
    skills: ['React 19', 'TypeScript', 'Design Systems'],
    owner: 'Khánh Linh',
    appliedDate: '2026-11-12',
    notes: 'Offer sent with 2026 Law net take-home simulation attached.',
  },
  {
    id: 'cand-03',
    fullName: 'Phan Gia Huy',
    role: 'AI / RAG Solutions Architect',
    department: 'Data & AI',
    stage: 'hired',
    fitScore: 96,
    expectedGross: 78_000_000,
    salaryBand: { minGross: 65_000_000, maxGross: 82_000_000 },
    yearsExp: 7,
    region: 'I',
    skills: ['Python', 'FastAPI', 'Hybrid RAG', 'vLLM'],
    owner: 'Minh Quân',
    appliedDate: '2026-11-04',
    notes: 'Signed contract — onboarding Dec 01, 2026.',
  },
  {
    id: 'cand-04',
    fullName: 'Nguyễn Thị Kim Ngân',
    role: 'HRIS Product Manager',
    department: 'Product',
    stage: 'tech_screen',
    fitScore: 86,
    expectedGross: 52_000_000,
    salaryBand: { minGross: 42_000_000, maxGross: 50_000_000 },
    yearsExp: 5,
    region: 'I',
    skills: ['VN Payroll Law', 'B2B SaaS', 'SQL'],
    owner: 'Phương Anh',
    appliedDate: '2026-11-21',
    notes: 'Expected gross slightly above band (+4%), strong domain fluency.',
  },
  {
    id: 'cand-05',
    fullName: 'Trịnh Quốc Vinh',
    role: 'DevOps / Kubernetes SRE',
    department: 'Engineering',
    stage: 'applied',
    fitScore: 81,
    expectedGross: 48_000_000,
    salaryBand: { minGross: 45_000_000, maxGross: 58_000_000 },
    yearsExp: 4,
    region: 'II',
    skills: ['K8s', 'Terraform', 'Prometheus', 'Keycloak'],
    owner: 'Minh Quân',
    appliedDate: '2026-11-24',
    notes: 'Clean CI/CD portfolio, awaiting technical screen slot.',
  },
  {
    id: 'cand-06',
    fullName: 'Vũ Khánh Đoan',
    role: 'Retail Supply Chain Analyst',
    department: 'Retail Ops',
    stage: 'tech_screen',
    fitScore: 88,
    expectedGross: 34_000_000,
    salaryBand: { minGross: 30_000_000, maxGross: 38_000_000 },
    yearsExp: 4,
    region: 'I',
    skills: ['PowerBI', 'ERP', 'Demand Forecasting'],
    owner: 'Hoàng Đức',
    appliedDate: '2026-11-20',
    notes: 'Managed 250+ retail store inventory allocation.',
  },
  {
    id: 'cand-07',
    fullName: 'Châu Tấn Kiệt',
    role: 'QA Automation Lead',
    department: 'Engineering',
    stage: 'applied',
    fitScore: 79,
    expectedGross: 39_000_000,
    salaryBand: { minGross: 35_000_000, maxGross: 45_000_000 },
    yearsExp: 4,
    region: 'I',
    skills: ['Playwright', 'k6 Load Test', 'Vitest'],
    owner: 'Khánh Linh',
    appliedDate: '2026-11-25',
    notes: 'Built automated payroll regression suite.',
  },
  {
    id: 'cand-08',
    fullName: 'Hoàng Minh Trí',
    role: 'Enterprise Solutions Consultant',
    department: 'Retail Ops',
    stage: 'system_design',
    fitScore: 90,
    expectedGross: 46_000_000,
    salaryBand: { minGross: 40_000_000, maxGross: 50_000_000 },
    yearsExp: 6,
    region: 'II',
    skills: ['SAP/ERP', 'Payroll Migration', 'Pre-sales'],
    owner: 'Hoàng Đức',
    appliedDate: '2026-11-16',
    notes: 'Impressive multi-entity tax rollout case study.',
  },
  {
    id: 'cand-09',
    fullName: 'Lương Ngọc Diệp',
    role: 'Compensation & Benefits Specialist',
    department: 'Product',
    stage: 'hired',
    fitScore: 91,
    expectedGross: 36_000_000,
    salaryBand: { minGross: 32_000_000, maxGross: 40_000_000 },
    yearsExp: 5,
    region: 'I',
    skills: ['BHXH Compliance', 'PIT Audit', 'Excel VBA'],
    owner: 'Phương Anh',
    appliedDate: '2026-11-02',
    notes: 'Certified Law 109/2025 trainer — joined Payroll Advisory team.',
  },
];

export function loadCandidatesFromStorage(): Candidate[] {
  if (typeof window === 'undefined') return DEFAULT_CANDIDATES;
  try {
    const raw = window.localStorage.getItem(ATS_STORAGE_KEY);
    if (!raw) return DEFAULT_CANDIDATES;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_CANDIDATES;
    return parsed as Candidate[];
  } catch {
    return DEFAULT_CANDIDATES;
  }
}

export function saveCandidatesToStorage(candidates: Candidate[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ATS_STORAGE_KEY, JSON.stringify(candidates));
  } catch {
    // Ignore quota/storage errors in restricted browser contexts
  }
}
