import { useState, type FormEvent } from 'react';
import {
  Scale,
  Search,
  FileSearch,
  Upload,
  Loader2,
  AlertCircle,
  CheckCircle2,
  XCircle,
  ArrowUpLeft,
  BookOpen,
  Image as ImageIcon,
} from 'lucide-react';
import type {
  DecisionRubricResponse,
  DocAnalysisResponse,
  SemanticSearchResult,
} from '../types/study';
import { MathFormula, RichMathText } from './MathFormula';

interface AiToolsViewProps {
  onJumpToLaw: (chapterId: string, lawId: string) => void;
  onJumpToChapter: (chapterId: string) => void;
}

type ToolSubTab = 'decide' | 'search' | 'docs';

const GRADE_PRESETS = [
  {
    label: 'مثال: حساب تباين العينة',
    question: 'احسب تباين العينة للبيانات التالية: 4, 6, 8, 10, 12 ثم احسب الانحراف المعياري.',
    reference: 'الوسط x̄ = 8، مجموع مربعات الانحرافات = 40، تباين العينة S² = 40 / (5 - 1) = 10، والانحراف المعياري S = √10 ≈ 3.162.',
    sampleAnswer: 'الوسط يساوي (4+6+8+10+12)/5 = 8. مجموع مربعات الفروق = 16+4+0+4+16 = 40. نقسم على n-1 = 4 فيكون تباين العينة S² = 10 والانحراف المعياري جذر 10 ≈ 3.16.',
  },
  {
    label: 'مثال به فخ امتحاني (القسمة على n)',
    question: 'عينة عشوائية من 5 قراءات لها مجموع مربعات الانحرافات عن الوسط يساوي 40، أوجد تباين العينة S².',
    reference: 'تباين العينة يُقسم على n - 1 = 4 فالناتج الصحيح 10 وليس 8.',
    sampleAnswer: 'نقسم 40 على عدد القيم 5 فيكون تباين العينة يساوي 8.',
  },
];

const CLASSIFY_PRESETS = [
  'إذا كان معامل ارتباط بيرسون بين متغيرين يساوي r = 0.85 ومعادلة خط الانحدار هي y = 2 + 1.5x، فما نسبة التباين المفسّر R²؟',
  'في جدول تكراري لفئات درجات الطلاب، أوجد الوسيط والمنوال إذا كانت الفئة الوسيطية 40–50.',
  'مصنع ينتج مصابيح بنسبة معيب 3%، سُحبت عينة من 10 مصابيح، ما احتمال وجود مصباحين معيبين بالضبط؟',
];

const SEARCH_PRESETS = [
  'كيف أقارن بين تشتت مجموعتين بوحدات قياس مختلفة؟',
  'حساب عدد الفئات وطول الفئة في الجدول التكراري',
  'العلاقة بين الوسط والوسيط والمنوال والالتواء',
  'حساب احتمال حدث بشرط وقوع حدث آخر (بايز)',
];

