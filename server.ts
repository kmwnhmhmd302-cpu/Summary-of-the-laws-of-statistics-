import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { GoogleGenAI, Type } from '@google/genai';
import { ALL_INDEXED_LAWS } from './src/data/statisticsBook';
import { cosineSimilarity, normalizeRubricScore } from './src/utils/studyLogic';
import type {
  DecisionRubricResponse,
  DocAnalysisResponse,
  SemanticSearchResult,
} from './src/types/study';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const BUNDLED_PDF_PATH = path.resolve(
  __dirname,
  'public/assets/aistudio/Statistics_1_U133____________1_7b2cb71fd5c3ba4e359f8647a85e4fe7_2e7bfa96.pdf'
);

const ALLOWED_DOC_MIMES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/csv',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const EXT_TO_MIME: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.txt': 'text/plain',
  '.csv': 'text/csv',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

const HEADER_OPTIONS = {
  headers: {
    'User-Agent': 'aistudio-build',
  },
};

function getApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return key;
}

function createStandardAi(): GoogleGenAI | null {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: HEADER_OPTIONS,
  });
}

function createDecisionsAi(): GoogleGenAI | null {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: HEADER_OPTIONS,
  });
}

let corpusEmbeddingsCache: number[][] | null = null;
let cachedBundledFileUri: { uri: string; mimeType: string } | null = null;

function extractErrorStatus(err: unknown): number {
  if (err && typeof err === 'object') {
    const candidate = (err as { status?: unknown; code?: unknown }).status ??
      (err as { code?: unknown }).code;
    if (typeof candidate === 'number' && candidate >= 400 && candidate <= 599) {
      return candidate;
    }
  }
  return 502;
}

function extractErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'تعذر إتمام الطلب عبر الخادم في الوقت الحالي.';
}

const CHAPTER_LABELS: Record<string, string> = {
  ch1: 'الباب الأول: عرض البيانات (الجداول التكرارية والرسوم)',
  ch2: 'الباب الثاني: مقاييس النزعة المركزية (الوسط، الوسيط، المنوال)',
  ch3: 'الباب الثالث: مقاييس التشتت (المدى، الربيعيات، التباين، الانحراف، CV)',
  ch4: 'الباب الرابع: العزوم ومعاملا الالتواء والتفرطح',
  ch5: 'الباب الخامس: الارتباط والانحدار الخطي (بيرسون وسبيرمان)',
  ch6: 'الباب السادس: مبادئ الاحتمالات (الاحتمال الشرطي، الاستقلال، بايز)',
  other: 'خارج نطاق أبواب مقرر الإحصاء U133',
};

