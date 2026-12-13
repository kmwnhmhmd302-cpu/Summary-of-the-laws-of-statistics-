export interface UnknownIsolationRow {
  unknown: string;
  unknownLatex: string;
  givens: string;
  isolatedLatex: string;
}

export interface DirectDrill {
  question: string;
  givens: string[];
  steps: string[];
  finalAnswer: string;
}

export interface ExamRadar {
  goldenNotes: string[];
  traps: string[];
  crossLawLinks: string[];
}

export interface TrueFalseQuestion {
  id: string;
  statement: string;
  answer: boolean;
  reason: string;
}

export interface McqQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  reason: string;
}

export interface LawCard {
  id: string;
  number: string;
  title: string;
  chapterId: string;
  pageRef: string;
  masterFormulaLatex: string;
  symbolsLegend: string[];
  isolationTable: UnknownIsolationRow[];
  drill: DirectDrill;
  radar: ExamRadar;
  quickTrueFalse: TrueFalseQuestion;
  quickMcq: McqQuestion;
  searchKeywords: string;
}

export interface CheatSheetItem {
  lawName: string;
  formulaLatex: string;
  keyNote: string;
}

export interface ChapterData {
  id: string;
  number: number;
  titleAr: string;
  titleEn: string;
  pageRange: string;
  summary: string;
  laws: LawCard[];
  cheatSheet: CheatSheetItem[];
  examBankTrueFalse: TrueFalseQuestion[];
  examBankMcq: McqQuestion[];
}

export interface CustomShortcut {
  id: string;
  title: string;
  url: string;
  category: 'gemini' | 'notebook' | 'slides' | 'pdf' | 'study';
  promptTemplate?: string;
}

export interface SemanticSearchResult {
  lawId: string;
  chapterId: string;
  chapterTitle: string;
  lawNumber: string;
  lawTitle: string;
  formulaLatex: string;
  snippet: string;
  similarity: number;
}

export interface DecisionRubricResponse {
  mode: 'grade' | 'classify';
  answers: Record<string, unknown>;
  summary: {
    primaryLabel: string;
    confidence: number;
    scoreNormalized?: number;
    scoreValue?: number;
    scoreMax?: number;
    scoreLegend?: Record<string, string>;
    checks: Array<{
      key: string;
      label: string;
      probability: number;
      passed: boolean;
    }>;
    distribution?: Array<{
      id: string;
      label: string;
      probability: number;
    }>;
  };
}

export interface DocAnalysisResponse {
  mode: 'summary' | 'laws' | 'qa';
  fileName: string;
  markdown?: string;
  extractedLaws?: Array<{
    title: string;
    formulaLatex: string;
    symbols: string;
    examTrap: string;
  }>;
  keyPoints?: string[];
}
