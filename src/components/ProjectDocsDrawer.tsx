import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import overviewDoc from '../../docs/01-project-overview.md?raw';
import userGuideDoc from '../../docs/02-user-guide.md?raw';
import techArchitectureDoc from '../../docs/03-tech-architecture.md?raw';
import engineeringSkillsDoc from '../../docs/04-engineering-skills.md?raw';
import type { Lang } from '../i18n/translations';

export interface ProjectDocEntry {
  readonly id: 'overview' | 'guide' | 'architecture' | 'skills';
  readonly index: number;
  readonly code: '01' | '02' | '03' | '04';
  readonly filePath: string;
  readonly tabLabelVi: string;
  readonly tabLabelEn: string;
  readonly subtitleVi: string;
  readonly subtitleEn: string;
  readonly content: string;
}

export const PROJECT_DOCS: readonly ProjectDocEntry[] = [
  {
    id: 'overview',
    index: 0,
    code: '01',
    filePath: 'docs/01-project-overview.md',
    tabLabelVi: '01 Tổng Quan',
    tabLabelEn: '01 Overview',
    subtitleVi: 'Bài toán thực tế, năng lực chủ lực & ROI',
    subtitleEn: 'Domain problem, flagship capabilities & ROI',
    content: overviewDoc,
  },
  {
    id: 'guide',
    index: 1,
    code: '02',
    filePath: 'docs/02-user-guide.md',
    tabLabelVi: '02 Hướng Dẫn',
    tabLabelEn: '02 User Guide',
    subtitleVi: 'Điều khiển 3D, chu kỳ sống 4 pha & 8 phân hệ HRIS',
    subtitleEn: '3D controls, 4-phase living cycle & 8 HRIS modules',
    content: userGuideDoc,
  },
  {
    id: 'architecture',
    index: 2,
    code: '03',
    filePath: 'docs/03-tech-architecture.md',
    tabLabelVi: '03 Công Nghệ',
    tabLabelEn: '03 Tech Stack',
    subtitleVi: 'React 19, Three.js WebGL2 60 FPS, .NET 10 & OWASP CSP',
    subtitleEn: 'React 19, Three.js WebGL2 60 FPS, .NET 10 & OWASP CSP',
    content: techArchitectureDoc,
  },
  {
    id: 'skills',
    index: 3,
    code: '04',
    filePath: 'docs/04-engineering-skills.md',
    tabLabelVi: '04 Kỹ Năng',
    tabLabelEn: '04 Eng Skills',
    subtitleVi: 'Ma trận năng lực Solution Architect & kiểm định tự động',
    subtitleEn: 'Solution Architect competency matrix & verification',
    content: engineeringSkillsDoc,
  },
] as const;

export type MarkdownBlock =
  | { kind: 'heading'; level: 1 | 2 | 3 | 4; text: string; slug: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'blockquote'; lines: string[] }
  | { kind: 'code'; lang: string; code: string }
  | { kind: 'ul'; items: string[] }
  | { kind: 'ol'; items: string[] }
  | { kind: 'table'; headers: string[]; rows: string[][] }
  | { kind: 'hr' };

export interface ParsedMarkdownDocument {
  blocks: MarkdownBlock[];
  sections: ReadonlyArray<{ slug: string; title: string; level: 2 | 3 }>;
}

function makeHeadingSlug(raw: string, ordinal: number): string {
  const ascii = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `doc-sec-${ordinal}-${ascii || 'section'}`;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((cell) => /^:?-{2,}:?$/.test(cell));
}

