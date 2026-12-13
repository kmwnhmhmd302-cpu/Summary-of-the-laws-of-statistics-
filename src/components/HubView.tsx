import { useState, type FormEvent } from 'react';
import {
  Sparkles,
  BookOpen,
  Presentation,
  Plus,
  ExternalLink,
  Copy,
  Trash2,
  Pencil,
  X,
  FileText,
  Bookmark,
  ArrowUpLeft,
  Eraser,
  BookMarked,
  Check,
} from 'lucide-react';
import type { ChapterData, CustomShortcut } from '../types/study';
import { validateShortcutInput } from '../utils/studyLogic';

interface HubViewProps {
  stagedPrompt: string;
  onStagedPromptChange: (val: string) => void;
  shortcuts: CustomShortcut[];
  onSaveShortcut: (item: CustomShortcut) => void;
  onDeleteShortcut: (id: string) => void;
  onCopyAndNotify: (textToCopy?: string) => Promise<void>;
  chapters: ChapterData[];
  progressByChapter: Record<string, { studied: number; total: number; percent: number }>;
  overallProgress: { studiedCount: number; totalLaws: number; percent: number };
  onOpenChapter: (chapterId: string) => void;
  onOpenAiTools: () => void;
}

const QUICK_PROMPTS = [
  {
    label: 'مقارنة النزعة المركزية والتشتت',
    text: 'أدرس مقرر الإحصاء الجامعي U133. قدّم مقارنة مركزة بين الوسط والوسيط والمنوال والتباين والانحراف المعياري مع أشهر فخاخ الصح والغلط في الامتحانات.',
  },
  {
    label: 'شرح الارتباط والانحدار بمثال',
    text: 'اشرح العلاقة بين معامل ارتباط بيرسون r وميل خط الانحدار b ومعامل التحديد R² مع مسألة امتحانية محلولة خطوة بخطوة.',
  },
  {
    label: 'التوزيعات الاحتمالية (الباب 6)',
    text: 'كيف أميّز سريعاً في الامتحان بين مسائل ذو الحدين وبواسون والتوزيع الطبيعي القياسي Z؟ أعطني جدول مقارنة ومثالاً تطبيقياً لكل توزيع.',
  },
  {
    label: 'تجهيز شرائح مراجعة سريعة',
    text: 'نظّم أهم قوانين الإحصاء U133 في هيكل 8 شرائح مراجعة ليلة الامتحان بحيث تحتوي كل شريحة على القانون الأم وأهم فخ امتحاني.',
  },
];

const CATEGORY_LABELS: Record<CustomShortcut['category'], string> = {
  gemini: 'جيميني',
  notebook: 'نوت بوك',
  slides: 'سلايدز',
  pdf: 'ملف PDF',
  study: 'مذاكرة',
};

