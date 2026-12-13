import type { ChapterData, CustomShortcut, LawCard } from '../types/study';

export const SHORTCUTS_STORAGE_KEY = 'ai_hub_custom_shortcuts_v1';
export const STUDIED_LAWS_STORAGE_KEY = 'u133_studied_laws_v1';
export const THEME_STORAGE_KEY = 'ai_hub_theme_v1';

export const TEXTBOOK_PDF_URL =
  '/assets/aistudio/Statistics_1_U133____________1_7b2cb71fd5c3ba4e359f8647a85e4fe7_2e7bfa96.pdf';

export const DEFAULT_SHORTCUTS: CustomShortcut[] = [
  {
    id: 'sc-u133-pdf',
    title: 'كتاب الإحصاء U133 (PDF)',
    url: TEXTBOOK_PDF_URL,
    category: 'pdf',
    promptTemplate:
      'لخّص أهم القوانين والشروط الامتحانية في الباب الذي أدرسه من مقرر الإحصاء U133.',
  },
  {
    id: 'sc-notebook-stats',
    title: 'دفتر مراجعة الإحصاء — NotebookLM',
    url: 'https://notebooklm.google.com/',
    category: 'notebook',
    promptTemplate:
      'أنشئ مقارنة جدولية سريعة بين مقاييس النزعة المركزية ومقاييس التشتت مع أشهر فخاخ الصح والغلط.',
  },
  {
    id: 'sc-slides-summary',
    title: 'قالب شرائح ليلة الامتحان',
    url: 'https://slides.new',
    category: 'slides',
    promptTemplate:
      'قسّم قوانين الباب الخامس (الارتباط والانحدار) إلى 6 شرائح مراجعة سريعة جاهزة للعرض.',
  },
];

/**
 * Pure cosine similarity between two numeric embedding vectors.
 */
export function cosineSimilarity(vecA: number[], vecB: number[]): number {
  if (!vecA.length || vecA.length !== vecB.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;
  return dot / denom;
}

/**
 * Validate and normalize an external or root-relative URL for custom shortcuts.
 */
export function normalizeShortcutUrl(rawUrl: string): { valid: boolean; normalized: string; error?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, normalized: '', error: 'يرجى إدخال رابط صحيح.' };
  }
  if (trimmed.startsWith('/')) {
    return { valid: true, normalized: trimmed };
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, normalized: '', error: 'يُسمح فقط بروابط http أو https.' };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, normalized: '', error: 'صيغة الرابط غير صالحة، تأكد من كتابته بشكل صحيح.' };
  }
}

/**
 * Validate shortcut input before saving.
 */
export function validateShortcutInput(input: {
  title: string;
  url: string;
}): { valid: boolean; normalizedUrl: string; error?: string } {
  if (!input.title.trim()) {
    return { valid: false, normalizedUrl: '', error: 'يرجى إدخال اسم الاختصار.' };
  }
  const urlCheck = normalizeShortcutUrl(input.url);
  if (!urlCheck.valid) {
    return { valid: false, normalizedUrl: '', error: urlCheck.error };
  }
  return { valid: true, normalizedUrl: urlCheck.normalized };
}

/**
 * Upsert or remove shortcuts cleanly (pure helper).
 */
export function upsertShortcut(
  list: CustomShortcut[],
  item: CustomShortcut
): CustomShortcut[] {
  const exists = list.some((s) => s.id === item.id);
  if (exists) {
    return list.map((s) => (s.id === item.id ? item : s));
  }
  return [item, ...list];
}

export function deleteShortcutById(
  list: CustomShortcut[],
  id: string
): CustomShortcut[] {
  return list.filter((s) => s.id !== id);
}

/**
 * Calculate overall and per-chapter study progress percentages.
 */
export function computeStudyProgress(
  chapters: ChapterData[],
  studiedLawIds: string[]
): {
  totalLaws: number;
  studiedCount: number;
  percent: number;
  byChapter: Record<string, { studied: number; total: number; percent: number }>;
} {
  const studiedSet = new Set(studiedLawIds);
  let totalLaws = 0;
  let studiedCount = 0;
  const byChapter: Record<string, { studied: number; total: number; percent: number }> = {};

  for (const ch of chapters) {
    const total = ch.laws.length;
    const studied = ch.laws.filter((l) => studiedSet.has(l.id)).length;
    totalLaws += total;
    studiedCount += studied;
    byChapter[ch.id] = {
      studied,
      total,
      percent: total === 0 ? 0 : Math.round((studied / total) * 100),
    };
  }

  return {
    totalLaws,
    studiedCount,
    percent: totalLaws === 0 ? 0 : Math.round((studiedCount / totalLaws) * 100),
    byChapter,
  };
}

/**
 * Build a clean Arabic prompt for staging a law card into Gemini / NotebookLM / Slides.
 */
export function buildLawStudyPrompt(law: LawCard, chapterTitle: string): string {
  return [
    `أدرس مقرر الإحصاء الجامعي (U133 — ${chapterTitle})، وتحديداً: بطاقة قانون ${law.number}: ${law.title}.`,
    `الصيغة الأم: ${law.masterFormulaLatex}`,
    `اشرح لي الحدس الرياضي وراء هذا القانون، وأعطني مسألة امتحان جامعي إضافية على عزل أحد مجاهيله مع كشف أشهر الفخاخ في الاختبارات.`,
  ].join('\n');
}

/**
 * Normalize a 0-based rubric expected score to a 0-100 percentage.
 */
export function normalizeRubricScore(score: number, numLevels: number): number {
  if (numLevels <= 1 || !Number.isFinite(score)) return 0;
  const clamped = Math.max(0, Math.min(numLevels - 1, score));
  return Math.round((clamped / (numLevels - 1)) * 100);
}

/**
 * Local fast keyword filter fallback/helper for instant UI filtering inside the study book.
 */
export function filterLawsByText(chapters: ChapterData[], query: string): Array<{ chapter: ChapterData; law: LawCard }> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const results: Array<{ chapter: ChapterData; law: LawCard }> = [];
  for (const ch of chapters) {
    for (const law of ch.laws) {
      const haystack = `${ch.titleAr} ${law.title} ${law.number} ${law.searchKeywords} ${law.symbolsLegend.join(' ')}`.toLowerCase();
      if (haystack.includes(q)) {
        results.push({ chapter: ch, law });
      }
    }
  }
  return results;
}