const GRADE_BAND_LABELS: Record<string, string> = {
  excellent: 'ممتاز — إجابة امتحانية مكتملة (A)',
  good: 'جيد جداً — منهج صحيح مع ملاحظة طفيفة (B)',
  passing: 'مقبول — فكرة جزئية تحتاج استكمالاً (C)',
  fail: 'غير مكتمل — يحتاج مراجعة القانون والخطوات (F)',
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      indexedLaws: ALL_INDEXED_LAWS.length,
      apiConfigured: Boolean(getApiKey()),
    });
  });

  // 1) Sort, score & decide — Gemini Decisions API (gemini-decision-1, v1beta)
  app.post('/api/decide', async (req: Request, res: Response) => {
    const decisionsAi = createDecisionsAi();
    if (!decisionsAi) {
      res.status(503).json({
        error: 'خدمة التقييم غير مهيأة حالياً لعدم توفر مفتاح GEMINI_API_KEY على الخادم.',
      });
      return;
    }

    const { mode, questionText, referenceAnswer, studentAnswer, problemText } = req.body as {
      mode?: 'grade' | 'classify';
      questionText?: string;
      referenceAnswer?: string;
      studentAnswer?: string;
      problemText?: string;
    };

    if (mode !== 'grade' && mode !== 'classify') {
      res.status(400).json({ error: 'يرجى تحديد وضع التقييم الصحيح (grade أو classify).' });
      return;
    }

    try {
      if (mode === 'grade') {
        const q = (questionText ?? '').trim();
        const ans = (studentAnswer ?? '').trim();
        const ref = (referenceAnswer ?? '').trim();
        if (!q || !ans) {
          res.status(400).json({ error: 'يرجى إدخال نص السؤال وإجابة الطالب قبل التقييم.' });
          return;
        }

        const rubricLevels = [
          'Incorrect or off-topic answer with wrong statistical concept or formula.',
          'Partial understanding: identifies the topic but applies a flawed formula or misses key steps.',
          'Mostly correct: uses the right statistical law and steps with only a minor arithmetic or notation slip.',
          'Complete, accurate, exam-ready solution with the right formula, correct substitution, and valid conclusion.',
        ];

        const payload = {
          exam_question: q,
          reference_key: ref || 'Standard university introductory statistics (U133) syllabus.',
          student_answer: ans,
        };

        const result = await decisionsAi.decisions.create({
          model: 'gemini-decision-1',
          input: [{ type: 'text', text: JSON.stringify(payload) }],
          questions: {
            rubric_score: {
              type: 'score',
              instructions:
                'Rate the overall quality and correctness of `student_answer` for `exam_question` against `reference_key`.',
              criteria: rubricLevels,
            },
            formula_correct: {
              type: 'noul',
              instructions:
                'Did `student_answer` select and apply the correct statistical formula or rule for `exam_question`?',
              criteria: {
                true_description: 'The core statistical formula, rule, or concept matches the problem.',
                false_description: 'Uses a wrong formula, swaps terms, or omits the needed rule.',
              },
            },
            avoids_exam_trap: {
              type: 'noul',
              instructions:
                'Did `student_answer` avoid common statistics exam traps (such as n vs n-1 denominator errors, sign errors, or wrong probability bounds)?',
              criteria: {
                true_description: 'No sign, denominator, boundary, or conceptual trap errors.',
                false_description: 'Falls into a classic exam trap, wrong denominator, sign error, or invalid bound.',
              },
            },
            grade_band: {
              type: 'choice',
              instructions: 'Which exam grade band best matches `student_answer`?',
              criteria: {
                excellent: 'Complete, accurate, full-credit university exam answer.',
                good: 'Correct method and formula with only a minor slip or brief justification.',
                passing: 'Partial progress showing basic awareness but missing core calculation or accuracy.',
                fail: 'Wrong method, wrong concept, or severely incomplete answer.',
              },
            },
          },
        });

        if (!result.answers) {
          res.status(400).json({
            error: 'تعذر تقييم النص المدخل من قِبل نموذج التقييم.',
          });
          return;
        }

        const rubric = result.answers.rubric_score;
        const formulaCheck = result.answers.formula_correct;
        const trapCheck = result.answers.avoids_exam_trap;
        const band = result.answers.grade_band;

        const scoreValue = rubric?.type === 'score' ? rubric.score : 0;
        const scoreNorm = normalizeRubricScore(scoreValue, rubricLevels.length);
        const primaryBandId = band?.type === 'choice' ? band.choice : 'passing';
        const bandConfidence = band?.type === 'choice' ? band.confidence : 0;

        const distribution =
          band?.type === 'choice'
            ? Object.entries(band.probabilities)
                .map(([id, probability]) => ({
                  id,
                  label: GRADE_BAND_LABELS[id] ?? id,
                  probability,
                }))
                .sort((a, b) => b.probability - a.probability)
            : [];

        const responsePayload: DecisionRubricResponse = {
          mode: 'grade',
          answers: result.answers as Record<string, unknown>,
          summary: {
            primaryLabel: GRADE_BAND_LABELS[primaryBandId] ?? primaryBandId,
            confidence: bandConfidence,
            scoreNormalized: scoreNorm,
            scoreValue: Number(scoreValue.toFixed(2)),
            scoreMax: rubricLevels.length - 1,
            scoreLegend: rubric?.type === 'score' ? rubric.legend : undefined,
            checks: [
              {
                key: 'formula_correct',
                label: 'صحة اختيار وتطبيق القانون الإحصائي',
                probability: formulaCheck?.type === 'noul' ? formulaCheck.noul : 0,
                passed: formulaCheck?.type === 'noul' ? formulaCheck.noul >= 0.5 : false,
              },
              {
                key: 'avoids_exam_trap',
                label: 'تجنب الفخاخ الامتحانية (المقام/الإشارة/الشروط)',
                probability: trapCheck?.type === 'noul' ? trapCheck.noul : 0,
                passed: trapCheck?.type === 'noul' ? trapCheck.noul >= 0.5 : false,
              },
            ],
            distribution,
          },
        };

        res.json(responsePayload);
        return;
      }

      // mode === 'classify'
      const problem = (problemText ?? '').trim();
      if (!problem) {
        res.status(400).json({ error: 'يرجى كتابة نص المسألة الإحصائية المراد تصنيفها.' });
        return;
      }

      const difficultyLevels = [
        'Direct recall or single-step substitution using a basic definition.',
        'Standard textbook calculation using one main formula.',
        'Multi-step problem involving grouped tables, combined rules, or isolating an unknown parameter.',
        'Advanced synthesis or proof-level exam question linking multiple statistical laws and traps.',
      ];

      const result = await decisionsAi.decisions.create({
        model: 'gemini-decision-1',
        input: [{ type: 'text', text: problem }],
        questions: {
          chapter_route: {
            type: 'choice',
            instructions:
              'Which chapter of Menoufia University Statistics U133 best covers the given statistics problem?',
            criteria: {
              ch1: 'Data presentation: range, class count k, class width L, frequency distribution table, class midpoint, cumulative frequency ascending/descending, histogram, frequency polygon, ogive.',
              ch2: 'Measures of central tendency: arithmetic mean (raw, grouped, assumed mean, coding method), median (raw and grouped), mode (Pearson/King/Czuber grouped formula).',
              ch3: 'Measures of dispersion: range, semi-interquartile range (S.I.Q, Q1, Q3), mean absolute deviation (M.D), variance (S^2), standard deviation (S), standard error, coefficient of variation (C.V).',
              ch4: 'Moments, skewness, and kurtosis: raw moments m_r, central moments mu_r, relation between moments, Pearson first/second skewness coefficients, Bowley skewness, moment skewness alpha_3, kurtosis alpha_4 (leptokurtic/mesokurtic/platykurtic).',
              ch5: 'Correlation and linear regression: Pearson correlation coefficient r, Spearman rank correlation r_s (with tied ranks), least squares linear regression y=a+bx and x=c+dy, relation r^2 = b * d.',
              ch6: 'Probability principles: sample space, mutually exclusive events, addition rule, conditional probability P(A|B), multiplication rule, statistical independence, total probability and Bayes theorem.',
              other: 'Not related to introductory statistics U133 chapters.',
            },
          },
          difficulty_level: {
            type: 'score',
            instructions: 'Rate the exam difficulty level of this statistics problem for an undergraduate student.',
            criteria: difficultyLevels,
          },
          requires_grouped_table: {
            type: 'noul',
            instructions:
              'Does this problem involve grouped frequency distribution classes/intervals rather than raw ungrouped numbers?',
            criteria: {
              true_description: 'Mentions class intervals, frequency table, class boundaries, or grouped data.',
              false_description: 'Raw ungrouped values, summary totals, or pure probability without class intervals.',
            },
          },
          has_unknown_isolation: {
            type: 'noul',
            instructions:
              'Does this problem require solving backwards (isolating an unknown parameter such as n, x, b, s, or p from a given summary metric)?',
            criteria: {
              true_description: 'Gives an output statistic (mean, variance, r, probability) and asks to find a missing input or parameter.',
              false_description: 'Standard forward computation from raw data or direct parameters.',
            },
          },
        },
      });

      if (!result.answers) {
        res.status(400).json({ error: 'تعذر تصنيف المسألة عبر نموذج التصنيف.' });
        return;
      }

      const route = result.answers.chapter_route;
      const diff = result.answers.difficulty_level;
      const grouped = result.answers.requires_grouped_table;
      const isolation = result.answers.has_unknown_isolation;

      const chosenId = route?.type === 'choice' ? route.choice : 'other';
      const confidence = route?.type === 'choice' ? route.confidence : 0;
      const diffScore = diff?.type === 'score' ? diff.score : 0;

      const distribution =
        route?.type === 'choice'
          ? Object.entries(route.probabilities)
              .map(([id, probability]) => ({
                id,
                label: CHAPTER_LABELS[id] ?? id,
                probability,
              }))
              .sort((a, b) => b.probability - a.probability)
          : [];

      const responsePayload: DecisionRubricResponse = {
        mode: 'classify',
        answers: result.answers as Record<string, unknown>,
        summary: {
          primaryLabel: CHAPTER_LABELS[chosenId] ?? chosenId,
          confidence,
          scoreNormalized: normalizeRubricScore(diffScore, difficultyLevels.length),
          scoreValue: Number(diffScore.toFixed(2)),
          scoreMax: difficultyLevels.length - 1,
          scoreLegend: diff?.type === 'score' ? diff.legend : undefined,
          checks: [
            {
              key: 'requires_grouped_table',
              label: 'تتطلب قوانين البيانات المبوبة (جداول فئات وتكرارات)',
              probability: grouped?.type === 'noul' ? grouped.noul : 0,
              passed: grouped?.type === 'noul' ? grouped.noul >= 0.5 : false,
            },
            {
              key: 'has_unknown_isolation',
              label: 'مسألة عكسية تتطلب عزل مجهول من جدول العزل',
              probability: isolation?.type === 'noul' ? isolation.noul : 0,
              passed: isolation?.type === 'noul' ? isolation.noul >= 0.5 : false,
            },
          ],
          distribution,
        },
      };

      res.json(responsePayload);
    } catch (err) {
      const status = extractErrorStatus(err);
      res.status(status).json({
        error: `فشل الاتصال بمحرك التقييم الذكي: ${extractErrorMessage(err)}`,
      });
    }
  });

  // 2) Smart search & match — Gemini Embedding 2 (gemini-embedding-2)
  app.post(
    '/api/semantic-search',
    upload.single('image'),
    async (req: Request, res: Response) => {
      const ai = createStandardAi();
      if (!ai) {
        res.status(503).json({
          error: 'خدمة البحث الدلالي غير مهيأة حالياً لعدم توفر مفتاح GEMINI_API_KEY على الخادم.',
        });
        return;
      }

      const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
      const imageFile = req.file;

      if (!query && !imageFile) {
        res.status(400).json({ error: 'يرجى كتابة وصف المسألة أو رفع صورة لسؤال إحصائي للبحث عنه.' });
        return;
      }

      if (imageFile && !['image/png', 'image/jpeg', 'image/webp'].includes(imageFile.mimetype)) {
        res.status(400).json({ error: 'صيغة الصورة غير مدعومة. يرجى رفع PNG أو JPG أو WebP.' });
        return;
      }

      try {
        // Lazily embed and cache all U133 law cards in server memory (one embedding call per law in small batches)
        if (!corpusEmbeddingsCache || corpusEmbeddingsCache.length !== ALL_INDEXED_LAWS.length) {
          const vectors: number[][] = new Array(ALL_INDEXED_LAWS.length);
          const batchSize = 5;
          for (let start = 0; start < ALL_INDEXED_LAWS.length; start += batchSize) {
            const slice = ALL_INDEXED_LAWS.slice(start, start + batchSize);
            const batchVectors = await Promise.all(
              slice.map(async (item) => {
                const resp = await ai.models.embedContent({
                  model: 'gemini-embedding-2',
                  contents: item.embeddingText,
                });
                return resp.embeddings?.[0]?.values ?? [];
              })
            );
            for (let j = 0; j < batchVectors.length; j++) {
              vectors[start + j] = batchVectors[j];
            }
          }

          if (vectors.length !== ALL_INDEXED_LAWS.length || vectors.some((v) => !v || v.length === 0)) {
            res.status(502).json({ error: 'تعذر بناء فهرس التضمين الدلالي لقوانين الكتاب.' });
            return;
          }
          corpusEmbeddingsCache = vectors;
        }

        const queryContents = imageFile
          ? [
              {
                role: 'user',
                parts: [
                  ...(query ? [{ text: query }] : [{ text: 'مسألة إحصاء جامعي U133 — استخرج القانون المناسب' }]),
                  {
                    inlineData: {
                      mimeType: imageFile.mimetype,
                      data: imageFile.buffer.toString('base64'),
                    },
                  },
                ],
              },
            ]
          : query;

        const queryResponse = await ai.models.embedContent({
          model: 'gemini-embedding-2',
          contents: queryContents,
        });

        const queryVector = queryResponse.embeddings?.[0]?.values ?? [];
        if (!queryVector.length) {
          res.status(502).json({ error: 'تعذر توليد متجه البحث الدلالي للاستعلام.' });
          return;
        }

        const ranked: SemanticSearchResult[] = ALL_INDEXED_LAWS.map((item, idx) => {
          const similarity = cosineSimilarity(queryVector, corpusEmbeddingsCache![idx]);
          return {
            lawId: item.lawId,
            chapterId: item.chapterId,
            chapterTitle: item.chapterTitle,
            lawNumber: item.law.number,
            lawTitle: item.law.title,
            formulaLatex: item.law.masterFormulaLatex,
            snippet: item.law.radar.goldenNotes[0] ?? item.law.symbolsLegend[0] ?? '',
            similarity: Number(similarity.toFixed(4)),
          };
        })
          .sort((a, b) => b.similarity - a.similarity)
          .slice(0, 6);

        res.json({ results: ranked });
      } catch (err) {
        const status = extractErrorStatus(err);
        res.status(status).json({
          error: `تعذر إتمام البحث الدلالي: ${extractErrorMessage(err)}`,
        });
      }
    }
  );

  // 3) Analyze docs & files — Gemini 4 Hydrogen (gemini-4-hydrogen)
  app.post(
    '/api/analyze-doc',
    upload.single('file'),
    async (req: Request, res: Response) => {
      const ai = createStandardAi();
      if (!ai) {
        res.status(503).json({
          error: 'خدمة تحليل الملفات غير مهيأة حالياً لعدم توفر مفتاح GEMINI_API_KEY على الخادم.',
        });
        return;
      }

      const mode = (req.body?.mode ?? 'summary') as 'summary' | 'laws' | 'qa';
      const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
      const useBundled = req.body?.useBundledTextbook === 'true';

      if (!['summary', 'laws', 'qa'].includes(mode)) {
        res.status(400).json({ error: 'وضع التحليل غير صالح.' });
        return;
      }
      if (mode === 'qa' && !question) {
        res.status(400).json({ error: 'يرجى كتابة سؤالك الموجه حول الملف قبل الإرسال.' });
        return;
      }

      let fileName = '';
      let mimeType = '';
      let filePart:
        | { inlineData: { mimeType: string; data: string } }
        | { fileData: { fileUri: string; mimeType: string } };

      try {
        if (useBundled) {
          if (!fs.existsSync(BUNDLED_PDF_PATH)) {
            res.status(404).json({ error: 'تعذر العثور على ملف كتاب الإحصاء U133 المرفق على الخادم.' });
            return;
          }
          fileName = 'Statistics 1 U133 — الكتاب الجامعي المرفق.pdf';
          mimeType = 'application/pdf';
          const stats = fs.statSync(BUNDLED_PDF_PATH);
          if (stats.size <= 14 * 1024 * 1024) {
            const pdfBuffer = fs.readFileSync(BUNDLED_PDF_PATH);
            filePart = {
              inlineData: {
                mimeType,
                data: pdfBuffer.toString('base64'),
              },
            };
          } else {
            if (!cachedBundledFileUri) {
              const uploaded = await ai.files.upload({
                file: BUNDLED_PDF_PATH,
                config: { mimeType },
              });
              if (!uploaded.uri) {
                throw new Error('لم يُرجع الخادم رابط الملف المرفوع.');
              }
              cachedBundledFileUri = {
                uri: uploaded.uri,
                mimeType: uploaded.mimeType ?? mimeType,
              };
            }
            filePart = {
              fileData: {
                fileUri: cachedBundledFileUri.uri,
                mimeType: cachedBundledFileUri.mimeType,
              },
            };
          }
        } else {
          const uploadedFile = req.file;
          if (!uploadedFile) {
            res.status(400).json({
              error: 'يرجى رفع ملف (PDF / DOCX / XLSX / PPTX) أو اختيار تحليل كتاب الإحصاء المرفق.',
            });
            return;
          }

          fileName = uploadedFile.originalname;
          const ext = path.extname(uploadedFile.originalname).toLowerCase();
          mimeType =
            ALLOWED_DOC_MIMES.has(uploadedFile.mimetype)
              ? uploadedFile.mimetype
              : EXT_TO_MIME[ext] ?? '';

          if (!mimeType || !ALLOWED_DOC_MIMES.has(mimeType)) {
            res.status(400).json({
              error: 'نوع الملف غير مدعوم. الأنواع المدعومة: PDF, DOCX, XLSX, PPTX, TXT, CSV, PNG, JPG.',
            });
            return;
          }

          if (uploadedFile.buffer.length <= 14 * 1024 * 1024) {
            filePart = {
              inlineData: {
                mimeType,
                data: uploadedFile.buffer.toString('base64'),
              },
            };
          } else {
            const tempPath = path.join(os.tmpdir(), `u133-upload-${Date.now()}${ext || '.bin'}`);
            fs.writeFileSync(tempPath, uploadedFile.buffer);
            try {
              const uploaded = await ai.files.upload({
                file: tempPath,
                config: { mimeType },
              });
              if (!uploaded.uri) {
                throw new Error('تعذر رفع الملف الكبير للمعالجة.');
              }
              filePart = {
                fileData: {
                  fileUri: uploaded.uri,
                  mimeType: uploaded.mimeType ?? mimeType,
                },
              };
            } finally {
              fs.rmSync(tempPath, { force: true });
            }
          }
        }

        if (mode === 'laws') {
          const prompt = [
            'أنت أستاذ إحصاء ورياضيات جامعي. اقرأ الملف المرفق بدقة واستخرج منه:',
            '1) أهم 5 نقاط محورية للمراجعة السريعة باللغة العربية (keyPoints).',
            '2) أهم 4 إلى 6 قوانين أو قواعد أساسية موجودة فعلياً داخل النص (extractedLaws)، مع كتابة كل صيغة رياضية بصيغة LaTeX نظيفة بدون علامات $ في الحقل formulaLatex، ودلالة رموزها في سطر واحد، وأشهر فخ امتحاني مرتبط بها.',
            'لا تخمّن أي قانون غير موجود في المستند.',
          ].join('\n');

          const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: [{ role: 'user', parts: [filePart, { text: prompt }] }],
            config: {
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  keyPoints: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  extractedLaws: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        formulaLatex: { type: Type.STRING },
                        symbols: { type: Type.STRING },
                        examTrap: { type: Type.STRING },
                      },
                      required: ['title', 'formulaLatex', 'symbols', 'examTrap'],
                    },
                  },
                },
                required: ['keyPoints', 'extractedLaws'],
              },
            },
          });

          const rawText = response.text ?? '{}';
          const parsed = JSON.parse(rawText) as {
            keyPoints?: string[];
            extractedLaws?: DocAnalysisResponse['extractedLaws'];
          };

          const resultPayload: DocAnalysisResponse = {
            mode: 'laws',
            fileName,
            keyPoints: parsed.keyPoints ?? [],
            extractedLaws: parsed.extractedLaws ?? [],
          };
          res.json(resultPayload);
          return;
        }

        const textPrompt =
          mode === 'summary'
            ? [
                'قدّم ملخصاً أكاديمياً منظماً باللغة العربية للمستند المرفق يصلح لمراجعة ليلة الامتحان:',
                '- الفكرة العامة ونطاق الموضوعات.',
                '- أهم 6 نقاط أو قواعد مستخلصة بدقة من النص.',
                '- تنبيهات وفخاخ امتحانية شائعة وردت أو ترتبط بمحتوى المستند.',
                'التزم بمحتوى الملف فقط دون اختلاق.',
              ].join('\n')
            : [
                'أجب باللغة العربية الأكاديمية الواضحة والدقيقة اعتماداً حصرياً على المستند المرفق.',
                'إذا لم توجد المعلومة في المستند، صرّح بذلك بوضوح.',
                `السؤال: ${question}`,
              ].join('\n');

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: [{ role: 'user', parts: [filePart, { text: textPrompt }] }],
        });

        const resultPayload: DocAnalysisResponse = {
          mode,
          fileName,
          markdown: response.text ?? 'لم يُرجع النموذج محتوى نصياً.',
        };
        res.json(resultPayload);
      } catch (err) {
        const status = extractErrorStatus(err);
        res.status(status).json({
          error: `تعذر تحليل المستند: ${extractErrorMessage(err)}`,
        });
      }
    }
  );

  // Vite dev middleware or production static files
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
