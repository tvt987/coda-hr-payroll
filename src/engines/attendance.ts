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

const STATUS_CYCLE: ShiftStatus[] = ['on_shift', 'remote', 'late', 'leave'];

export function cycleShiftStatus(status: ShiftStatus): ShiftStatus {
  const idx = STATUS_CYCLE.indexOf(status);
  return STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
}
