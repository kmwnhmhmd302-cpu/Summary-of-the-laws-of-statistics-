import { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Send,
  AlertTriangle,
  ShieldAlert,
  Link2,
  Check,
  X,
} from 'lucide-react';
import type { LawCard } from '../types/study';
import { MathFormula, RichMathText } from './MathFormula';

interface LawCardViewProps {
  law: LawCard;
  chapterTitle: string;
  isStudied: boolean;
  isHighlighted?: boolean;
  onToggleStudied: (lawId: string) => void;
  onStagePrompt: (law: LawCard, chapterTitle: string) => void;
}

const OPTION_LETTERS = ['أ', 'ب', 'ج', 'د'];

export function LawCardView({
  law,
  chapterTitle,
  isStudied,
  isHighlighted = false,
  onToggleStudied,
  onStagePrompt,
}: LawCardViewProps) {
  const [tfSelection, setTfSelection] = useState<boolean | null>(null);
  const [mcqSelection, setMcqSelection] = useState<number | null>(null);

  const tfAnswered = tfSelection !== null;
  const tfCorrect = tfSelection === law.quickTrueFalse.answer;

  const mcqAnswered = mcqSelection !== null;
  const mcqCorrect = mcqSelection === law.quickMcq.correctIndex;

  return (
    <article
      id={law.id}
      className={`rounded-2xl border bg-white p-5 shadow-sm transition-all dark:bg-slate-900/90 sm:p-6 ${
        isHighlighted
          ? 'border-indigo-500 ring-2 ring-indigo-500/30 dark:border-indigo-400'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            بطاقة قانون {law.number} · {law.pageRef}
          </div>
          <h3 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-50 sm:text-xl">
            {law.title}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onStagePrompt(law, chapterTitle)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-400 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-500 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-300"
          >
            <Send className="h-3.5 w-3.5" />
            <span>اسأل عنه في البوابة</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleStudied(law.id)}
            aria-pressed={isStudied}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              isStudied
                ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {isStudied ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
            <span>{isStudied ? 'تمت المذاكرة ✓' : 'تحديد كمُذاكَر'}</span>
          </button>
        </div>
      </div>

      {/* 1. Master Law */}
      <section className="mt-5 space-y-3">
        <h4 className="text-sm font-bold text-sky-700 dark:text-sky-400">
          1️⃣ الصيغة الأم (The Master Law)
        </h4>

        <div className="rounded-xl border border-sky-200/80 bg-sky-50/70 px-4 py-4 dark:border-sky-500/25 dark:bg-sky-950/25">
          <MathFormula
            latex={law.masterFormulaLatex}
            block
            className="text-lg text-slate-900 dark:text-slate-50"
          />
        </div>

        <div className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">دلالة الرموز:</div>
          <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {law.symbolsLegend.map((sym, i) => {
              const colonIdx = sym.indexOf(':');
              const hasPrefix = colonIdx > 0 && colonIdx < 24;
              const prefix = hasPrefix ? sym.slice(0, colonIdx).trim() : null;
              const body = hasPrefix ? sym.slice(colonIdx + 1).trim() : sym;
              return (
                <li
                  key={i}
                  className="rounded-lg bg-slate-50 px-3 py-2 text-xs leading-relaxed dark:bg-slate-800/60"
                >
                  {prefix ? (
                    <>
                      <span
                        dir="ltr"
                        className="math-ltr ml-1.5 inline-block font-mono font-bold text-indigo-700 dark:text-indigo-300"
                      >
                        {prefix}
                      </span>
                      <span className="ml-1 text-slate-400">:</span>
                      <RichMathText text={body} />
                    </>
                  ) : (
                    <RichMathText text={sym} />
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* 2. Unknown Isolation Table */}
      <section className="mt-6 space-y-3">
        <h4 className="text-sm font-bold text-indigo-700 dark:text-indigo-400">
          2️⃣ جدول عزل المجاهيل (كيف تخرج كل رمز بمفرده؟)
        </h4>
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full min-w-[520px] border-collapse text-right text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-200">
                <th className="px-4 py-2.5">المجهول المطلوب</th>
                <th className="px-4 py-2.5">المعطيات المتاحة</th>
                <th className="px-4 py-2.5">الصيغة المعزولة الجاهزة للتعويض</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {law.isolationTable.map((row, idx) => (
                <tr key={idx} className="bg-white dark:bg-slate-900/50">
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                    <div>{row.unknown}</div>
                    <div className="mt-0.5 text-xs text-indigo-600 dark:text-indigo-400">
                      <MathFormula latex={row.unknownLatex} />
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    <RichMathText text={row.givens} />
                  </td>
                  <td className="px-4 py-3 text-slate-900 dark:text-slate-100">
                    <MathFormula latex={row.isolatedLatex} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Direct Exam Drill */}
      <section className="mt-6 space-y-3">
        <h4 className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
          3️⃣ سؤال تطبيقي مباشر تحت القانون (Direct Exam Drill)
        </h4>
        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-4 dark:border-emerald-500/25 dark:bg-emerald-950/20">
          <p className="text-sm font-semibold leading-relaxed text-slate-900 dark:text-slate-100">
            <span className="text-emerald-700 dark:text-emerald-400">سؤال امتحان: </span>
            <RichMathText text={law.drill.question} />
          </p>

          <div className="mt-3 space-y-1">
            <div className="text-xs font-bold text-slate-600 dark:text-slate-400">استخراج المعطيات:</div>
            <div className="flex flex-wrap gap-2">
              {law.drill.givens.map((g, idx) => (
                <span
                  key={idx}
                  className="rounded-lg border border-emerald-200/70 bg-white px-2.5 py-1 text-xs text-slate-800 dark:border-emerald-800/50 dark:bg-slate-900/80 dark:text-slate-200"
                >
                  <RichMathText text={g} />
                </span>
              ))}
            </div>
          </div>

          <div className="mt-3 space-y-1.5">
            <div className="text-xs font-bold text-slate-600 dark:text-slate-400">الحل خطوة بخطوة:</div>
            <ol className="list-decimal space-y-1.5 pr-5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
              {law.drill.steps.map((step, idx) => (
                <li key={idx}>
                  <RichMathText text={step} />
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-3 border-t border-emerald-200/70 pt-2.5 text-sm font-bold text-emerald-800 dark:border-emerald-800/50 dark:text-emerald-300">
            النتيجة النهائية: <RichMathText text={law.drill.finalAnswer} />
          </div>
        </div>
      </section>

      {/* 4. Exam Radar */}
      <section className="mt-6 space-y-3">
        <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
          4️⃣ رادار واضع الامتحان (Exam Radar)
        </h4>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {/* Golden Notes */}
          <div className="rounded-xl border border-amber-200/90 bg-amber-50/60 p-3.5 dark:border-amber-500/25 dark:bg-amber-950/20">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>شروط وملاحظات ذهبية</span>
            </div>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {law.radar.goldenNotes.map((note, idx) => (
                <li key={idx}>• <RichMathText text={note} /></li>
              ))}
            </ul>
          </div>

          {/* T/F & MCQ Traps */}
          <div className="rounded-xl border border-rose-200/90 bg-rose-50/60 p-3.5 dark:border-rose-500/25 dark:bg-rose-950/20">
            <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800 dark:text-rose-300">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>فخاخ الصح والغلط والاختر</span>
            </div>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {law.radar.traps.map((trap, idx) => (
                <li key={idx}>• <RichMathText text={trap} /></li>
              ))}
            </ul>
          </div>

          {/* Cross-Law Links */}
          <div className="rounded-xl border border-violet-200/90 bg-violet-50/60 p-3.5 dark:border-violet-500/25 dark:bg-violet-950/20">
            <div className="flex items-center gap-1.5 text-xs font-bold text-violet-800 dark:text-violet-300">
              <Link2 className="h-4 w-4 shrink-0" />
              <span>الروابط الخفية مع القوانين</span>
            </div>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {law.radar.crossLawLinks.map((link, idx) => (
                <li key={idx}>• <RichMathText text={link} /></li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 5. Quick Interactive Test Capsule */}
      <section className="mt-6 space-y-3">
        <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
          5️⃣ كبسولة اختبار سريع على القانون
        </h4>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* True / False Capsule */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">صح أم خطأ:</div>
            <p className="mt-1 text-sm font-medium leading-relaxed text-slate-900 dark:text-slate-100">
              <RichMathText text={law.quickTrueFalse.statement} />
            </p>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTfSelection(true)}
                className={`min-h-[40px] flex-1 rounded-lg border px-3 py-2 text-xs font-bold transition ${
                  tfSelection === true
                    ? tfCorrect
                      ? 'border-emerald-500 bg-emerald-600 text-white'
                      : 'border-rose-500 bg-rose-600 text-white'
                    : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                صح ✓
              </button>
              <button
                type="button"
                onClick={() => setTfSelection(false)}
                className={`min-h-[40px] flex-1 rounded-lg border px-3 py-2 text-xs font-bold transition ${
                  tfSelection === false
                    ? tfCorrect
                      ? 'border-emerald-500 bg-emerald-600 text-white'
                      : 'border-rose-500 bg-rose-600 text-white'
                    : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                خطأ ✗
              </button>
            </div>
            {tfAnswered && (
              <div
                className={`mt-3 rounded-lg p-2.5 text-xs leading-relaxed ${
                  tfCorrect
                    ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                    : 'bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
                }`}
              >
                <div className="flex items-center gap-1 font-bold">
                  {tfCorrect ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                  <span>
                    {tfCorrect ? 'إجابة صحيحة!' : `الإجابة الصحيحة: ${law.quickTrueFalse.answer ? 'صح' : 'خطأ'}`}
                  </span>
                </div>
                <p className="mt-1">
                  <RichMathText text={law.quickTrueFalse.reason} />
                </p>
              </div>
            )}
          </div>

          {/* MCQ Capsule */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">اختر الإجابة الصحيحة:</div>
            <p className="mt-1 text-sm font-medium leading-relaxed text-slate-900 dark:text-slate-100">
              <RichMathText text={law.quickMcq.question} />
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {law.quickMcq.options.map((opt, idx) => {
                const isSelected = mcqSelection === idx;
                const isRight = idx === law.quickMcq.correctIndex;
                let btnStyle =
                  'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800';
                if (mcqAnswered && isRight) {
                  btnStyle = 'border-emerald-500 bg-emerald-600 text-white';
                } else if (mcqAnswered && isSelected && !isRight) {
                  btnStyle = 'border-rose-500 bg-rose-600 text-white';
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setMcqSelection(idx)}
                    className={`min-h-[40px] rounded-lg border px-3 py-2 text-right text-xs font-medium transition ${btnStyle}`}
                  >
                    <span className="ml-1.5 font-bold">({OPTION_LETTERS[idx]})</span>
                    <RichMathText text={opt} />
                  </button>
                );
              })}
            </div>
            {mcqAnswered && (
              <div
                className={`mt-3 rounded-lg p-2.5 text-xs leading-relaxed ${
                  mcqCorrect
                    ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                    : 'bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
                }`}
              >
                <div className="flex items-center gap-1 font-bold">
                  {mcqCorrect ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                  <span>
                    {mcqCorrect
                      ? 'إجابة ممتازة!'
                      : `الإجابة الصحيحة: (${OPTION_LETTERS[law.quickMcq.correctIndex]})`}
                  </span>
                </div>
                <p className="mt-1">
                  <RichMathText text={law.quickMcq.reason} />
                </p>
              </div>
            )}
          </div>
        </div>
      </section>
    </article>
  );
}
