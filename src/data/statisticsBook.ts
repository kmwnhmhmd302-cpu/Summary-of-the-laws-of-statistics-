import type { ChapterData, LawCard } from '../types/study';
import { CHAPTERS_1_TO_3 } from './chapters1to3';
import { CHAPTERS_4_TO_6 } from './chapters4to6';

export const COURSE_META = {
  university: 'جامعة المنوفية — كلية العلوم',
  department: 'قسم الرياضيات وعلوم الحاسب',
  courseTitle: 'الإحصاء (Statistics U133)',
  authors: 'د/ عبد العزيز الشربيني · د/ محمد رزق · أ.د/ نيفين كيلاني',
  term: 'الفصل الدراسي الأول 2026–2027',
};

export const STATISTICS_CHAPTERS: ChapterData[] = [
  ...CHAPTERS_1_TO_3,
  ...CHAPTERS_4_TO_6,
];

export interface IndexedLawItem {
  lawId: string;
  chapterId: string;
  chapterTitle: string;
  law: LawCard;
  embeddingText: string;
}

export const ALL_INDEXED_LAWS: IndexedLawItem[] = STATISTICS_CHAPTERS.flatMap((ch) =>
  ch.laws.map((law) => ({
    lawId: law.id,
    chapterId: ch.id,
    chapterTitle: ch.titleAr,
    law,
    embeddingText: [
      `${ch.titleAr} (${ch.titleEn})`,
      `قانون ${law.number}: ${law.title}`,
      `الصيغة: ${law.masterFormulaLatex}`,
      `الرموز: ${law.symbolsLegend.join(' | ')}`,
      `شروط وفخاخ: ${law.radar.goldenNotes.join(' ')} ${law.radar.traps.join(' ')}`,
      `كلمات مفتاحية: ${law.searchKeywords}`,
    ].join('\n'),
  }))
);
