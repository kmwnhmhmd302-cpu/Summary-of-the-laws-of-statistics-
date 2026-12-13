import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cosineSimilarity,
  normalizeShortcutUrl,
  validateShortcutInput,
  upsertShortcut,
  deleteShortcutById,
  computeStudyProgress,
  normalizeRubricScore,
  buildLawStudyPrompt,
} from './studyLogic';
import type { ChapterData, CustomShortcut, LawCard } from '../types/study';

test('cosineSimilarity computes exact similarity for identical, orthogonal, and opposite vectors', () => {
  assert.ok(Math.abs(cosineSimilarity([1, 2, 3], [1, 2, 3]) - 1) < 1e-9);
  assert.ok(Math.abs(cosineSimilarity([1, 0], [0, 1])) < 1e-9);
  assert.ok(Math.abs(cosineSimilarity([1, 0], [-1, 0]) + 1) < 1e-9);
  assert.equal(cosineSimilarity([], []), 0);
  assert.equal(cosineSimilarity([1, 2], [1]), 0);
});

test('normalizeShortcutUrl validates and normalizes URLs safely', () => {
  const httpsRes = normalizeShortcutUrl('https://gemini.google.com/app');
  assert.equal(httpsRes.valid, true);
  assert.equal(httpsRes.normalized, 'https://gemini.google.com/app');

  const bareDomain = normalizeShortcutUrl('notebooklm.google.com');
  assert.equal(bareDomain.valid, true);
  assert.equal(bareDomain.normalized, 'https://notebooklm.google.com/');

  const localAsset = normalizeShortcutUrl('/assets/book.pdf');
  assert.equal(localAsset.valid, true);
  assert.equal(localAsset.normalized, '/assets/book.pdf');

  const emptyRes = normalizeShortcutUrl('   ');
  assert.equal(emptyRes.valid, false);

  const badProtocol = normalizeShortcutUrl('javascript:alert(1)');
  assert.equal(badProtocol.valid, false);
});

test('validateShortcutInput requires non-empty title and valid URL', () => {
  assert.equal(validateShortcutInput({ title: '', url: 'https://slides.new' }).valid, false);
  assert.equal(validateShortcutInput({ title: 'اختصار', url: '' }).valid, false);
  const ok = validateShortcutInput({ title: 'ملخص الباب 1', url: 'slides.new' });
  assert.equal(ok.valid, true);
  assert.equal(ok.normalizedUrl, 'https://slides.new/');
});

test('upsertShortcut and deleteShortcutById update list immutably', () => {
  const initial: CustomShortcut[] = [
    { id: '1', title: 'أول', url: 'https://example.com', category: 'study' },
  ];
  const added = upsertShortcut(initial, {
    id: '2',
    title: 'ثاني',
    url: 'https://gemini.google.com',
    category: 'gemini',
  });
  assert.equal(added.length, 2);
  assert.equal(added[0].id, '2');

  const updated = upsertShortcut(added, {
    id: '1',
    title: 'أول محدث',
    url: 'https://example.org',
    category: 'pdf',
  });
  assert.equal(updated.length, 2);
  assert.equal(updated.find((s) => s.id === '1')?.title, 'أول محدث');

  const removed = deleteShortcutById(updated, '2');
  assert.equal(removed.length, 1);
  assert.equal(removed[0].id, '1');
});

test('computeStudyProgress computes overall and per-chapter percentages', () => {
  const mockLaw = (id: string): LawCard => ({
    id,
    number: '1.1',
    title: 'قانون',
    chapterId: 'ch1',
    pageRef: 'ص 1',
    masterFormulaLatex: 'x=1',
    symbolsLegend: [],
    isolationTable: [],
    drill: { question: '', givens: [], steps: [], finalAnswer: '' },
    radar: { goldenNotes: [], traps: [], crossLawLinks: [] },
    quickTrueFalse: { id: 'tf', statement: '', answer: true, reason: '' },
    quickMcq: { id: 'mcq', question: '', options: [], correctIndex: 0, reason: '' },
    searchKeywords: '',
  });

  const chapters: ChapterData[] = [
    {
      id: 'ch1',
      number: 1,
      titleAr: 'الباب الأول',
      titleEn: 'Ch1',
      pageRange: '1-10',
      summary: '',
      laws: [mockLaw('l1'), mockLaw('l2')],
      cheatSheet: [],
      examBankTrueFalse: [],
      examBankMcq: [],
    },
    {
      id: 'ch2',
      number: 2,
      titleAr: 'الباب الثاني',
      titleEn: 'Ch2',
      pageRange: '11-20',
      summary: '',
      laws: [mockLaw('l3'), mockLaw('l4')],
      cheatSheet: [],
      examBankTrueFalse: [],
      examBankMcq: [],
    },
  ];

  const progress = computeStudyProgress(chapters, ['l1', 'l3', 'l4']);
  assert.equal(progress.totalLaws, 4);
  assert.equal(progress.studiedCount, 3);
  assert.equal(progress.percent, 75);
  assert.equal(progress.byChapter.ch1.percent, 50);
  assert.equal(progress.byChapter.ch2.percent, 100);
});

test('normalizeRubricScore scales 0-based rubric scores to 0..100 cleanly', () => {
  assert.equal(normalizeRubricScore(0, 4), 0);
  assert.equal(normalizeRubricScore(1.5, 4), 50);
  assert.equal(normalizeRubricScore(3, 4), 100);
  assert.equal(normalizeRubricScore(5, 4), 100);
  assert.equal(normalizeRubricScore(-1, 4), 0);
});

test('buildLawStudyPrompt includes chapter title, law number, and formula', () => {
  const law: LawCard = {
    id: 'ch1-l1',
    number: '1.1',
    title: 'المدى وطول الفئة',
    chapterId: 'ch1',
    pageRef: 'ص 18',
    masterFormulaLatex: 'L = R / k',
    symbolsLegend: [],
    isolationTable: [],
    drill: { question: '', givens: [], steps: [], finalAnswer: '' },
    radar: { goldenNotes: [], traps: [], crossLawLinks: [] },
    quickTrueFalse: { id: 'tf', statement: '', answer: true, reason: '' },
    quickMcq: { id: 'mcq', question: '', options: [], correctIndex: 0, reason: '' },
    searchKeywords: '',
  };
  const prompt = buildLawStudyPrompt(law, 'عرض البيانات');
  assert.ok(prompt.includes('عرض البيانات'));
  assert.ok(prompt.includes('1.1'));
  assert.ok(prompt.includes('L = R / k'));
});
