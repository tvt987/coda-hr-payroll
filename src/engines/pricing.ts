export type PlanId = 'sme' | 'growth' | 'enterprise';
export type BillingCycle = 'monthly' | 'annual';

export interface SaasPlan {
  id: PlanId;
  nameVi: string;
  nameEn: string;
  taglineVi: string;
  taglineEn: string;
  pricePerSeatMonthlyVnd: number;
  minSeats: number;
  recommended?: boolean;
  badgeVi?: string;
  badgeEn?: string;
  featuresVi: string[];
  featuresEn: string[];
}

export interface PlanQuote {
  planId: PlanId;
  seats: number;
  billingCycle: BillingCycle;
  effectiveMonthlyPerSeatVnd: number;
  monthlyTotalVnd: number;
  billedTotalVnd: number;
  annualSavingsVnd: number;
  invoiceMemo: string;
}

export const ANNUAL_DISCOUNT_RATE = 0.2;
export const USD_EXCHANGE_RATE = 25_450;

export const TECHCOMBANK_VIETQR_CONFIG = {
  bankBin: '970407',
  bankCode: 'TCB',
  bankName: 'Techcombank',
  accountNumber: '19077742964012',
  accountName: 'TRUONG VAN TINH',
} as const;

export const SAAS_PLANS: readonly SaasPlan[] = [
  {
    id: 'sme',
    nameVi: 'SME Core',
    nameEn: 'SME Core',
    taglineVi: 'Chuẩn hóa lương Luật 109/2025 cho doanh nghiệp 10–50 nhân sự',
    taglineEn: 'Law 109/2025 compliant payroll for growing 10–50 seat teams',
    pricePerSeatMonthlyVnd: 69_000,
    minSeats: 10,
    featuresVi: [
      'Động cơ tính lương Luật 109/2025 & Nghị định 293/2025',
      'Xuất Phiếu lương A4 PDF & Bảng lương Excel UTF-8 BOM',
      'Chấm công ca kíp & tự động tính OT miễn thuế TNCN',
      'Báo cáo BHXH, BHYT, BHTN theo 4 vùng lương',
    ],
    featuresEn: [
      '2026 Law 109/2025 & Decree 293/2025 payroll engine',
      'Formal A4 Payslip PDF & Excel UTF-8 BOM batch export',
      'Shift attendance & tax-exempt OT differential engine',
      'BHXH, BHYT, BHTN schedules across Regions I–IV',
    ],
  },
  {
    id: 'growth',
    nameVi: 'Growth Suite',
    nameEn: 'Growth Suite',
    taglineVi: 'Tích hợp toàn diện Payroll + Kanban ATS + Chi phí Doanh nghiệp',
    taglineEn: 'Unified Payroll + Kanban ATS + Employer Cost Intelligence',
    pricePerSeatMonthlyVnd: 119_000,
    minSeats: 25,
    recommended: true,
    badgeVi: 'Phổ biến nhất',
    badgeEn: 'Most Popular',
    featuresVi: [
      'Mọi tính năng gói SME Core + Không giới hạn phòng ban',
      'Kanban Candidate ATS 5 vòng phỏng vấn & kiểm tra dải lương',
      'Phân tích đối chiếu tiết kiệm thuế 2026 vs 2025 theo lô',
      'Dự toán Tổng chi phí Doanh nghiệp (23.5% BHXH/BHYT/BHTN/CĐ)',
      'Hỗ trợ đồng bộ file chuyển khoản ngân hàng Techcombank / NAPAS',
    ],
    featuresEn: [
      'Everything in SME Core + unlimited departments',
      '5-stage Kanban Candidate ATS with live salary band validation',
      'Batch 2026 vs Legacy 2025 tax savings analytics',
      'Full Employer Cost modeling (23.5% mandatory + union)',
      'Techcombank / NAPAS bulk payroll bank disbursement export',
    ],
  },
  {
    id: 'enterprise',
    nameVi: 'Enterprise Scale',
    nameEn: 'Enterprise Scale',
    taglineVi: 'Kiến trúc đa pháp nhân cho chuỗi 500–700+ siêu thị & tập đoàn',
    taglineEn: 'Multi-entity architecture for 500–700+ retail stores & enterprises',
    pricePerSeatMonthlyVnd: 189_000,
    minSeats: 100,
    badgeVi: '700+ Chi nhánh',
    badgeEn: '700+ Locations',
    featuresVi: [
      'Mọi tính năng gói Growth + Đa pháp nhân & phân quyền RBAC',
      'SSO doanh nghiệp (Keycloak OAuth 2.0 / OIDC / SAML 2.0)',
      'Open API tích hợp SAP / Fast / MISA & hệ thống POS bán lẻ',
      'SLA 99.95%, nhật ký kiểm toán thuế TNCN & hỗ trợ triển khai riêng',
    ],
    featuresEn: [
      'Everything in Growth + multi-entity legal structures & RBAC',
      'Enterprise SSO (Keycloak OAuth 2.0 / OIDC / SAML 2.0)',
      'Open REST API for SAP, MISA & retail POS synchronization',
      '99.95% SLA, immutable PIT audit logs & dedicated architect onboarding',
    ],
  },
] as const;

