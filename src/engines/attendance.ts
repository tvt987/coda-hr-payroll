export type ShiftStatus = 'on_shift' | 'remote' | 'late' | 'leave';

export interface ShiftAttendanceRecord {
  id: string;
  empCode: string;
  fullName: string;
  site: string;
  shiftWindow: string;
  checkIn: string;
  status: ShiftStatus;
  otHoursMonth: number;
  grossSalary: number;
}

export const DEFAULT_SHIFT_RECORDS: ShiftAttendanceRecord[] = [
  {
    id: 'sh-01',
    empCode: 'CHR-0101',
    fullName: 'Nguyễn Minh Quân',
    site: 'HCM HQ — District 1',
    shiftWindow: '08:30 – 17:30',
    checkIn: '08:21',
    status: 'on_shift',
    otHoursMonth: 6,
    grossSalary: 88_000_000,
  },
  {
    id: 'sh-02',
    empCode: 'CHR-0104',
    fullName: 'Trần Ngọc Khánh Linh',
    site: 'Remote — Thu Duc City',
    shiftWindow: '09:00 – 18:00',
    checkIn: '08:55',
    status: 'remote',
    otHoursMonth: 4,
    grossSalary: 62_000_000,
  },
  {
    id: 'sh-03',
    empCode: 'CHR-0109',
    fullName: 'Lê Hoàng Đức',
    site: 'Store Hub #042 — Phu Nhuan',
    shiftWindow: '08:00 – 17:00',
    checkIn: '07:49',
    status: 'on_shift',
    otHoursMonth: 10,
    grossSalary: 74_000_000,
  },
  {
    id: 'sh-04',
    empCode: 'CHR-0115',
    fullName: 'Phạm Thảo Vy',
    site: 'HCM HQ — District 1',
    shiftWindow: '09:00 – 18:00',
    checkIn: '09:14',
    status: 'late',
    otHoursMonth: 2,
    grossSalary: 42_000_000,
  },
  {
    id: 'sh-05',
    empCode: 'CHR-0122',
    fullName: 'Võ Quốc Bảo',
    site: 'Remote — Da Nang Hub',
    shiftWindow: '08:30 – 17:30',
    checkIn: '08:28',
    status: 'remote',
    otHoursMonth: 8,
    grossSalary: 54_000_000,
  },
  {
    id: 'sh-06',
    empCode: 'CHR-0128',
    fullName: 'Đặng Phương Anh',
    site: 'HCM HQ — District 1',
    shiftWindow: '08:30 – 17:30',
    checkIn: '08:19',
    status: 'on_shift',
    otHoursMonth: 5,
    grossSalary: 36_000_000,
  },
  {
    id: 'sh-07',
    empCode: 'CHR-0134',
    fullName: 'Bùi Tấn Phát',
    site: 'Retail Cluster — Binh Duong',
    shiftWindow: '07:30 – 16:30',
    checkIn: '07:22',
    status: 'on_shift',
    otHoursMonth: 12,
    grossSalary: 28_500_000,
  },
  {
    id: 'sh-08',
    empCode: 'CHR-0141',
    fullName: 'Huỳnh Gia Hân',
    site: 'Annual Leave (Approved)',
    shiftWindow: '08:30 – 17:30',
    checkIn: '--:--',
    status: 'leave',
    otHoursMonth: 0,
    grossSalary: 22_000_000,
  },
];

export const SHIFTS_STORAGE_KEY = 'codahr_shift_attendance_v2';

const STATUS_CYCLE: ShiftStatus[] = ['on_shift', 'remote', 'late', 'leave'];

export function cycleShiftStatus(status: ShiftStatus): ShiftStatus {
  const idx = STATUS_CYCLE.indexOf(status);
  return STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
}

function isValidShiftStatus(value: unknown): value is ShiftStatus {
  return value === 'on_shift' || value === 'remote' || value === 'late' || value === 'leave';
}

export function loadShiftsFromStorage(): ShiftAttendanceRecord[] {
  if (typeof window === 'undefined') return DEFAULT_SHIFT_RECORDS;
  try {
    const raw = window.localStorage.getItem(SHIFTS_STORAGE_KEY);
    if (!raw) return DEFAULT_SHIFT_RECORDS;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_SHIFT_RECORDS;
    const valid = parsed.filter(
      (item): item is ShiftAttendanceRecord =>
        Boolean(item && typeof item === 'object') &&
        typeof (item as ShiftAttendanceRecord).id === 'string' &&
        typeof (item as ShiftAttendanceRecord).fullName === 'string' &&
        isValidShiftStatus((item as ShiftAttendanceRecord).status)
    );
    return valid.length > 0 ? valid : DEFAULT_SHIFT_RECORDS;
  } catch {
    return DEFAULT_SHIFT_RECORDS;
  }
}

export function saveShiftsToStorage(shifts: ShiftAttendanceRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SHIFTS_STORAGE_KEY, JSON.stringify(shifts));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts
  }
}