export function AiToolsView({ onJumpToLaw, onJumpToChapter }: AiToolsViewProps) {
  const [activeTab, setActiveTab] = useState<ToolSubTab>('decide');

  // --- Tab 1: Decisions API State ---
  const [decideMode, setDecideMode] = useState<'grade' | 'classify'>('grade');
  const [questionText, setQuestionText] = useState(GRADE_PRESETS[0].question);
  const [referenceAnswer, setReferenceAnswer] = useState(GRADE_PRESETS[0].reference);
  const [studentAnswer, setStudentAnswer] = useState(GRADE_PRESETS[0].sampleAnswer);
  const [problemText, setProblemText] = useState(CLASSIFY_PRESETS[0]);
  const [decideLoading, setDecideLoading] = useState(false);
  const [decideError, setDecideError] = useState<string | null>(null);
  const [decideResult, setDecideResult] = useState<DecisionRubricResponse | null>(null);

  // --- Tab 2: Semantic Search State ---
  const [searchQuery, setSearchQuery] = useState('');
  const [searchImage, setSearchImage] = useState<File | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<SemanticSearchResult[]>([]);

  // --- Tab 3: Document Analyzer State ---
  const [docMode, setDocMode] = useState<'summary' | 'laws' | 'qa'>('summary');
  const [useBundledTextbook, setUseBundledTextbook] = useState(true);
  const [uploadedDoc, setUploadedDoc] = useState<File | null>(null);
  const [docQuestion, setDocQuestion] = useState('');
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [docResult, setDocResult] = useState<DocAnalysisResponse | null>(null);

  const handleDecideSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setDecideError(null);

    if (decideMode === 'grade' && (!questionText.trim() || !studentAnswer.trim())) {
      setDecideError('يرجى إدخال نص السؤال وإجابة الطالب قبل التقييم.');
      return;
    }
    if (decideMode === 'classify' && !problemText.trim()) {
      setDecideError('يرجى كتابة نص المسألة الإحصائية المراد تصنيفها.');
      return;
    }

    setDecideLoading(true);
    try {
      const resp = await fetch('/api/decide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          decideMode === 'grade'
            ? {
                mode: 'grade',
                questionText,
                referenceAnswer,
                studentAnswer,
              }
            : {
                mode: 'classify',
                problemText,
              }
        ),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setDecideError(data.error ?? 'تعذر إتمام التقييم.');
        setDecideResult(null);
      } else {
        setDecideResult(data as DecisionRubricResponse);
      }
    } catch {
      setDecideError('تعذر الاتصال بالخادم لتنفيذ التقييم.');
      setDecideResult(null);
    } finally {
      setDecideLoading(false);
    }
  };

  const handleSearchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSearchError(null);

    if (!searchQuery.trim() && !searchImage) {
      setSearchError('يرجى كتابة وصف المسألة أو إرفاق صورة لسؤال إحصائي.');
      return;
    }

    setSearchLoading(true);
    try {
      const formData = new FormData();
      formData.append('query', searchQuery.trim());
      if (searchImage) {
        formData.append('image', searchImage);
      }
      const resp = await fetch('/api/semantic-search', {
        method: 'POST',
        body: formData,
      });
      const data = await resp.json();
      if (!resp.ok) {
        setSearchError(data.error ?? 'تعذر إتمام البحث الدلالي.');
        setSearchResults([]);
      } else {
        setSearchResults((data.results ?? []) as SemanticSearchResult[]);
      }
    } catch {
      setSearchError('تعذر الاتصال بالخادم لإتمام البحث الدلالي.');
      setSearchResults([]);
    } finally {
      setSearchLoading(false);
    }
  };

  const handleDocSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setDocError(null);

    if (!useBundledTextbook && !uploadedDoc) {
      setDocError('يرجى رفع ملف (PDF / DOCX / XLSX / PPTX) أو تفعيل خيار كتاب الإحصاء المرفق.');
      return;
    }
    if (docMode === 'qa' && !docQuestion.trim()) {
      setDocError('يرجى كتابة سؤالك حول المستند قبل التحليل.');
      return;
    }

    setDocLoading(true);
    try {
      const formData = new FormData();
      formData.append('mode', docMode);
      formData.append('useBundledTextbook', useBundledTextbook ? 'true' : 'false');
      if (docMode === 'qa') {
        formData.append('question', docQuestion.trim());
      }
      if (!useBundledTextbook && uploadedDoc) {
        formData.append('file', uploadedDoc);
      }

      const resp = await fetch('/api/analyze-doc', {
        method: 'POST',
        body: formData,
      });
      const data = await resp.json();
      if (!resp.ok) {
        setDocError(data.error ?? 'تعذر تحليل المستند.');
        setDocResult(null);
      } else {
        setDocResult(data as DocAnalysisResponse);
      }
    } catch {
      setDocError('تعذر الاتصال بالخادم لتحليل المستند.');
      setDocResult(null);
    } finally {
      setDocLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
          أدوات المذاكرة الذكية — الإحصاء U133
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          تقييم فوري لإجابات الامتحان وتصنيف المسائل، بحث دلالي بالنص أو الصورة داخل قوانين الكتاب، وتحليل للملفات والمحاضرات.
        </p>
      </div>

      {/* Sub-Tabs */}
      <div
        role="tablist"
        aria-label="أدوات الذكاء الاصطناعي للمذاكرة"
        className="grid grid-cols-1 gap-2 sm:grid-cols-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'decide'}
          onClick={() => setActiveTab('decide')}
          className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition ${
            activeTab === 'decide'
              ? 'border-indigo-500 bg-indigo-600 text-white shadow-sm'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <Scale className="h-4 w-4 shrink-0" />
          <span>المُصحّح والمصنّف الفوري</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'search'}
          onClick={() => setActiveTab('search')}
          className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition ${
            activeTab === 'search'
              ? 'border-indigo-500 bg-indigo-600 text-white shadow-sm'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <Search className="h-4 w-4 shrink-0" />
          <span>البحث الدلالي في القوانين</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'docs'}
          onClick={() => setActiveTab('docs')}
          className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition ${
            activeTab === 'docs'
              ? 'border-indigo-500 bg-indigo-600 text-white shadow-sm'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <FileSearch className="h-4 w-4 shrink-0" />
          <span>محلل الملفات والكتاب</span>
        </button>
      </div>

      {/* PANEL 1: Decisions API (Sort, Score & Decide) */}
      {activeTab === 'decide' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                تقييم إجابات الامتحان وتصنيف المسائل
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                تقييم معاير بالاحتمالات وفق معايير التصحيح الأكاديمية وفحص الفخاخ الامتحانية.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDecideMode('grade');
                  setDecideResult(null);
                  setDecideError(null);
                }}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  decideMode === 'grade'
                    ? 'bg-slate-900 text-white dark:bg-indigo-600'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                تقييم إجابة طالب
              </button>
              <button
                type="button"
                onClick={() => {
                  setDecideMode('classify');
                  setDecideResult(null);
                  setDecideError(null);
                }}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  decideMode === 'classify'
                    ? 'bg-slate-900 text-white dark:bg-indigo-600'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                تصنيف مسألة إلى بابها
              </button>
            </div>
          </div>

          <form onSubmit={handleDecideSubmit} className="mt-5 space-y-4">
            {decideMode === 'grade' ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400">أمثلة جاهزة:</span>
                  {GRADE_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setQuestionText(preset.question);
                        setReferenceAnswer(preset.reference);
                        setStudentAnswer(preset.sampleAnswer);
                      }}
                      className="min-h-[34px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div>
                  <label htmlFor="decide-question" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    نص سؤال الامتحان
                  </label>
                  <textarea
                    id="decide-question"
                    rows={2}
                    value={questionText}
                    onChange={(e) => setQuestionText(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="decide-reference" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    نموذج الإجابة المرجعي (اختياري)
                  </label>
                  <textarea
                    id="decide-reference"
                    rows={2}
                    value={referenceAnswer}
                    onChange={(e) => setReferenceAnswer(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="decide-student" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    إجابتك للتقييم
                  </label>
                  <textarea
                    id="decide-student"
                    rows={3}
                    value={studentAnswer}
                    onChange={(e) => setStudentAnswer(e.target.value)}
                    placeholder="اكتب خطوات الحل والناتج النهائي هنا..."
                    className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400">جرّب مسألة:</span>
                  {CLASSIFY_PRESETS.map((preset, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setProblemText(preset)}
                      className="min-h-[34px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      مسألة نموذجية {i + 1}
                    </button>
                  ))}
                </div>

                <div>
                  <label htmlFor="decide-problem" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    نص المسألة الإحصائية المراد تصنيفها
                  </label>
                  <textarea
                    id="decide-problem"
                    rows={3}
                    value={problemText}
                    onChange={(e) => setProblemText(e.target.value)}
                    placeholder="الصق مسألة إحصاء لمعرفة الباب المناسب ومستوى الصعوبة وهل تتطلب بيانات مبوبة أو عزل مجهول..."
                    className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={decideLoading}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-500 disabled:opacity-60"
            >
              {decideLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Scale className="h-4 w-4" />}
              <span>
                {decideLoading
                  ? 'جارٍ التقييم المعاير...'
                  : decideMode === 'grade'
                    ? 'قيّم الإجابة الآن'
                    : 'صنّف المسألة الآن'}
              </span>
            </button>
          </form>

          {decideError && (
            <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-sm text-rose-800 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{decideError}</span>
            </div>
          )}

          {decideResult && (
            <div className="mt-6 space-y-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {decideResult.mode === 'grade' ? 'التقدير المرجّح' : 'الباب الأنسب في مقرر U133'}
                  </div>
                  <div className="mt-0.5 text-lg font-bold text-slate-900 dark:text-slate-50">
                    {decideResult.summary.primaryLabel}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-left tabular-nums">
                    <div className="text-xs text-slate-500 dark:text-slate-400">نسبة الثقة</div>
                    <div className="text-base font-bold text-indigo-600 dark:text-indigo-400">
                      {Math.round(decideResult.summary.confidence * 100)}%
                    </div>
                  </div>
                  {decideResult.mode === 'classify' &&
                    decideResult.summary.distribution?.[0]?.id &&
                    decideResult.summary.distribution[0].id !== 'other' && (
                      <button
                        type="button"
                        onClick={() => onJumpToChapter(decideResult.summary.distribution![0].id)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-500"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>افتح الباب</span>
                      </button>
                    )}
                </div>
              </div>

              {decideResult.summary.scoreNormalized !== undefined && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                    <span>
                      {decideResult.mode === 'grade' ? 'مؤشر جودة الإجابة على سلم التقييم' : 'مستوى صعوبة المسألة الامتحانية'}
                    </span>
                    <span>
                      {decideResult.summary.scoreNormalized}% ({decideResult.summary.scoreValue}/{decideResult.summary.scoreMax})
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-indigo-500 transition-all duration-300"
                      style={{ width: `${decideResult.summary.scoreNormalized}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {decideResult.summary.checks.map((chk) => (
                  <div
                    key={chk.key}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {chk.passed ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0 text-rose-500" />
                      )}
                      <span>{chk.label}</span>
                    </div>
                    <span className="shrink-0 text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                      {Math.round(chk.probability * 100)}%
                    </span>
                  </div>
                ))}
              </div>

              {decideResult.summary.distribution && decideResult.summary.distribution.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="text-xs font-bold text-slate-600 dark:text-slate-400">
                    توزيع الاحتمالات المعايرة:
                  </div>
                  <div className="space-y-1.5">
                    {decideResult.summary.distribution.slice(0, 4).map((item) => (
                      <div key={item.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                          <span>{item.label}</span>
                          <span>{Math.round(item.probability * 100)}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-teal-500"
                            style={{ width: `${Math.round(item.probability * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* PANEL 2: Semantic Search (gemini-embedding-2) */}
      {activeTab === 'search' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 sm:p-6">
          <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              البحث الدلالي الذكي داخل قوانين الكتاب (بالنص أو الصورة)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              صف مسألتك بأسلوبك أو ارفع صورة لسؤال إحصائي ليرشدك التطبيق فوراً لأقرب بطاقات القوانين في U133 مرتبة بنسبة التشابه.
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">استعلامات جاهزة:</span>
              {SEARCH_PRESETS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setSearchQuery(q)}
                  className="min-h-[34px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  {q}
                </button>
              ))}
            </div>

            <div>
              <label htmlFor="semantic-query-input" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                وصف المسألة أو المفهوم الإحصائي
              </label>
              <input
                id="semantic-query-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="مثال: لدي متغيران رتبيان وأريد قياس قوة الارتباط بينهما..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-4 py-3 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="semantic-image-input"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                إرفاق صورة لسؤال أو معادلة (اختياري — PNG / JPG / WebP)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label
                  htmlFor="semantic-image-input"
                  className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <ImageIcon className="h-4 w-4 text-indigo-500" />
                  <span>{searchImage ? searchImage.name : 'اختر صورة مسألة'}</span>
                </label>
                <input
                  id="semantic-image-input"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => setSearchImage(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
                {searchImage && (
                  <button
                    type="button"
                    onClick={() => setSearchImage(null)}
                    className="text-xs font-medium text-rose-600 hover:underline dark:text-rose-400"
                  >
                    إزالة الصورة
                  </button>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={searchLoading}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-500 disabled:opacity-60"
            >
              {searchLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              <span>{searchLoading ? 'جارٍ المطابقة الدلالية...' : 'ابحث دلالياً عن القانون المناسب'}</span>
            </button>
          </form>

          {searchError && (
            <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-sm text-rose-800 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{searchError}</span>
            </div>
          )}

          {searchResults.length > 0 && (
            <div className="mt-6 space-y-3">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                أقرب بطاقات القوانين المطابقة لمعنى سؤالك:
              </h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {searchResults.map((res) => (
                  <div
                    key={res.lawId}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                          قانون {res.lawNumber} · {res.chapterTitle}
                        </span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          تطابق {Math.max(0, Math.round(res.similarity * 100))}%
                        </span>
                      </div>
                      <h4 className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                        {res.lawTitle}
                      </h4>
                      <div className="my-2 rounded-lg bg-white px-3 py-2 dark:bg-slate-900">
                        <MathFormula latex={res.formulaLatex} />
                      </div>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        <RichMathText text={res.snippet} />
                      </p>
                    </div>

                    <div className="mt-3 pt-2">
                      <button
                        type="button"
                        onClick={() => onJumpToLaw(res.chapterId, res.lawId)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                      >
                        <span>افتح البطاقة الكاملة</span>
                        <ArrowUpLeft className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* PANEL 3: Analyze Docs & Files (gemini-4-hydrogen) */}
      {activeTab === 'docs' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 sm:p-6">
          <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              محلل الملفات والمحاضرات الجامعية (PDF / Word / Excel / PowerPoint)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              ارفع ملف محاضرتك أو استخدم كتاب الإحصاء U133 المرفق مباشرة لاستخراج القوانين أو التلخيص أو الإجابة عن سؤال موجه من داخل النص.
            </p>
          </div>

          <form onSubmit={handleDocSubmit} className="mt-5 space-y-4">
            {/* Source selection */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setUseBundledTextbook(true)}
                className={`flex min-h-[56px] items-center justify-between rounded-xl border p-3.5 text-right transition ${
                  useBundledTextbook
                    ? 'border-indigo-500 bg-indigo-50/70 text-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200'
                    : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                }`}
              >
                <div>
                  <div className="text-sm font-bold">كتاب الإحصاء U133 المرفق</div>
                  <div className="text-xs opacity-80">تحليل مباشر بدون إعادة رفع</div>
                </div>
                <BookOpen className="h-5 w-5 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setUseBundledTextbook(false)}
                className={`flex min-h-[56px] items-center justify-between rounded-xl border p-3.5 text-right transition ${
                  !useBundledTextbook
                    ? 'border-indigo-500 bg-indigo-50/70 text-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200'
                    : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                }`}
              >
                <div>
                  <div className="text-sm font-bold">رفع ملف محاضرة خاص بك</div>
                  <div className="text-xs opacity-80">PDF, DOCX, XLSX, PPTX, TXT</div>
                </div>
                <Upload className="h-5 w-5 shrink-0" />
              </button>
            </div>

            {!useBundledTextbook && (
              <div>
                <label
                  htmlFor="doc-file-upload"
                  className="flex min-h-[64px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-4 text-center transition hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-950/60"
                >
                  <Upload className="h-5 w-5 text-indigo-500" />
                  <span className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {uploadedDoc ? `الملف المختار: ${uploadedDoc.name}` : 'اضغط لاختيار ملف (PDF / DOCX / XLSX / PPTX / TXT / صورة)'}
                  </span>
                </label>
                <input
                  id="doc-file-upload"
                  type="file"
                  accept=".pdf,.docx,.xlsx,.pptx,.txt,.csv,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => setUploadedDoc(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
              </div>
            )}

            {/* Mode selector */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">نوع التحليل:</span>
              {(
                [
                  { id: 'summary', label: 'تلخيص نقاط ليلة الامتحان' },
                  { id: 'laws', label: 'استخراج بطاقات قوانين منظمة' },
                  { id: 'qa', label: 'سؤال موجه من داخل المستند' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDocMode(m.id)}
                  className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                    docMode === m.id
                      ? 'border-indigo-500 bg-indigo-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {docMode === 'qa' && (
              <div>
                <label htmlFor="doc-qa-input" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  سؤالك حول المستند
                </label>
                <input
                  id="doc-qa-input"
                  type="text"
                  value={docQuestion}
                  onChange={(e) => setDocQuestion(e.target.value)}
                  placeholder="مثال: ما شروط تطبيق توزيع بواسون كما وردت في الباب السادس؟"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-4 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={docLoading}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-500 disabled:opacity-60"
            >
              {docLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSearch className="h-4 w-4" />}
              <span>{docLoading ? 'جارٍ قراءة وتحليل المستند...' : 'ابدأ التحليل الآن'}</span>
            </button>
          </form>

          {docError && (
            <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-sm text-rose-800 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{docError}</span>
            </div>
          )}

          {docResult && (
            <div className="mt-6 space-y-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60 sm:p-5">
              <div className="border-b border-slate-200 pb-2 text-xs font-semibold text-indigo-600 dark:border-slate-800 dark:text-indigo-400">
                المصدر المُحلَّل: {docResult.fileName}
              </div>

              {docResult.keyPoints && docResult.keyPoints.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    أهم نقاط المراجعة المستخلصة:
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                    {docResult.keyPoints.map((pt, i) => (
                      <li key={i}>• <RichMathText text={pt} /></li>
                    ))}
                  </ul>
                </div>
              )}

              {docResult.extractedLaws && docResult.extractedLaws.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    القوانين المستخرجة من المستند:
                  </h3>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {docResult.extractedLaws.map((law, i) => (
                      <div
                        key={i}
                        className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                      >
                        <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {law.title}
                        </h4>
                        <div className="my-2 rounded-lg bg-slate-50 p-2 dark:bg-slate-950">
                          <MathFormula latex={law.formulaLatex} block />
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          <strong>الرموز: </strong>
                          <RichMathText text={law.symbols} />
                        </p>
                        <p className="mt-1.5 text-xs text-rose-700 dark:text-rose-300">
                          <strong>فخ امتحاني: </strong>
                          <RichMathText text={law.examTrap} />
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {docResult.markdown && (
                <div className="whitespace-pre-wrap text-sm leading-7 text-slate-800 dark:text-slate-200">
                  <RichMathText text={docResult.markdown} />
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
