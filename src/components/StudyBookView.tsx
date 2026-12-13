import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  RotateCcw,
  Check,
  X,
  FileDown,
  Map,
  Target,
} from 'lucide-react';
import type { ChapterData, LawCard } from '../types/study';
import { COURSE_META } from '../data/statisticsBook';
import { TEXTBOOK_PDF_URL, filterLawsByText } from '../utils/studyLogic';
import { LawCardView } from './LawCardView';
import { MathFormula, RichMathText } from './MathFormula';

interface StudyBookViewProps {
  chapters: ChapterData[];
  activeChapterId: string;
  onSelectChapter: (chapterId: string) => void;
  highlightedLawId: string | null;
  onClearHighlight: () => void;
  studiedLawIds: string[];
  onToggleStudied: (lawId: string) => void;
  overallProgress: { studiedCount: number; totalLaws: number; percent: number };
  progressByChapter: Record<string, { studied: number; total: number; percent: number }>;
  onStagePrompt: (law: LawCard, chapterTitle: string) => void;
}

const OPTION_LETTERS = ['أ', 'ب', 'ج', 'د'];

export function StudyBookView({
  chapters,
  activeChapterId,
  onSelectChapter,
  highlightedLawId,
  onClearHighlight,
  studiedLawIds,
  onToggleStudied,
  overallProgress,
  progressByChapter,
  onStagePrompt,
}: StudyBookViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [bankTfAnswers, setBankTfAnswers] = useState<Record<string, boolean>>({});
  const [bankMcqAnswers, setBankMcqAnswers] = useState<Record<string, number>>({});

  const activeChapter = useMemo(
    () => chapters.find((ch) => ch.id === activeChapterId) ?? chapters[0],
    [chapters, activeChapterId]
  );

  const studiedSet = useMemo(() => new Set(studiedLawIds), [studiedLawIds]);

  const quickFilterMatches = useMemo(
    () => (searchQuery.trim() ? filterLawsByText(chapters, searchQuery) : []),
    [chapters, searchQuery]
  );

  useEffect(() => {
    if (!highlightedLawId) return;
    const el = document.getElementById(highlightedLawId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    const timer = window.setTimeout(() => {
      onClearHighlight();
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [highlightedLawId, activeChapterId, onClearHighlight]);

  const jumpToLaw = (chapterId: string, lawId: string) => {
    setSearchQuery('');
    onSelectChapter(chapterId);
    window.setTimeout(() => {
      const el = document.getElementById(lawId);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  // Compute active chapter bank score
  const chapterBankStats = useMemo(() => {
    let answered = 0;
    let correct = 0;
    const total = activeChapter.examBankTrueFalse.length + activeChapter.examBankMcq.length;

    for (const q of activeChapter.examBankTrueFalse) {
      if (bankTfAnswers[q.id] !== undefined) {
        answered++;
        if (bankTfAnswers[q.id] === q.answer) correct++;
      }
    }
    for (const q of activeChapter.examBankMcq) {
      if (bankMcqAnswers[q.id] !== undefined) {
        answered++;
        if (bankMcqAnswers[q.id] === q.correctIndex) correct++;
      }
    }
    return { answered, correct, total };
  }, [activeChapter, bankTfAnswers, bankMcqAnswers]);

  const resetChapterBank = () => {
    setBankTfAnswers((prev) => {
      const next = { ...prev };
      for (const q of activeChapter.examBankTrueFalse) delete next[q.id];
      return next;
    });
    setBankMcqAnswers((prev) => {
      const next = { ...prev };
      for (const q of activeChapter.examBankMcq) delete next[q.id];
      return next;
    });
  };

  return (
    <div className="space-y-7">
      {/* Course Header & Progress */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
              {COURSE_META.university} · {COURSE_META.department}
            </div>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-50">
              كتيّب ليلة الامتحان — {COURSE_META.courseTitle}
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {COURSE_META.authors} · {COURSE_META.term}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={TEXTBOOK_PDF_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <FileDown className="h-4 w-4 text-indigo-500" />
              <span>فتح الكتاب الأصلي (PDF)</span>
            </a>

            <div className="min-w-[180px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                <span>التقدم الإجمالي</span>
                <strong className="text-indigo-600 dark:text-indigo-400">
                  {overallProgress.studiedCount}/{overallProgress.totalLaws} ({overallProgress.percent}%)
                </strong>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${overallProgress.percent}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Fast Keyword Filter across all 6 chapters */}
        <div className="relative mt-4">
          <label htmlFor="u133-law-filter" className="sr-only">
            ابحث في قوانين ورموز الكتاب
          </label>
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="u133-law-filter"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث سريعاً عن قانون أو رمز (مثل: التباين، بيرسون، بواسون، Sturges، CV، بايز)..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/90 py-2.5 pr-10 pl-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700/80 dark:bg-slate-950/70 dark:text-slate-100 dark:placeholder:text-slate-500"
          />

          {searchQuery.trim() && (
            <div className="mt-2 rounded-xl border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900">
              {quickFilterMatches.length === 0 ? (
                <p className="p-2 text-xs text-slate-500 dark:text-slate-400">
                  لا توجد بطاقة مطابقة لكلمة «{searchQuery}». جرّب البحث الدلالي الذكي من تبويب «أدوات الذكاء».
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {quickFilterMatches.slice(0, 8).map(({ chapter, law }) => (
                    <li key={law.id}>
                      <button
                        type="button"
                        onClick={() => jumpToLaw(chapter.id, law.id)}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-right text-xs transition hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                      >
                        <div>
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            قانون {law.number}: {law.title}
                          </span>
                          <span className="mr-2 text-slate-500 dark:text-slate-400">
                            · {chapter.titleAr}
                          </span>
                        </div>
                        <span className="shrink-0 font-semibold text-indigo-600 dark:text-indigo-400">
                          انتقال
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Chapter Selector Tabs */}
      <nav aria-label="أبواب كتاب الإحصاء U133" className="overflow-x-auto pb-1">
        <div className="flex min-w-max items-center gap-2">
          {chapters.map((ch) => {
            const isActive = ch.id === activeChapter.id;
            const prog = progressByChapter[ch.id] ?? { studied: 0, total: ch.laws.length, percent: 0 };
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onSelectChapter(ch.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[44px] flex-col items-start justify-center rounded-xl border px-3.5 py-2 text-right transition whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-indigo-500 bg-indigo-600 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:bg-slate-800'
                }`}
              >
                <span className="text-xs font-bold">
                  الباب {ch.number}: {ch.titleAr.replace(/^الباب [^:]+:\s*/, '')}
                </span>
                <span
                  className={`text-[11px] tabular-nums ${
                    isActive ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {prog.studied}/{prog.total} قوانين · {ch.pageRange}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Active Chapter Banner */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/60 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
            {activeChapter.titleAr}
          </h2>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400" dir="ltr">
            {activeChapter.titleEn} · {activeChapter.pageRange}
          </span>
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {activeChapter.summary}
        </p>
      </div>

      {/* Law Cards List */}
      <div className="space-y-6">
        {activeChapter.laws.map((law) => (
          <LawCardView
            key={law.id}
            law={law}
            chapterTitle={activeChapter.titleAr}
            isStudied={studiedSet.has(law.id)}
            isHighlighted={highlightedLawId === law.id}
            onToggleStudied={onToggleStudied}
            onStagePrompt={onStagePrompt}
          />
        ))}
      </div>

      {/* Chapter Wrap-Up 1: One-Page Cheat Sheet */}
      <section
        aria-labelledby="chapter-cheatsheet-heading"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 sm:p-6"
      >
        <div className="flex items-center gap-2">
          <Map className="h-5 w-5 text-indigo-500" />
          <h3
            id="chapter-cheatsheet-heading"
            className="text-lg font-bold text-slate-900 dark:text-slate-50"
          >
            خريطة القوانين المجمّعة (مراجعة الـ 5 دقائق — الباب {activeChapter.number})
          </h3>
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full min-w-[540px] border-collapse text-right text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-200">
                <th className="px-4 py-3">القانون / القاعدة</th>
                <th className="px-4 py-3">الصيغة الأساسية</th>
                <th className="px-4 py-3">أهم ملاحظة امتحانية</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {activeChapter.cheatSheet.map((item, idx) => (
                <tr key={idx} className="bg-white dark:bg-slate-900/50">
                  <td className="px-4 py-3 font-bold text-slate-900 dark:text-slate-100">
                    {item.lawName}
                  </td>
                  <td className="px-4 py-3 text-slate-900 dark:text-slate-100">
                    <MathFormula latex={item.formulaLatex} />
                  </td>
                  <td className="px-4 py-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    <RichMathText text={item.keyNote} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Chapter Wrap-Up 2: Comprehensive Chapter Exam Bank (5 T/F + 5 MCQ) */}
      <section
        aria-labelledby="chapter-exambank-heading"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Target className="h-5 w-5 text-emerald-500" />
            <div>
              <h3
                id="chapter-exambank-heading"
                className="text-lg font-bold text-slate-900 dark:text-slate-50"
              >
                بنك أسئلة الفصل الشامل (الباب {activeChapter.number})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                5 أسئلة صح أم خطأ + 5 أسئلة اختيار من متعدد بمستوى امتحانات كلية العلوم
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-sm font-bold text-slate-800 dark:text-slate-200 tabular-nums">
              الدرجة: {chapterBankStats.correct}/{chapterBankStats.total}
            </span>
            {chapterBankStats.answered > 0 && (
              <button
                type="button"
                onClick={resetChapterBank}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>إعادة المحاولة</span>
              </button>
            )}
          </div>
        </div>

        {/* Part A: 5 True / False */}
        <div className="mt-5 space-y-3">
          <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
            أولاً: أسئلة الصح والغلط (5 أسئلة)
          </h4>
          <div className="space-y-3">
            {activeChapter.examBankTrueFalse.map((q, idx) => {
              const selected = bankTfAnswers[q.id];
              const answered = selected !== undefined;
              const isCorrect = selected === q.answer;

              return (
                <div
                  key={q.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <p className="text-sm font-medium leading-relaxed text-slate-900 dark:text-slate-100">
                    <span className="ml-1.5 font-bold text-indigo-600 dark:text-indigo-400">
                      {idx + 1}.
                    </span>
                    <RichMathText text={q.statement} />
                  </p>
                  <div className="mt-3 flex max-w-xs items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setBankTfAnswers((prev) => ({ ...prev, [q.id]: true }))}
                      className={`min-h-[38px] flex-1 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                        selected === true
                          ? isCorrect
                            ? 'border-emerald-500 bg-emerald-600 text-white'
                            : 'border-rose-500 bg-rose-600 text-white'
                          : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      صح
                    </button>
                    <button
                      type="button"
                      onClick={() => setBankTfAnswers((prev) => ({ ...prev, [q.id]: false }))}
                      className={`min-h-[38px] flex-1 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                        selected === false
                          ? isCorrect
                            ? 'border-emerald-500 bg-emerald-600 text-white'
                            : 'border-rose-500 bg-rose-600 text-white'
                          : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      خطأ
                    </button>
                  </div>
                  {answered && (
                    <div
                      className={`mt-2.5 flex items-start gap-1.5 rounded-lg p-2.5 text-xs leading-relaxed ${
                        isCorrect
                          ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                          : 'bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
                      }`}
                    >
                      {isCorrect ? (
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <X className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      )}
                      <div>
                        <strong>{isCorrect ? 'صحيح — ' : `خطأ (الإجابة: ${q.answer ? 'صح' : 'خطأ'}) — `}</strong>
                        <RichMathText text={q.reason} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Part B: 5 MCQ */}
        <div className="mt-6 space-y-3">
          <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
            ثانياً: أسئلة الاختيار من متعدد (5 أسئلة)
          </h4>
          <div className="space-y-3">
            {activeChapter.examBankMcq.map((q, idx) => {
              const selected = bankMcqAnswers[q.id];
              const answered = selected !== undefined;
              const isCorrect = selected === q.correctIndex;

              return (
                <div
                  key={q.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <p className="text-sm font-medium leading-relaxed text-slate-900 dark:text-slate-100">
                    <span className="ml-1.5 font-bold text-indigo-600 dark:text-indigo-400">
                      {idx + 1}.
                    </span>
                    <RichMathText text={q.question} />
                  </p>
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {q.options.map((opt, optIdx) => {
                      const isRight = optIdx === q.correctIndex;
                      let cls =
                        'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';
                      if (answered && isRight) {
                        cls = 'border-emerald-500 bg-emerald-600 text-white';
                      } else if (answered && selected === optIdx && !isRight) {
                        cls = 'border-rose-500 bg-rose-600 text-white';
                      }

                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() => setBankMcqAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                          className={`min-h-[40px] rounded-lg border px-3 py-2 text-right text-xs font-medium transition ${cls}`}
                        >
                          <span className="ml-1.5 font-bold">({OPTION_LETTERS[optIdx]})</span>
                          <RichMathText text={opt} />
                        </button>
                      );
                    })}
                  </div>
                  {answered && (
                    <div
                      className={`mt-2.5 flex items-start gap-1.5 rounded-lg p-2.5 text-xs leading-relaxed ${
                        isCorrect
                          ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                          : 'bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
                      }`}
                    >
                      {isCorrect ? (
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <X className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      )}
                      <div>
                        <strong>
                          {isCorrect
                            ? 'أحسنت — '
                            : `الإجابة الصحيحة (${OPTION_LETTERS[q.correctIndex]}) — `}
                        </strong>
                        <RichMathText text={q.reason} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