export function HubView({
  stagedPrompt,
  onStagedPromptChange,
  shortcuts,
  onSaveShortcut,
  onDeleteShortcut,
  onCopyAndNotify,
  chapters,
  progressByChapter,
  overallProgress,
  onOpenChapter,
  onOpenAiTools,
}: HubViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titleInput, setTitleInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [categoryInput, setCategoryInput] = useState<CustomShortcut['category']>('study');
  const [templateInput, setTemplateInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedOnly, setCopiedOnly] = useState(false);

  const openAddModal = () => {
    setEditingId(null);
    setTitleInput('');
    setUrlInput('');
    setCategoryInput('study');
    setTemplateInput('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (shortcut: CustomShortcut) => {
    setEditingId(shortcut.id);
    setTitleInput(shortcut.title);
    setUrlInput(shortcut.url);
    setCategoryInput(shortcut.category);
    setTemplateInput(shortcut.promptTemplate ?? '');
    setFormError(null);
    setModalOpen(true);
  };

  const handleShortcutSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validation = validateShortcutInput({ title: titleInput, url: urlInput });
    if (!validation.valid) {
      setFormError(validation.error ?? 'يرجى التحقق من المدخلات.');
      return;
    }

    const nextItem: CustomShortcut = {
      id: editingId ?? `sc-${Date.now()}`,
      title: titleInput.trim(),
      url: validation.normalizedUrl,
      category: categoryInput,
      promptTemplate: templateInput.trim() || undefined,
    };
    onSaveShortcut(nextItem);
    setModalOpen(false);
    setFormError(null);
  };

  const handleHeroLaunch = () => {
    if (stagedPrompt.trim()) {
      void onCopyAndNotify(stagedPrompt.trim());
    }
  };

  const handleShortcutLaunch = (shortcut: CustomShortcut) => {
    const textToCopy = stagedPrompt.trim() || shortcut.promptTemplate?.trim() || '';
    if (textToCopy) {
      void onCopyAndNotify(textToCopy);
    }
  };

  const handleDirectCopy = async () => {
    if (!stagedPrompt.trim()) return;
    await onCopyAndNotify(stagedPrompt.trim());
    setCopiedOnly(true);
    setTimeout(() => setCopiedOnly(false), 1800);
  };

  return (
    <div className="space-y-10">
      {/* Hero Title + Smart Prompt Staging Area */}
      <section aria-labelledby="hub-staging-heading" className="space-y-5">
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <h1
              id="hub-staging-heading"
              className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl"
            >
              مساحة الإطلاق الذكي والمذاكرة السريعة
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              اكتب سؤالك أو مسألتك مرة واحدة، ثم افتح جيميني أو نوت بوك إل إم أو جوجل سلايدز مع نسخ تلقائي فوري.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">
              الإنجاز في U133: <strong className="text-slate-900 dark:text-slate-100">{overallProgress.studiedCount}/{overallProgress.totalLaws}</strong> قانون ({overallProgress.percent}%)
            </span>
          </div>
        </div>

        {/* Staging Box */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/90 sm:p-5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <label
              htmlFor="smart-prompt-staging"
              className="text-sm font-semibold text-slate-800 dark:text-slate-200"
            >
              منطقة تجهيز الأمر أو السؤال (تُنسخ تلقائياً عند الضغط على أي أداة)
            </label>
            <div className="flex items-center gap-1.5">
              {stagedPrompt.trim() && (
                <>
                  <button
                    type="button"
                    onClick={handleDirectCopy}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    {copiedOnly ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedOnly ? 'تم النسخ' : 'نسخ النص'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onStagedPromptChange('')}
                    aria-label="مسح النص المجهز"
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:text-rose-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-rose-400"
                  >
                    <Eraser className="h-3.5 w-3.5" />
                    <span>مسح</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <textarea
            id="smart-prompt-staging"
            rows={3}
            value={stagedPrompt}
            onChange={(e) => onStagedPromptChange(e.target.value)}
            placeholder="اكتب سؤالك الإحصائي، أو الصق مسألة امتحان هنا... عند الضغط على أي أداة بالأسفل سيُنسخ النص تلقائياً للحافظة وتُفتح الأداة مباشرة."
            className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700/80 dark:bg-slate-950/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:bg-slate-950"
          />

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              قوالب U133 سريعة:
            </span>
            {QUICK_PROMPTS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => onStagedPromptChange(item.text)}
                className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-indigo-400 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-indigo-500/60 dark:hover:bg-indigo-950/50 dark:hover:text-indigo-300"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Three Primary Hero Launch Cards */}
      <section aria-labelledby="hero-launchers-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2
            id="hero-launchers-heading"
            className="text-lg font-bold text-slate-900 dark:text-slate-100"
          >
            أدواتك الأساسية
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {stagedPrompt.trim() ? 'سيتم نسخ النص المجهّز تلقائياً عند الفتح' : 'فتح مباشر في تبويب جديد'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* 1. Gemini */}
          <a
            href="https://gemini.google.com/app"
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleHeroLaunch}
            className="group relative flex min-h-[176px] flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700 p-5 text-white shadow-lg shadow-indigo-950/20 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
          >
            <div className="flex items-start justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
                <Sparkles className="h-6 w-6 text-white" />
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-100 transition group-hover:text-white">
                <span>فتح</span>
                <ArrowUpLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
              </span>
            </div>

            <div className="mt-5">
              <h3 className="text-xl font-bold tracking-tight">جيميني العادي</h3>
              <p className="mt-1 text-sm text-blue-100/95">
                للمحادثات السريعة، البرمجة، وحل المسائل
              </p>
            </div>
          </a>

          {/* 2. NotebookLM */}
          <a
            href="https://notebooklm.google.com/"
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleHeroLaunch}
            className="group relative flex min-h-[176px] flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-700 p-5 text-white shadow-lg shadow-teal-950/20 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
          >
            <div className="flex items-start justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
                <BookOpen className="h-6 w-6 text-white" />
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-100 transition group-hover:text-white">
                <span>فتح</span>
                <ArrowUpLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
              </span>
            </div>

            <div className="mt-5">
              <h3 className="text-xl font-bold tracking-tight">نوت بوك إل إم</h3>
              <p className="mt-1 text-sm text-emerald-50/95">
                لتحليل الملفات، المحاضرات، والملخصات الصوتية
              </p>
            </div>
          </a>

          {/* 3. Google Slides with sibling "+ عرض جديد" quick-action (no nested interactive elements) */}
          <div className="relative flex min-h-[176px] flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br from-amber-500 via-orange-500 to-amber-600 text-white shadow-lg shadow-amber-950/20 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl">
            <a
              href="https://docs.google.com/presentation/"
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleHeroLaunch}
              className="group flex flex-1 flex-col justify-between p-5 pb-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
                  <Presentation className="h-6 w-6 text-white" />
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-50 transition group-hover:text-white">
                  <span>فتح العروض</span>
                  <ArrowUpLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </div>

              <div className="mt-4">
                <h3 className="text-xl font-bold tracking-tight">جوجل سلايدز</h3>
                <p className="mt-1 text-sm text-amber-50/95">
                  لإنشاء العروض التقديمية، الشرائح، وملخصات المراجعة
                </p>
              </div>
            </a>

            <div className="flex items-center justify-between border-t border-white/20 bg-black/10 px-5 py-2.5">
              <span className="text-xs text-amber-50/90">إنشاء سريع بضغطة واحدة</span>
              <a
                href="https://slides.new"
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleHeroLaunch}
                className="inline-flex min-h-[36px] items-center justify-center rounded-lg bg-white px-3.5 py-1.5 text-xs font-bold text-amber-700 shadow-sm transition hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>+ عرض جديد</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Statistics U133 Quick-Jump Chapters Strip */}
      <section aria-labelledby="u133-chapters-strip" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="u133-chapters-strip"
              className="text-lg font-bold text-slate-900 dark:text-slate-100"
            >
              كتيّب ليلة الامتحان — الإحصاء الجامعي U133
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              الأبواب الستة كاملة بالبنية البصرية الموحدة وجداول عزل المجاهيل وبنوك الأسئلة
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAiTools}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
          >
            <Sparkles className="h-4 w-4" />
            <span>افتح المصحح والبحث الدلالي ومحلل الملفات</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {chapters.map((ch) => {
            const prog = progressByChapter[ch.id] ?? { studied: 0, total: ch.laws.length, percent: 0 };
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onOpenChapter(ch.id)}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-right transition hover:border-indigo-400 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:hover:border-indigo-500/60"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                      الباب {ch.number} · {ch.pageRange}
                    </div>
                    <h3 className="mt-1 text-sm font-bold text-slate-900 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-300">
                      {ch.titleAr.replace(/^الباب [^:]+:\s*/, '')}
                    </h3>
                  </div>
                  <BookMarked className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:text-indigo-500" />
                </div>

                <div className="mt-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>{ch.laws.length} بطاقات قوانين</span>
                    <span>
                      تمت مذاكرة {prog.studied}/{prog.total}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-indigo-500 transition-all duration-300"
                      style={{ width: `${prog.percent}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Custom Saved Shortcuts Section */}
      <section aria-labelledby="custom-shortcuts-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="custom-shortcuts-heading"
              className="text-lg font-bold text-slate-900 dark:text-slate-100"
            >
              اختصاراتي المخصصة
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              احفظ روابط دفاتر NotebookLM أو ملفات المراجعة أو الشرائح الخاصة بك للوصول بضغطة واحدة
            </p>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة اختصار</span>
          </button>
        </div>

        {shortcuts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center dark:border-slate-700 dark:bg-slate-900/40">
            <Bookmark className="mx-auto h-7 w-7 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">
              لا توجد اختصارات محفوظة بعد
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              أضف روابط محاضراتك أو دفاتر NotebookLM المفضلة للوصول السريع.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shortcuts.map((sc) => (
              <div
                key={sc.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/80 dark:hover:border-slate-700"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <FileText className="h-3.5 w-3.5 shrink-0" />
                      <span>{CATEGORY_LABELS[sc.category]}</span>
                    </div>
                    <h3 className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                      {sc.title}
                    </h3>
                    {sc.promptTemplate && (
                      <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                        {sc.promptTemplate}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(sc)}
                      aria-label={`تعديل اختصار ${sc.title}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteShortcut(sc.id)}
                      aria-label={`حذف اختصار ${sc.title}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800/80">
                  {sc.promptTemplate ? (
                    <button
                      type="button"
                      onClick={() => onStagedPromptChange(sc.promptTemplate!)}
                      className="min-h-[36px] rounded-lg px-2 py-1 text-xs font-medium text-indigo-600 transition hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/50"
                    >
                      تعبئة الأمر
                    </button>
                  ) : (
                    <span className="truncate text-xs text-slate-400" dir="ltr">
                      {sc.url.startsWith('/') ? 'ملف محلي مرفق' : sc.url.replace(/^https?:\/\//, '')}
                    </span>
                  )}

                  <a
                    href={sc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => handleShortcutLaunch(sc)}
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                  >
                    <span>فتح الرابط</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Add / Edit Shortcut Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="shortcut-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3
                id="shortcut-modal-title"
                className="text-lg font-bold text-slate-900 dark:text-slate-100"
              >
                {editingId ? 'تعديل الاختصار' : 'إضافة اختصار مخصص'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="إغلاق نافذة الاختصار"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleShortcutSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="shortcut-title-input"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  اسم الاختصار
                </label>
                <input
                  id="shortcut-title-input"
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="مثال: دفتر محاضرات الإحصاء"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="shortcut-url-input"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  الرابط (URL)
                </label>
                <input
                  id="shortcut-url-input"
                  type="text"
                  dir="ltr"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://notebooklm.google.com/notebook/..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="shortcut-category-select"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  التصنيف
                </label>
                <select
                  id="shortcut-category-select"
                  value={categoryInput}
                  onChange={(e) => setCategoryInput(e.target.value as CustomShortcut['category'])}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="notebook">نوت بوك إل إم</option>
                  <option value="gemini">جيميني</option>
                  <option value="slides">جوجل سلايدز</option>
                  <option value="pdf">ملف PDF / كتاب</option>
                  <option value="study">مذاكرة عامة</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="shortcut-template-input"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  أمر افتراضي مرفق (اختياري)
                </label>
                <textarea
                  id="shortcut-template-input"
                  rows={2}
                  value={templateInput}
                  onChange={(e) => setTemplateInput(e.target.value)}
                  placeholder="أمر جاهز يُنسخ عند فتح هذا الاختصار إذا كانت خانة التجهيز فارغة..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              {formError && (
                <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[42px] rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
                >
                  {editingId ? 'حفظ التعديلات' : 'حفظ الاختصار'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