export function parseMarkdownDocument(rawMarkdown: string): ParsedMarkdownDocument {
  const lines = rawMarkdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  const sections: Array<{ slug: string; title: string; level: 2 | 3 }> = [];
  let i = 0;
  let headingOrdinal = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ kind: 'code', lang, code: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ kind: 'hr' });
      i += 1;
      continue;
    }

    // Headings (# .. ####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4;
      const text = headingMatch[2].trim();
      headingOrdinal += 1;
      const slug = makeHeadingSlug(text, headingOrdinal);
      blocks.push({ kind: 'heading', level, text, slug });
      if (level === 2 || level === 3) {
        const cleanTitle = text
          .replace(/`([^`]+)`/g, '$1')
          .replace(/\*\*([^*]+)\*\*/g, '$1')
          .trim();
        sections.push({ slug, title: cleanTitle, level });
      }
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ kind: 'blockquote', lines: quoteLines });
      continue;
    }

    // GFM Markdown Table
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1])) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length) {
        const rowLine = lines[i].trim();
        if (!rowLine || !rowLine.includes('|')) break;
        rows.push(splitTableRow(rowLine));
        i += 1;
      }
      blocks.push({ kind: 'table', headers, rows });
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const rawLine = lines[i];
        const currTrimmed = rawLine.trim();
        if (/^[-*]\s+/.test(currTrimmed)) {
          items.push(currTrimmed.replace(/^[-*]\s+/, ''));
          i += 1;
        } else if (rawLine.startsWith('  ') && currTrimmed && items.length > 0) {
          items[items.length - 1] = `${items[items.length - 1]} ${currTrimmed}`;
          i += 1;
        } else {
          break;
        }
      }
      blocks.push({ kind: 'ul', items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const rawLine = lines[i];
        const currTrimmed = rawLine.trim();
        if (/^\d+\.\s+/.test(currTrimmed)) {
          items.push(currTrimmed.replace(/^\d+\.\s+/, ''));
          i += 1;
        } else if (
          (rawLine.startsWith('   ') || rawLine.startsWith('  ')) &&
          currTrimmed &&
          items.length > 0
        ) {
          const cleanCont = currTrimmed.replace(/^[-*]\s+/, '— ');
          items[items.length - 1] = `${items[items.length - 1]} ${cleanCont}`;
          i += 1;
        } else {
          break;
        }
      }
      blocks.push({ kind: 'ol', items });
      continue;
    }

    // Paragraph (join contiguous non-structural lines)
    const paraLines: string[] = [trimmed];
    i += 1;
    while (i < lines.length) {
      const nextTrimmed = lines[i].trim();
      if (
        !nextTrimmed ||
        nextTrimmed.startsWith('#') ||
        nextTrimmed.startsWith('```') ||
        nextTrimmed.startsWith('>') ||
        /^[-*]\s+/.test(nextTrimmed) ||
        /^\d+\.\s+/.test(nextTrimmed) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(nextTrimmed) ||
        (nextTrimmed.includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(nextTrimmed);
      i += 1;
    }
    blocks.push({ kind: 'paragraph', text: paraLines.join(' ') });
  }

  return { blocks, sections };
}

function isSafeHref(href: string): boolean {
  const lower = href.trim().toLowerCase();
  return lower.startsWith('https://') || lower.startsWith('http://') || lower.startsWith('#');
}

