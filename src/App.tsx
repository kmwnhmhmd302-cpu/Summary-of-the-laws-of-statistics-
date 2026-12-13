import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  BookOpen,
  Cpu,
  Sun,
  Moon,
  CheckCircle2,
  LayoutGrid,
} from 'lucide-react';
import { STATISTICS_CHAPTERS } from './data/statisticsBook';
import type { CustomShortcut, LawCard } from './types/study';
import {
  DEFAULT_SHORTCUTS,
  SHORTCUTS_STORAGE_KEY,
  STUDIED_LAWS_STORAGE_KEY,
  THEME_STORAGE_KEY,
  buildLawStudyPrompt,
  computeStudyProgress,
  deleteShortcutById,
  upsertShortcut,
} from './utils/studyLogic';
import { HubView } from './components/HubView';
import { StudyBookView } from './components/StudyBookView';
import { AiToolsView } from './components/AiToolsView';

type ActiveView = 'hub' | 'study' | 'tools';

function loadStoredShortcuts(): CustomShortcut[] {
  try {
    const raw = window.localStorage.getItem(SHORTCUTS_STORAGE_KEY);
    if (!raw) return DEFAULT_SHORTCUTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as CustomShortcut[];
  } catch {
    // ignore storage errors
  }
  return DEFAULT_SHORTCUTS;
}

function loadStudiedLawIds(): string[] {
  try {
    const raw = window.localStorage.getItem(STUDIED_LAWS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as string[];
  } catch {
    // ignore storage errors
  }
  return [];
}

function loadTheme(): 'dark' | 'light' {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to textarea fallback
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('hub');
  const [theme, setTheme] = useState<'dark' | 'light'>(loadTheme);
  const [stagedPrompt, setStagedPrompt] = useState('');
  const [shortcuts, setShortcuts] = useState<CustomShortcut[]>(loadStoredShortcuts);
  const [studiedLawIds, setStudiedLawIds] = useState<string[]>(loadStudiedLawIds);
  const [activeChapterId, setActiveChapterId] = useState<string>(STATISTICS_CHAPTERS[0].id);
  const [highlightedLawId, setHighlightedLawId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SHORTCUTS_STORAGE_KEY, JSON.stringify(shortcuts));
    } catch {
      // ignore
    }
  }, [shortcuts]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STUDIED_LAWS_STORAGE_KEY, JSON.stringify(studiedLawIds));
    } catch {
      // ignore
    }
  }, [studiedLawIds]);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const handleCopyAndNotify = useCallback(
    async (textToCopy?: string) => {
      const target = (textToCopy ?? stagedPrompt).trim();
      if (!target) return;
      await copyTextWithFallback(target);
      showToast('تم النسخ! الصق النص مباشرة في الصفحة المفتوحة');
    },
    [stagedPrompt, showToast]
  );

  const handleSaveShortcut = useCallback(
    (item: CustomShortcut) => {
      setShortcuts((prev) => upsertShortcut(prev, item));
      showToast('تم حفظ الاختصار بنجاح');
    },
    [showToast]
  );

  const handleDeleteShortcut = useCallback(
    (id: string) => {
      setShortcuts((prev) => deleteShortcutById(prev, id));
      showToast('تم حذف الاختصار');
    },
    [showToast]
  );

  const handleToggleStudied = useCallback((lawId: string) => {
    setStudiedLawIds((prev) =>
      prev.includes(lawId) ? prev.filter((id) => id !== lawId) : [...prev, lawId]
    );
  }, []);

  const handleStageLawPrompt = useCallback(
    (law: LawCard, chapterTitle: string) => {
      const prompt = buildLawStudyPrompt(law, chapterTitle);
      setStagedPrompt(prompt);
      setActiveView('hub');
      showToast('تم تجهيز السؤال في البوابة — اختر الأداة للفتح والنسخ التلقائي');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [showToast]
  );

  const handleOpenChapter = useCallback((chapterId: string) => {
    setActiveChapterId(chapterId);
    setActiveView('study');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleJumpToLaw = useCallback((chapterId: string, lawId: string) => {
    setActiveChapterId(chapterId);
    setHighlightedLawId(lawId);
    setActiveView('study');
  }, []);

  const progress = useMemo(
    () => computeStudyProgress(STATISTICS_CHAPTERS, studiedLawIds),
    [studiedLawIds]
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      {/* Strict 3-Zone Sticky Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/90">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
          {/* Zone 1: Brand */}
          <button
            type="button"
            onClick={() => setActiveView('hub')}
            aria-label="بوابة الذكاء الاصطناعي"
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 rounded-xl p-1 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="hidden text-base font-extrabold tracking-tight text-slate-900 dark:text-slate-50 sm:inline">
              بوابة الذكاء الاصطناعي
            </span>
          </button>

          {/* Zone 2: Primary Navigation (single-line, zero overflow on 390px mobile) */}
          <nav aria-label="التنقل الرئيسي" className="flex items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => setActiveView('hub')}
              aria-current={activeView === 'hub' ? 'page' : undefined}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 transition sm:px-3.5 sm:text-sm ${
                activeView === 'hub'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="h-4 w-4 shrink-0" />
              <span>البوابة</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView('study')}
              aria-current={activeView === 'study' ? 'page' : undefined}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 transition sm:px-3.5 sm:text-sm ${
                activeView === 'study'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
              }`}
            >
              <BookOpen className="h-4 w-4 shrink-0" />
              <span className="sm:hidden">الكتيّب</span>
              <span className="hidden sm:inline">كتيّب الإحصاء</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView('tools')}
              aria-current={activeView === 'tools' ? 'page' : undefined}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 transition sm:px-3.5 sm:text-sm ${
                activeView === 'tools'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
              }`}
            >
              <Cpu className="h-4 w-4 shrink-0" />
              <span className="sm:hidden">الذكاء</span>
              <span className="hidden sm:inline">أدوات الذكاء</span>
            </button>
          </nav>

          {/* Zone 3: Theme Toggle */}
          <button
            type="button"
            onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            aria-label={theme === 'dark' ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-amber-300 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-9">
        {activeView === 'hub' && (
          <HubView
            stagedPrompt={stagedPrompt}
            onStagedPromptChange={setStagedPrompt}
            shortcuts={shortcuts}
            onSaveShortcut={handleSaveShortcut}
            onDeleteShortcut={handleDeleteShortcut}
            onCopyAndNotify={handleCopyAndNotify}
            chapters={STATISTICS_CHAPTERS}
            progressByChapter={progress.byChapter}
            overallProgress={progress}
            onOpenChapter={handleOpenChapter}
            onOpenAiTools={() => setActiveView('tools')}
          />
        )}

        {activeView === 'study' && (
          <StudyBookView
            chapters={STATISTICS_CHAPTERS}
            activeChapterId={activeChapterId}
            onSelectChapter={setActiveChapterId}
            highlightedLawId={highlightedLawId}
            onClearHighlight={() => setHighlightedLawId(null)}
            studiedLawIds={studiedLawIds}
            onToggleStudied={handleToggleStudied}
            overallProgress={progress}
            progressByChapter={progress.byChapter}
            onStagePrompt={handleStageLawPrompt}
          />
        )}

        {activeView === 'tools' && (
          <AiToolsView
            onJumpToLaw={handleJumpToLaw}
            onJumpToChapter={handleOpenChapter}
          />
        )}
      </main>

      {/* Sleek Arabic Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-emerald-500/30 bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-xl dark:bg-slate-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span className="whitespace-nowrap">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
