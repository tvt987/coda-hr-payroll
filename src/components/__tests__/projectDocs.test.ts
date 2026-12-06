import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROJECT_DOCS, parseMarkdownDocument } from '../ProjectDocsDrawer';

const FORBIDDEN_EMOJI_OR_DINGBAT_RE = /[\u2600-\u27BF\u{1F300}-\u{1FAFF}]/gu;
const FORBIDDEN_HTML_INJECTION_RE =
  /<\s*(script|iframe|object|embed|style|svg)\b|javascript\s*:|on(error|load|click|mouseover)\s*=/i;

describe('Wave 18 Project Documentation Dossier & Pure-React Reader', () => {
  it('loads all 4 standalone markdown files non-empty with exact file mapping', () => {
    expect(PROJECT_DOCS).toHaveLength(4);
    expect(PROJECT_DOCS.map((d) => d.filePath)).toEqual([
      'docs/01-project-overview.md',
      'docs/02-user-guide.md',
      'docs/03-tech-architecture.md',
      'docs/04-engineering-skills.md',
    ]);

    for (const doc of PROJECT_DOCS) {
      expect(doc.content.trim().length, doc.filePath).toBeGreaterThan(2000);
      const diskPath = resolve(__dirname, '../../..', doc.filePath);
      const diskContent = readFileSync(diskPath, 'utf-8');
      expect(doc.content).toBe(diskContent);
    }
  });

  it('contains factual domain coverage across all 4 bilingual VI/EN docs', () => {
    const [overview, guide, arch, skills] = PROJECT_DOCS;

    // 01 Overview
    expect(overview.content).toContain('109/2025/QH15');
    expect(overview.content).toContain('293/2025');
    expect(overview.content).toContain('CFO');
    expect(overview.content).toContain('People-Ops Director');
    expect(overview.content).toContain('Compliance Auditor');
    expect(overview.content).toContain('ESOP');
    expect(overview.content).toContain('Global EOR');

    // 02 User Guide
    expect(guide.content).toContain('Cycle Audit');
    expect(guide.content).toContain('Equity Grant');
    expect(guide.content).toContain('Disbursement');
    expect(guide.content).toContain('Board Sign-Off');
    expect(guide.content).toContain('Gross -> Net');
    expect(guide.content).toContain('Net -> Gross');
    expect(guide.content).toContain('Section Cutaway');
    expect(guide.content).toContain('tvt:pause-bg-webgl');

    // 03 Tech Architecture
    expect(arch.content).toContain('react@^19.0.0');
    expect(arch.content).toContain('three@^0.187.0');
    expect(arch.content).toContain('.NET 10');
    expect(arch.content).toContain('0 PointLights');
    expect(arch.content).toContain('SwiftShader');
    expect(arch.content).toContain('fenceSync');
    expect(arch.content).toContain('Content-Security-Policy');
    expect(arch.content).toContain('CWE-1236');

    // 04 Engineering Skills
    expect(skills.content).toContain('Solution Architect');
    expect(skills.content).toContain('golden_vectors.json');
    expect(skills.content).toContain('CRC-16/CCITT-FALSE');
    expect(skills.content).toContain('ClientPerfTelemetryGuard');
  });

  it('enforces zero UI emojis, zero dingbats, and zero raw HTML injection tags in all 4 docs', () => {
    for (const doc of PROJECT_DOCS) {
      const emojiHits = doc.content.match(FORBIDDEN_EMOJI_OR_DINGBAT_RE);
      expect(emojiHits, `Emoji/dingbat found in ${doc.filePath}`).toBeNull();
      expect(
        FORBIDDEN_HTML_INJECTION_RE.test(doc.content),
        `Forbidden HTML/script pattern in ${doc.filePath}`
      ).toBe(false);
    }
  });

  it('enforces zero-XSS DOM sinks and WebGL pause event dispatch in ProjectDocsDrawer.tsx', () => {
    const drawerPath = resolve(__dirname, '../ProjectDocsDrawer.tsx');
    const drawerSrc = readFileSync(drawerPath, 'utf-8');

    expect(drawerSrc).not.toContain('dangerouslySetInnerHTML');
    expect(drawerSrc).not.toContain('.innerHTML');
    expect(drawerSrc).not.toMatch(/\beval\s*\(/);
    expect(drawerSrc).not.toContain('backdrop-blur');
    expect(drawerSrc.match(FORBIDDEN_EMOJI_OR_DINGBAT_RE)).toBeNull();

    expect(drawerSrc).toContain('project-docs-launcher');
    expect(drawerSrc).toContain('project-docs-drawer');
    expect(drawerSrc).toContain('project-docs-tab-');
    expect(drawerSrc).toContain('tvt:pause-bg-webgl');
  });

  it('parses all 4 markdown docs into structured blocks (headings, tables, lists, code) and section outlines', () => {
    for (const doc of PROJECT_DOCS) {
      const parsed = parseMarkdownDocument(doc.content);
      expect(parsed.blocks.length, doc.filePath).toBeGreaterThan(10);
      expect(parsed.sections.length, doc.filePath).toBeGreaterThanOrEqual(4);

      const hasH1 = parsed.blocks.some((b) => b.kind === 'heading' && b.level === 1);
      const hasTable = parsed.blocks.some((b) => b.kind === 'table' && b.rows.length > 0);
      expect(hasH1, `${doc.filePath} missing H1`).toBe(true);
      expect(hasTable, `${doc.filePath} missing GFM table`).toBe(true);
    }

    const parsedArch = parseMarkdownDocument(PROJECT_DOCS[2].content);
    const hasCodeBlock = parsedArch.blocks.some((b) => b.kind === 'code' && b.code.length > 20);
    expect(hasCodeBlock).toBe(true);
  });
});