export function calculatePlanQuote(
  planId: PlanId,
  requestedSeats: number,
  billingCycle: BillingCycle
): PlanQuote {
  const plan = SAAS_PLANS.find((p) => p.id === planId) ?? SAAS_PLANS[1];
  const seats = Math.max(plan.minSeats, Math.min(5_000, Math.round(requestedSeats)));
  const multiplier = billingCycle === 'annual' ? 1 - ANNUAL_DISCOUNT_RATE : 1;
  const effectiveMonthlyPerSeatVnd = Math.round(plan.pricePerSeatMonthlyVnd * multiplier);
  const monthlyTotalVnd = effectiveMonthlyPerSeatVnd * seats;
  const billedTotalVnd = billingCycle === 'annual' ? monthlyTotalVnd * 12 : monthlyTotalVnd;
  const annualSavingsVnd =
    billingCycle === 'annual'
      ? Math.round(plan.pricePerSeatMonthlyVnd * seats * 12 * ANNUAL_DISCOUNT_RATE)
      : 0;

  const memo = `CODAHR ${planId.toUpperCase()} ${seats}SEATS ${billingCycle === 'annual' ? '12M' : '1M'}`;

  return {
    planId,
    seats,
    billingCycle,
    effectiveMonthlyPerSeatVnd,
    monthlyTotalVnd,
    billedTotalVnd,
    annualSavingsVnd,
    invoiceMemo: memo,
  };
}

// ============================================================================
// GENUINE EMVCo / NAPAS 247 VIETQR PAYLOAD BUILDER (CRC-16/CCITT-FALSE)
// ============================================================================

function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

export function computeCrc16Ccitt(data: string): string {
  let crc = 0xffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= data.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Builds a standards-compliant NAPAS 247 / EMVCo VietQR payload string
 * scannable by Vietnamese banking apps (Techcombank, Vietcombank, MB, ACB, MoMo).
 */
export function buildVietQrEmvPayload(params: {
  amountVnd: number;
  memo: string;
  bankBin?: string;
  accountNumber?: string;
}): string {
  const bankBin = params.bankBin ?? TECHCOMBANK_VIETQR_CONFIG.bankBin;
  const accountNumber = params.accountNumber ?? TECHCOMBANK_VIETQR_CONFIG.accountNumber;
  const cleanAmount = Math.max(0, Math.round(params.amountVnd));
  const cleanMemo = params.memo
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 \-_.]/g, '')
    .slice(0, 50);

  // Field 38: Merchant Account Information for NAPAS 247 (GUID A000000727)
  const beneficiaryOrg = tlv('00', bankBin) + tlv('01', accountNumber);
  const napasAccountInfo = tlv('00', 'A000000727') + tlv('01', beneficiaryOrg) + tlv('02', 'QRIBFTTA');

  const parts = [
    tlv('00', '01'), // Payload Format Indicator
    tlv('01', cleanAmount > 0 ? '12' : '11'), // 12 = Dynamic QR with amount
    tlv('38', napasAccountInfo),
    tlv('53', '704'), // ISO 4217 VND
    ...(cleanAmount > 0 ? [tlv('54', String(cleanAmount))] : []),
    tlv('58', 'VN'),
    ...(cleanMemo ? [tlv('62', tlv('08', cleanMemo))] : []),
  ];

  const payloadWithoutCrc = `${parts.join('')}6304`;
  const crc = computeCrc16Ccitt(payloadWithoutCrc);
  return `${payloadWithoutCrc}${crc}`;
}