function renderInlineMarkdown(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenRe =
    /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[([^\]]+)\]\(([^)]+)\))/g;
  let lastIndex = 0;
  let tokenIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${tokenIdx}`;
    tokenIdx += 1;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="font-mono-num rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11.5px] font-semibold text-blue-700 dark:text-blue-300"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key} className="font-bold text-[var(--ink-primary)]">
          {renderInlineMarkdown(token.slice(2, -2), `${key}-b`)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key} className="italic text-[var(--ink-secondary)]">
          {token.slice(1, -1)}
        </em>
      );
    } else if (match[2] !== undefined && match[3] !== undefined) {
      const label = match[2];
      const href = match[3].trim();
      if (isSafeHref(href)) {
        const isExternal = href.startsWith('http://') || href.startsWith('https://');
        nodes.push(
          <a
            key={key}
            href={href}
            target={isExternal ? '_blank' : undefined}
            rel={isExternal ? 'noopener noreferrer' : undefined}
            className="font-semibold text-blue-700 underline decoration-blue-700/40 underline-offset-2 hover:decoration-blue-700 dark:text-blue-400"
          >
            {label}
          </a>
        );
      } else {
        nodes.push(
          <span key={key} className="font-semibold text-[var(--ink-primary)]">
            {label}
          </span>
        );
      }
    }

    lastIndex = tokenRe.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

export interface ProjectDocsDrawerProps {
  lang: Lang;
  open?: boolean;
  onOpenChange?: (nextOpen: boolean) => void;
  hideLauncher?: boolean;
}

export default function ProjectDocsDrawer({
  lang,
  open,
  onOpenChange,
  hideLauncher = false,
}: ProjectDocsDrawerProps) {
  const [internalOpen, setInternalOpen] = useState<boolean>(false);
  const isControlled = typeof open === 'boolean';
  const isOpen = isControlled ? open : internalOpen;
  const setIsOpen = (next: boolean) => {
    if (!isControlled) {
      setInternalOpen(next);
    }
    onOpenChange?.(next);
  };
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);
  const hasInteractedRef = useRef<boolean>(false);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  const isVi = lang === 'vi';
  const activeDoc = PROJECT_DOCS[activeIndex] ?? PROJECT_DOCS[0];

  const parsedDoc = useMemo(
    () => parseMarkdownDocument(activeDoc.content),
    [activeDoc.content]
  );

  // Dispatch tvt:pause-bg-webgl whenever drawer opens or closes (0% background GPU while reading)
  useEffect(() => {
    if (isOpen) {
      hasInteractedRef.current = true;
      window.dispatchEvent(
        new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: true } })
      );
    } else if (hasInteractedRef.current) {
      window.dispatchEvent(
        new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: false } })
      );
    }
  }, [isOpen]);

  // Ensure background WebGL resumes if component unmounts while open
  useEffect(() => {
    return () => {
      if (hasInteractedRef.current) {
        window.dispatchEvent(
          new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: false } })
        );
      }
    };
  }, []);

  // Escape key & body scroll lock while drawer is open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  // Reset article scroll & copied state when switching tabs
  useEffect(() => {
    setCopied(false);
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [activeIndex, isOpen]);

  const handleCopyMarkdown = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(activeDoc.content);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Clipboard API unavailable in restricted headless contexts
    }
  };

  const handleJumpToSection = (slug: string) => {
    const container = scrollBodyRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(`#${CSS.escape(slug)}`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const drawerPortal =
    isOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="no-print fixed inset-0 z-[70] flex items-center justify-end bg-slate-950/65 p-2 sm:p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setIsOpen(false);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={
                isVi
                  ? 'Hồ sơ Tài Liệu & Kiến Trúc CodaHR Enterprise'
                  : 'CodaHR Enterprise Documentation & Engineering Dossier'
              }
              data-testid="project-docs-drawer"
              className="flex h-[min(94vh,860px)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xl"
            >
              {/* Top Dossier Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 sm:px-5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-blue-700 px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold tracking-wide text-white uppercase">
                      CODAHR DOSSIER
                    </span>
                    <span className="font-mono-num text-[11px] font-bold text-[var(--ink-secondary)]">
                      {activeDoc.filePath}
                    </span>
                    <span className="hidden items-center gap-1 rounded-full border border-emerald-600/35 bg-emerald-600/10 px-2 py-0.5 font-mono-num text-[10px] font-bold text-emerald-700 sm:inline-flex dark:text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      {isVi ? 'WebGL Tạm Dừng (0% GPU)' : 'WebGL Paused (0% GPU)'}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs font-medium text-[var(--ink-secondary)]">
                    {isVi ? activeDoc.subtitleVi : activeDoc.subtitleEn}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="project-docs-copy-btn"
                    onClick={handleCopyMarkdown}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                      copied
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-blue-600'
                    }`}
                  >
                    {copied ? (
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      >
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                    ) : (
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
                        <rect width="14" height="14" x="8" y="8" rx="2" />
                        <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                      </svg>
                    )}
                    <span>
                      {copied
                        ? isVi
                          ? 'Đã Chép'
                          : 'Copied'
                        : isVi
                          ? 'Chép Markdown'
                          : 'Copy Markdown'}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="project-docs-close-btn"
                    onClick={() => setIsOpen(false)}
                    aria-label={isVi ? 'Đóng tài liệu dự án' : 'Close project documentation'}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] transition hover:border-blue-600 hover:text-[var(--ink-primary)]"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-4 w-4"
                      aria-hidden="true"
                    >
                      <path d="M18 6 6 18" />
                      <path d="m6 6 12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* 4 Standalone Document Tabs */}
              <div
                role="tablist"
                aria-label={isVi ? 'Danh mục 4 tài liệu dự án' : 'Project documentation sections'}
                className="thin-scroll flex items-center gap-1.5 overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 sm:px-5"
              >
                {PROJECT_DOCS.map((doc) => {
                  const selected = doc.index === activeIndex;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      data-testid={`project-docs-tab-${doc.index}`}
                      onClick={() => setActiveIndex(doc.index)}
                      className={`shrink-0 cursor-pointer whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-extrabold transition ${
                        selected
                          ? 'border-blue-700 bg-blue-700 text-white shadow-2xs'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:border-blue-500 hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {isVi ? doc.tabLabelVi : doc.tabLabelEn}
                    </button>
                  );
                })}
              </div>

              {/* Main Reader Split: Quick Section Outline + Pure-React Markdown Body */}
              <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
                {/* Desktop Quick Section Jump Rail */}
                {parsedDoc.sections.length > 0 && (
                  <aside
                    aria-label={isVi ? 'Mục lục nhanh' : 'Quick section jump'}
                    className="thin-scroll scroll-contain hidden w-60 shrink-0 overflow-y-auto border-r border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 p-3.5 lg:block"
                  >
                    <div className="font-mono-num mb-2 text-[10px] font-extrabold tracking-wider text-[var(--ink-muted)] uppercase">
                      {isVi ? 'Mục Lục Nhanh' : 'Quick Section Jump'}
                    </div>
                    <nav className="space-y-1">
                      {parsedDoc.sections.map((sec) => (
                        <button
                          key={sec.slug}
                          type="button"
                          onClick={() => handleJumpToSection(sec.slug)}
                          className={`block w-full cursor-pointer rounded-md px-2 py-1.5 text-left text-[11.5px] leading-snug transition hover:bg-[var(--bg-surface)] hover:text-blue-700 dark:hover:text-blue-300 ${
                            sec.level === 3
                              ? 'pl-4 font-medium text-[var(--ink-muted)]'
                              : 'font-semibold text-[var(--ink-secondary)]'
                          }`}
                        >
                          {sec.title}
                        </button>
                      ))}
                    </nav>
                  </aside>
                )}

                {/* Scrollable Markdown Article Canvas */}
                <div
                  ref={scrollBodyRef}
                  className="thin-scroll scroll-contain min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5"
                >
                  {/* Mobile Compact Jump Chips */}
                  {parsedDoc.sections.length > 0 && (
                    <div className="thin-scroll mb-4 flex gap-1.5 overflow-x-auto pb-1 lg:hidden">
                      {parsedDoc.sections
                        .filter((s) => s.level === 2)
                        .map((sec) => (
                          <button
                            key={sec.slug}
                            type="button"
                            onClick={() => handleJumpToSection(sec.slug)}
                            className="shrink-0 cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[10.5px] font-bold text-[var(--ink-secondary)]"
                          >
                            {sec.title}
                          </button>
                        ))}
                    </div>
                  )}

                  <article className="mx-auto max-w-3xl space-y-3.5 text-[13.5px] leading-relaxed text-[var(--ink-secondary)]">
                    {parsedDoc.blocks.map((block, idx) => {
                      const bKey = `${activeDoc.id}-b-${idx}`;
                      switch (block.kind) {
                        case 'heading': {
                          if (block.level === 1) {
                            return (
                              <h1
                                key={bKey}
                                id={block.slug}
                                className="border-b border-[var(--border-subtle)] pb-2 text-xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-2xl"
                              >
                                {renderInlineMarkdown(block.text, bKey)}
                              </h1>
                            );
                          }
                          if (block.level === 2) {
                            return (
                              <h2
                                key={bKey}
                                id={block.slug}
                                className="scroll-mt-3 pt-3 text-base font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-lg"
                              >
                                {renderInlineMarkdown(block.text, bKey)}
                              </h2>
                            );
                          }
                          if (block.level === 3) {
                            return (
                              <h3
                                key={bKey}
                                id={block.slug}
                                className="scroll-mt-3 pt-1.5 text-sm font-extrabold text-blue-700 dark:text-blue-400"
                              >
                                {renderInlineMarkdown(block.text, bKey)}
                              </h3>
                            );
                          }
                          return (
                            <h4
                              key={bKey}
                              id={block.slug}
                              className="scroll-mt-3 text-xs font-extrabold tracking-wide text-[var(--ink-primary)] uppercase"
                            >
                              {renderInlineMarkdown(block.text, bKey)}
                            </h4>
                          );
                        }

                        case 'paragraph':
                          return (
                            <p key={bKey} className="leading-relaxed">
                              {renderInlineMarkdown(block.text, bKey)}
                            </p>
                          );

                        case 'blockquote':
                          return (
                            <blockquote
                              key={bKey}
                              className="space-y-1.5 rounded-r-xl border-l-4 border-blue-700 bg-[var(--bg-elevated)] px-4 py-3 text-[13px] leading-relaxed text-[var(--ink-primary)]"
                            >
                              {block.lines.map((line, lIdx) =>
                                line ? (
                                  <p key={`${bKey}-q-${lIdx}`}>
                                    {renderInlineMarkdown(line, `${bKey}-q-${lIdx}`)}
                                  </p>
                                ) : null
                              )}
                            </blockquote>
                          );

                        case 'hr':
                          return (
                            <hr
                              key={bKey}
                              className="my-3 border-t border-[var(--border-subtle)]"
                            />
                          );

                        case 'code':
                          return (
                            <div
                              key={bKey}
                              className="overflow-hidden rounded-xl border border-[var(--border-strong)] bg-slate-950 text-slate-100"
                            >
                              {block.lang && (
                                <div className="border-b border-slate-800 bg-slate-900 px-3 py-1 font-mono-num text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                  {block.lang}
                                </div>
                              )}
                              <pre className="thin-scroll overflow-x-auto p-3.5 font-mono-num text-[11.5px] leading-relaxed text-emerald-300">
                                <code>{block.code}</code>
                              </pre>
                            </div>
                          );

                        case 'ul':
                          return (
                            <ul
                              key={bKey}
                              className="list-disc space-y-1.5 pl-5 marker:text-blue-600 dark:marker:text-blue-400"
                            >
                              {block.items.map((item, itemIdx) => (
                                <li key={`${bKey}-li-${itemIdx}`} className="leading-relaxed">
                                  {renderInlineMarkdown(item, `${bKey}-li-${itemIdx}`)}
                                </li>
                              ))}
                            </ul>
                          );

                        case 'ol':
                          return (
                            <ol
                              key={bKey}
                              className="list-decimal space-y-2 pl-5 marker:font-mono-num marker:font-bold marker:text-blue-700 dark:marker:text-blue-400"
                            >
                              {block.items.map((item, itemIdx) => (
                                <li key={`${bKey}-oi-${itemIdx}`} className="leading-relaxed">
                                  {renderInlineMarkdown(item, `${bKey}-oi-${itemIdx}`)}
                                </li>
                              ))}
                            </ol>
                          );

                        case 'table':
                          return (
                            <div
                              key={bKey}
                              className="thin-scroll overflow-x-auto rounded-xl border border-[var(--border-subtle)]"
                            >
                              <table className="w-full min-w-[500px] border-collapse text-left text-xs">
                                <thead className="bg-[var(--bg-elevated)] text-[var(--ink-primary)]">
                                  <tr>
                                    {block.headers.map((head, hIdx) => (
                                      <th
                                        key={`${bKey}-th-${hIdx}`}
                                        className="border-b border-[var(--border-subtle)] px-3 py-2 font-extrabold"
                                      >
                                        {renderInlineMarkdown(head, `${bKey}-th-${hIdx}`)}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[var(--border-subtle)]">
                                  {block.rows.map((row, rIdx) => (
                                    <tr
                                      key={`${bKey}-tr-${rIdx}`}
                                      className={
                                        rIdx % 2 === 1
                                          ? 'bg-[var(--bg-elevated)]/40'
                                          : 'bg-[var(--bg-surface)]'
                                      }
                                    >
                                      {block.headers.map((_, cIdx) => (
                                        <td
                                          key={`${bKey}-td-${rIdx}-${cIdx}`}
                                          className="px-3 py-2 align-top leading-snug"
                                        >
                                          {renderInlineMarkdown(
                                            row[cIdx] ?? '',
                                            `${bKey}-td-${rIdx}-${cIdx}`
                                          )}
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          );
                      }
                    })}
                  </article>
                </div>
              </div>

              {/* Crisp Footer Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 px-4 py-2 text-[11px] text-[var(--ink-muted)] sm:px-5">
                <span className="font-mono-num">
                  CodaHR Enterprise v6.0 · {activeDoc.code}/04
                </span>
                <span>
                  {isVi
                    ? 'Nhấn Esc hoặc vùng nền tối để đóng · Render thuần React JSX (0 XSS)'
                    : 'Press Esc or backdrop to close · Pure React JSX Renderer (0 XSS)'}
                </span>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      {!hideLauncher && (
        <button
          type="button"
          data-testid="project-docs-launcher"
          aria-expanded={isOpen}
          aria-label={isVi ? 'Mở Tài Liệu & Công Nghệ Dự Án' : 'Open Project Docs & Tech Dossier'}
          onClick={() => setIsOpen(true)}
          className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-blue-600/40 bg-blue-600/10 px-2 text-[10.5px] font-extrabold text-blue-700 transition hover:border-blue-700 hover:bg-blue-700 hover:text-white sm:gap-1.5 sm:px-2.5 sm:text-[11px] dark:border-blue-400/40 dark:bg-blue-500/15 dark:text-blue-300 dark:hover:bg-blue-600 dark:hover:text-white"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-3.5 w-3.5 shrink-0"
            aria-hidden="true"
          >
            <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
            <path d="M8 7h8" />
            <path d="M8 11h6" />
          </svg>
          <span className="sm:hidden">Docs</span>
          <span className="hidden sm:inline">{isVi ? 'Tài Liệu' : 'Docs & Tech'}</span>
        </button>
      )}
      {drawerPortal}
    </>
  );
}
