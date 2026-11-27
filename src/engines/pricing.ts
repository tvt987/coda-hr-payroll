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
export const ENTERPRISE_VIP_PRO_PRICE_VND = 16_900_000;

export const MBBANK_VIETQR_CONFIG = {
  bankBin: '970422',
  bankCode: 'MB',
  bankName: 'MBBank',
  accountNumber: '0325456574',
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
      'Chấm công ca kíp & tính OT 150%/200%/300%/+30% ca đêm miễn thuế',
      'Báo cáo BHXH, BHYT, BHTN theo 4 vùng lương',
    ],
    featuresEn: [
      '2026 Law 109/2025 & Decree 293/2025 payroll engine',
      'Formal A4 Payslip PDF & Excel UTF-8 BOM batch export',
      'Shift attendance & 150%/200%/300%/+30% night OT tax-exempt engine',
      'BHXH, BHYT, BHTN schedules across Regions I–IV',
    ],
  },
  {
    id: 'growth',
    nameVi: 'Growth Suite',
    nameEn: 'Growth Suite',
    taglineVi: 'Tích hợp Payroll + Quyết toán TNCN + Kanban ATS + Phân tích Khối',
    taglineEn: 'Unified Payroll + Annual PIT Finalization + Kanban ATS + Dept Analytics',
    pricePerSeatMonthlyVnd: 119_000,
    minSeats: 25,
    recommended: true,
    badgeVi: 'Phổ biến nhất',
    badgeEn: 'Most Popular',
    featuresVi: [
      'Quyết toán Thuế TNCN cuối năm 2026 & thưởng tháng 13 (Hoàn thuế / Nộp thêm)',
      'Dashboard SVG chi phí phòng ban (Gross vs 23.5% DN vs Net)',
      'Xuất file chi lương lô MBBank Biz / VCB DigiBiz (UTF-8 BOM chống CSV injection)',
      'Kanban Candidate ATS 5 vòng phỏng vấn & lưu trữ Vault bảo mật',
      'Đối chiếu tự động tiết kiệm thuế 2026 vs Luật cũ 2025',
    ],
    featuresEn: [
      '2026 Annual PIT Finalization & 13th-month Tet bonus (Refund vs Due)',
      'Interactive SVG Department Cost Analytics (Gross vs 23.5% Employer vs Net)',
      '1-click MBBank Biz / VCB DigiBiz Bulk Salary Transfer CSV (UTF-8 BOM)',
      '5-stage Kanban Candidate ATS with live salary band & persistent vault',
      'Automated batch 2026 vs Legacy 2025 tax savings intelligence',
    ],
  },
  {
    id: 'enterprise',
    nameVi: 'Enterprise VIP PRO',
    nameEn: 'Enterprise VIP PRO',
    taglineVi: 'Gói chuẩn 16,900,000₫/tháng (100+ nhân sự) cho chuỗi 500–700+ chi nhánh',
    taglineEn: '16,900,000 VND flagship suite (100+ seats) for 500–700+ locations & enterprises',
    pricePerSeatMonthlyVnd: 169_000,
    minSeats: 100,
    badgeVi: 'VIP PRO · 16.9M',
    badgeEn: 'VIP PRO · 16.9M',
    featuresVi: [
      'Toàn bộ tính năng Growth Suite + Đa pháp nhân & phân quyền RBAC',
      'SSO doanh nghiệp (Keycloak OAuth 2.0 / OIDC / SAML 2.0)',
      'Open API kết nối SAP / Fast / MISA, MBBank / VCB Host-to-Host & POS',
      'SLA 99.95%, nhật ký kiểm toán Quyết toán thuế TNCN & kiến trúc sư đồng hành',
    ],
    featuresEn: [
      'Everything in Growth Suite + multi-entity legal structures & RBAC',
      'Enterprise SSO (Keycloak OAuth 2.0 / OIDC / SAML 2.0)',
      'Open REST API for SAP, MISA, MBBank/VCB Host-to-Host & retail POS',
      '99.95% SLA, immutable PIT finalization audit logs & dedicated architect',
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
 * scannable by Vietnamese banking apps (MBBank, Vietcombank, Techcombank, ACB, MoMo).
 */
export function buildVietQrEmvPayload(params: {
  amountVnd: number;
  memo: string;
  bankBin?: string;
  accountNumber?: string;
}): string {
  const bankBin = params.bankBin ?? MBBANK_VIETQR_CONFIG.bankBin;
  const accountNumber = params.accountNumber ?? MBBANK_VIETQR_CONFIG.accountNumber;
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
