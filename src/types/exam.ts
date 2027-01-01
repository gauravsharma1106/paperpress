export type PaperMode = 'standard' | 'omr' | 'worksheet';
export type PageSize = 'A4' | 'Letter' | 'Legal';
export type MarginSize = 'compact' | 'normal' | 'wide';
export type ColumnLayout = 'single' | 'two-column';
export type FontFamily = 'serif' | 'sans' | 'hindi';
export type FontSize = 'sm' | 'base' | 'lg';
export type LogoPosition = 'left' | 'center' | 'both';
export type McqLayout = 'inline' | 'two-column' | 'vertical';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';
export type PaperSetCode = 'A' | 'B' | 'C' | 'D';
export type AnswerSpaceStyle = 'lines' | 'blank' | 'grid';
export type SheetOrientation = 'portrait' | 'landscape';
export type TwoUpArrangement = 'side-by-side' | 'top-bottom';
export type TwoUpContentMode = 'duplicate' | 'consecutive';

/** Direct visual positioning/sizing overrides edited right on the live preview */
export interface ElementOverride {
  dx?: number;
  dy?: number;
  widthPct?: number;
  fontSizeScale?: number;
  textAlign?: 'left' | 'center' | 'right';
}

export interface QuestionOption {
  key: string; // 'A', 'B', 'C', 'D' etc.
  text: string;
}

export interface QuestionTable {
  headers: string[];
  rows: string[][];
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
  /** Optional comprehension passage / case-study context rendered above question */
  passage?: string;
  /** Optional structured table (e.g. Match the Following / Data table) */
  table?: QuestionTable;
  /** Optional per-question override for answer lines (undefined = use paper default) */
  answerLines?: number;
  /** Optional metadata for Question Bank tagging */
  chapter?: string;
  difficulty?: DifficultyLevel;
}

export interface ExamSection {
  id: string;
  title: string;
  description?: string;
  /** When true, hides the section title & divider on the printed/previewed paper while keeping it in the editor */
  hideTitle?: boolean;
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
    /** Whether general instructions are shown on the exam paper (default: false / unchecked) */
    showInstructions?: boolean;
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
    /** High-contrast pure B&W photocopy-safe print mode */
    lowInkMode?: boolean;
    /** Render 2 compact pages per sheet */
    halfSheetMode?: boolean;
    /** Output sheet orientation (portrait / vertical or landscape / horizontal) */
    sheetOrientation?: SheetOrientation;
    /** Arrangement when 2 pages per sheet is active */
    twoUpArrangement?: TwoUpArrangement;
    /** Duplicate same page twice (cut into half-sheets) or place consecutive pages together */
    twoUpContentMode?: TwoUpContentMode;
    /** One-click answer space below each question so students can write on the paper */
    answerSpaceEnabled?: boolean;
    /** Default number of ruled lines / line units below each question */
    answerSpaceLines?: number;
    /** Visual style of answer space */
    answerSpaceStyle?: AnswerSpaceStyle;
  };
}

/** Multi-level nested folder for organizing Question Bank (Class → Subject → Book → Chapter/Poem) */
export interface QuestionBankFolder {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: string;
}

export interface SavedQuestionBankItem {
  id: string;
  question: QuestionItem;
  subject: string;
  gradeClass: string;
  chapter: string;
  difficulty: DifficultyLevel;
  /** Optional nested folder ID in QuestionBankFolder tree */
  folderId?: string | null;
  savedAt: string;
}

export interface OmrConfig {
  enabled: boolean;
  questionCount: number;
  optionCount: 4 | 5; // A-D or A-E
  marksPerCorrect: number;
  negativeMarks: number;
  /** Default / Set A master answer key: 1-based Q# -> 'A' | 'B' | 'C' | 'D' | 'E' */
  answerKey: Record<number, string>;
  /** Optional per-set answer keys generated automatically by Set Shuffler */
  setAnswerKeys?: Partial<Record<PaperSetCode, Record<number, string>>>;
  /** Show 6-digit Roll Number bubble grid on printable OMR sheet */
  showRollNoGrid?: boolean;
  /** Show Set Code (A/B/C/D) bubbles on printable OMR sheet */
  showSetCodeGrid?: boolean;
  /** Passing threshold percentage for analytics */
  passPercentage?: number;
  sheetTitle?: string;
}

export type OmrDetectionStatus = 'correct' | 'wrong' | 'blank' | 'multiple' | 'no-key';

export interface OmrQuestionResult {
  questionNumber: number;
  detectedOption: string | null; // null if blank, 'MULTIPLE' if multiple filled
  correctOption: string | null;
  status: OmrDetectionStatus;
  confidence: number; // 0..1
  fillScores: Record<string, number>;
}

export interface OmrScanRecord {
  id: string;
  studentName: string;
  rollNo: string;
  detectedRollNo?: string;
  setCode?: PaperSetCode;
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
  setCode?: PaperSetCode;
  template: ExamTemplate;
  sections: ExamSection[];
  totalAllocatedMarks: number;
  updatedAt: string;
  omr?: OmrConfig;
  /** Direct layout edits made in live preview (keyed by element id e.g. 'header', 'q-xxx', 'sec-xxx') */
  layoutOverrides?: Record<string, ElementOverride>;
}
