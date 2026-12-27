export type PaperMode = 'standard' | 'omr';
export type PageSize = 'A4' | 'Letter';
export type MarginSize = 'compact' | 'normal' | 'wide';
export type ColumnLayout = 'single' | 'two-column';
export type FontFamily = 'serif' | 'sans' | 'hindi';
export type FontSize = 'sm' | 'base' | 'lg';
export type LogoPosition = 'left' | 'center' | 'both';
export type McqLayout = 'inline' | 'two-column' | 'vertical';

export interface QuestionOption {
  key: string; // 'A', 'B', 'C', 'D' etc.
  text: string;
}

export interface QuestionItem {
  id: string;
  number: string;
  text: string;
  marks?: number;
  type: 'subjective' | 'mcq' | 'fill-blanks' | 'true-false';
  options?: QuestionOption[];
  mcqLayout?: McqLayout;
  imageUrl?: string;
  hasChoiceOr?: boolean;
  orQuestionText?: string;
  answerHint?: string;
}

export interface ExamSection {
  id: string;
  title: string; // e.g. "SECTION A: Multiple Choice Questions"
  description?: string; // e.g. "All questions are compulsory. Each carries 1 mark."
  questions: QuestionItem[];
}

export interface ExamTemplate {
  id: string;
  name: string;
  institution: {
    name: string;
    subHeader?: string;
    logoUrl?: string;
    logoPosition: LogoPosition;
  };
  examTitle: string;
  metadata: {
    subject: string;
    gradeClass: string;
    date?: string;
    duration: string;
    maxMarks: number;
    showStudentDetailsBox: boolean;
  };
  instructions: string[];
  styling: {
    pageSize: PageSize;
    margins: MarginSize;
    columnLayout: ColumnLayout;
    fontFamily: FontFamily;
    fontSize: FontSize;
    watermarkText?: string;
    watermarkOpacity: number;
  };
}

export interface OmrConfig {
  enabled: boolean;
  questionCount: number;
  optionCount: 4 | 5; // A-D or A-E
  marksPerCorrect: number;
  negativeMarks: number; // positive number subtracted per wrong answer (e.g. 0.25)
  answerKey: Record<number, string>; // 1-based question number -> 'A' | 'B' | 'C' | 'D' | 'E'
  sheetTitle?: string;
}

export type OmrDetectionStatus = 'correct' | 'wrong' | 'blank' | 'multiple' | 'no-key';

export interface OmrQuestionResult {
  questionNumber: number;
  detectedOption: string | null; // null if blank, 'MULTIPLE' if multiple filled
  correctOption: string | null;
  status: OmrDetectionStatus;
  confidence: number; // 0..1
  fillScores: Record<string, number>; // option key -> normalized darkness delta
}

export interface OmrScanRecord {
  id: string;
  studentName: string;
  rollNo: string;
  scannedAt: string;
  sourceName: string;
  score: number;
  maxScore: number;
  correctCount: number;
  wrongCount: number;
  blankCount: number;
  multipleCount: number;
  accuracy: number;
  results: OmrQuestionResult[];
  overlayDataUrl?: string;
  fiducialsFound: boolean;
}

export interface ExamPaper {
  id: string;
  mode?: PaperMode;
  title: string;
  template: ExamTemplate;
  sections: ExamSection[];
  totalAllocatedMarks: number;
  updatedAt: string;
  omr?: OmrConfig;
}
