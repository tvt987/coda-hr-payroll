import type { Lang } from '../i18n/translations';

interface StudioShortcutLegendProps {
  open: boolean;
  lang: Lang;
  onClose: () => void;
}

export function StudioShortcutLegend({
  open,
  lang,
  onClose,
}: StudioShortcutLegendProps) {
  if (!open) return null;

  const items = [
    {
      keys: '1 – 6',
      desc:
        lang === 'vi'
          ? 'Chuyển tab: Lương 3D · Quyết Toán · Bảng Lương · Dải Lương · EOR · ATS'
          : 'Switch tabs: Payroll 3D · PIT · Batch · Bands · Global EOR · ATS',
    },
    {
      keys: 'Space',
      desc:
        lang === 'vi'
          ? 'Tạm dừng / chạy luồng dữ liệu địa cầu 3D & ESOP'
          : 'Play / pause 3D Global Payroll Globe & ESOP streams',
    },
    {
      keys: 'R',
      desc:
        lang === 'vi'
          ? 'Đặt lại góc camera địa cầu 3D về Global Corridors'
          : 'Smoothly reset 3D globe camera to Global Corridors',
    },
    {
      keys: 'L',
      desc:
        lang === 'vi'
          ? 'Chuyển đổi nhanh ngôn ngữ VI / EN'
          : 'Toggle Vietnamese / English interface',
    },
    {
      keys: '? / Esc',
      desc:
        lang === 'vi'
          ? 'Mở hoặc đóng bảng phím tắt Studio'
          : 'Open or close VIP Pro Studio shortcut legend',
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label={lang === 'vi' ? 'Phím tắt CodaHR Studio' : 'CodaHR Studio Keyboard Shortcuts'}
      data-testid="studio-shortcut-legend"
      className="no-print fixed right-4 bottom-4 z-50 w-[min(92vw,380px)] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 p-4 text-[var(--ink-primary)] shadow-2xl backdrop-blur-xl"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
        <div>
          <div className="font-mono-num text-[10px] font-extrabold tracking-[0.14em] uppercase text-blue-700 dark:text-blue-400">
            VIP PRO STUDIO · HOTKEYS
          </div>
          <div className="text-sm font-extrabold">
            {lang === 'vi' ? 'Phím Tắt Không Gian Làm Việc' : 'Workspace Keyboard Shortcuts'}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={lang === 'vi' ? 'Đóng bảng phím tắt' : 'Close keyboard shortcuts'}
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] transition hover:border-blue-500 hover:text-[var(--ink-primary)]"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-3.5 w-3.5"
            aria-hidden="true"
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>
      </div>

      <ul className="mt-3 space-y-2">
        {items.map((item) => (
          <li
            key={item.keys}
            className="flex items-start justify-between gap-3 text-xs leading-snug"
          >
            <kbd className="shrink-0 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-0.5 font-mono-num text-[10px] font-bold text-blue-700 dark:text-blue-300">
              {item.keys}
            </kbd>
            <span className="text-right text-[var(--ink-secondary)]">{item.desc}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
