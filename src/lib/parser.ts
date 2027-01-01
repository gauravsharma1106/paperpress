import { ExamSection, QuestionItem, QuestionOption } from '@/types/exam';

function generateId(prefix: string = 'id'): string {
  return `${prefix}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Extracts marks from text like [4], [4 Marks], [4M], (4 Marks), (4M), Marks: 4, etc.
 */
function extractMarks(text: string): { cleanText: string; marks?: number } {
  // Primary regex: Matches [4], [4 Marks], [4M], (4 Marks), (4M), Marks: 4
  const marksRegex = /(?:\[\s*(\d+)\s*(?:marks?|m|pts)?\s*\]|\(\s*(\d+)\s*(?:marks?|m|pts)\s*\)|\[?\bmarks?\s*:\s*(\d+)\]?)\s*$/i;
  const match = text.match(marksRegex);

  if (match) {
    const marks = parseInt(match[1] || match[2] || match[3], 10);
    const cleanText = text.replace(marksRegex, '').trim();
    return { cleanText, marks };
  }

  // Bracket standalone like [4] anywhere at the end
  const bracketMatch = text.match(/\[(\d+)\]\s*$/);
  if (bracketMatch) {
    const marks = parseInt(bracketMatch[1], 10);
    const cleanText = text.replace(/\[(\d+)\]\s*$/, '').trim();
    return { cleanText, marks };
  }

  return { cleanText: text };
}

/**
 * Extracts answer / solution hints like "Ans: C", "Answer: Photosynthesis"
 */
function extractAnswer(text: string): { cleanText: string; answerHint?: string } {
  const ansRegex = /(?:\n|^)\s*(?:Ans(?:wer)?|Solution|हल)\s*:\s*([^\n]+)$/i;
  const match = text.match(ansRegex);
  if (match) {
    const answerHint = match[1].trim();
    const cleanText = text.replace(ansRegex, '').trim();
    return { cleanText, answerHint };
  }
  return { cleanText: text };
}

/**
 * Checks if a line is a genuine section header (e.g. "SECTION A", "PART 1", "खण्ड क")
 * Must NOT match general sentences like "Part of the poem..."
 */
function isSectionHeader(line: string): boolean {
  const trimmed = line.trim();
  const sectionPattern = /^(?:SECTION|PART|GROUP|UNIT|खण्ड|भाग)\s*[-:]?\s*([A-F0-9]+|[IVXLCDM]+)(?:\s*[:\-–—].*)?$/i;
  if (sectionPattern.test(trimmed)) return true;

  // Single word standalone "SECTION A" or "PART I"
  if (/^(?:SECTION|PART)\s+[A-Z0-9IVX]+$/i.test(trimmed)) return true;

  return false;
}

/**
 * Checks if a line is a question starter (e.g., "1.", "Q1.", "Q.1:", "Question 1:", "(1)", "[1]")
 */
function isQuestionStarter(line: string): { isMatch: boolean; numStr?: string; restOfLine?: string } {
  const trimmed = line.trim();

  // Patterns like "Q.1", "Q1.", "Question 1:", "Q 1 -"
  const qPattern = /^(?:Q(?:uestion)?\.?\s*(\d+))\s*[:.-]?\s*(.*)$/i;
  const qMatch = trimmed.match(qPattern);
  if (qMatch) {
    return { isMatch: true, numStr: qMatch[1], restOfLine: qMatch[2] };
  }

  // Patterns like "1.", "1)", "(1)", "[1]"
  const numPattern = /^(?:\[?\(?(\d+)\)?\]?)\s*[.)-]\s*(.*)$/;
  const numMatch = trimmed.match(numPattern);
  if (numMatch) {
    return { isMatch: true, numStr: numMatch[1], restOfLine: numMatch[2] };
  }

  return { isMatch: false };
}

/**
 * Extracts MCQ options from a question block.
 * CRITICAL: Must require explicit option delimiters like (a), (b), A., B., or A), B).
 * Must NEVER treat English words starting with "A", "And", "According", "A tiger" as options!
 * Requires at least 2 valid options to be classified as an MCQ!
 */
function extractMcqOptions(text: string): { cleanText: string; options: QuestionOption[] } {
  const lines = text.split('\n');
  const potentialOptions: QuestionOption[] = [];
  const nonOptionLines: string[] = [];

  // Match only genuine MCQ prefixes:
  // e.g. "(a) ...", "(A) ...", "A) ...", "a) ...", "A. ...", "(1) ...", "(i) ..."
  const optionRegex = /^(?:\(([a-dA-D1-4i-v]+)\)|\[([a-dA-D1-4i-v]+)\]|([a-dA-D1-4])[\.\)])\s+(.+)$/;

  for (const line of lines) {
    const trimmed = line.trim();
    const match = trimmed.match(optionRegex);
    if (match) {
      const key = (match[1] || match[2] || match[3]).toUpperCase();
      const optText = match[4].trim();
      potentialOptions.push({ key, text: optText });
    } else {
      nonOptionLines.push(line);
    }
  }

  // If we found at least 2 valid options, then it's a genuine MCQ!
  if (potentialOptions.length >= 2) {
    return {
      cleanText: nonOptionLines.join('\n').trim(),
      options: potentialOptions,
    };
  }

  // Check inline options: e.g. "(a) Apple (b) Banana (c) Cherry (d) Date"
  const inlineOptionRegex = /\(([a-dA-D1-4])\)\s*([^(\n]+?)(?=(?:\s*\([a-dA-D1-4]\))|$)/g;
  const inlineMatches = Array.from(text.matchAll(inlineOptionRegex));
  if (inlineMatches.length >= 2) {
    const firstOptionIndex = text.indexOf(inlineMatches[0][0]);
    const mainQuestion = text.substring(0, firstOptionIndex).trim();
    const inlineOptions: QuestionOption[] = inlineMatches.map((m) => ({
      key: m[1].toUpperCase(),
      text: m[2].trim(),
    }));
    return { cleanText: mainQuestion, options: inlineOptions };
  }

  // Not an MCQ - keep ALL text intact as regular question content!
  return { cleanText: text.trim(), options: [] };
}

/**
 * Main Deterministic Regex Parser for raw teacher pasted text
 */
export function parsePastedExamText(rawText: string): ExamSection[] {
  if (!rawText || !rawText.trim()) {
    return [];
  }

  const lines = rawText.split(/\r?\n/);
  const sections: ExamSection[] = [];

  let currentSection: ExamSection = {
    id: generateId('sec'),
    title: 'SECTION A',
    description: '',
    questions: [],
  };

  let currentQuestionBuffer: string[] = [];
  let currentQNum: string = '1';
  let questionCounter = 1;
  let isChoiceOrBlock = false;
  let previousQuestion: QuestionItem | null = null;

  function flushQuestionBuffer() {
    if (currentQuestionBuffer.length === 0) return;

    const fullQuestionRaw = currentQuestionBuffer.join('\n').trim();
    currentQuestionBuffer = [];

    if (!fullQuestionRaw) return;

    // Check for OR logic
    if (fullQuestionRaw.toUpperCase() === 'OR' || fullQuestionRaw.toUpperCase() === '[OR]') {
      isChoiceOrBlock = true;
      return;
    }

    // Extract Answer / Solution
    const { cleanText: textWithoutAns, answerHint } = extractAnswer(fullQuestionRaw);

    // Extract MCQs first so trailing marks on the question stem line (e.g. "...? [1 Mark]") are exposed
    const { cleanText: stemText, options } = extractMcqOptions(textWithoutAns);

    // Extract Marks from the question stem (fallback to full block if not found on stem)
    let marks: number | undefined;
    let finalText = stemText;
    const stemMarks = extractMarks(stemText);
    if (stemMarks.marks !== undefined) {
      marks = stemMarks.marks;
      finalText = stemMarks.cleanText;
    } else {
      const fullMarks = extractMarks(textWithoutAns);
      marks = fullMarks.marks;
      if (marks !== undefined && options.length === 0) {
        finalText = fullMarks.cleanText;
      }
    }

    if (isChoiceOrBlock && previousQuestion) {
      // This is an alternative "OR" question attached to the previous question
      previousQuestion.hasChoiceOr = true;
      previousQuestion.orQuestionText = finalText;
      isChoiceOrBlock = false;
      return;
    }

    const isMcq = options.length >= 2;

    const questionItem: QuestionItem = {
      id: generateId('q'),
      number: currentQNum || `${questionCounter}`,
      text: finalText,
      marks: marks !== undefined ? marks : (isMcq ? 1 : 4),
      type: isMcq ? 'mcq' : 'subjective',
      options: isMcq ? options : undefined,
      mcqLayout: isMcq ? (options.length === 4 ? 'two-column' : 'inline') : undefined,
      answerHint,
    };

    currentSection.questions.push(questionItem);
    previousQuestion = questionItem;
    questionCounter++;
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      // Preserve paragraph breaks within a question
      if (currentQuestionBuffer.length > 0) {
        currentQuestionBuffer.push('');
      }
      continue;
    }

    // 1. Check if line is a section header
    if (isSectionHeader(trimmed)) {
      flushQuestionBuffer();

      // If current section already has questions, push it to sections array
      if (currentSection.questions.length > 0) {
        sections.push(currentSection);
      }

      // Check next line for section description/instructions
      let sectionDesc = '';
      if (i + 1 < lines.length && !isQuestionStarter(lines[i + 1]).isMatch && !isSectionHeader(lines[i + 1])) {
        // e.g. "All questions carry 4 marks each"
        if (/carry|each|compulsory|marks|answer|instructions/i.test(lines[i + 1])) {
          sectionDesc = lines[i + 1].trim();
          i++; // skip next line as it was consumed as description
        }
      }

      currentSection = {
        id: generateId('sec'),
        title: trimmed,
        description: sectionDesc,
        questions: [],
      };
      previousQuestion = null;
      continue;
    }

    // 2. Check if line is a choice "OR"
    if (trimmed.toUpperCase() === 'OR' || trimmed.toUpperCase() === '[OR]') {
      flushQuestionBuffer();
      isChoiceOrBlock = true;
      continue;
    }

    // 3. Check if line starts a new question
    const qStarter = isQuestionStarter(trimmed);
    if (qStarter.isMatch) {
      flushQuestionBuffer();
      currentQNum = qStarter.numStr || `${questionCounter}`;
      if (qStarter.restOfLine && qStarter.restOfLine.trim()) {
        currentQuestionBuffer.push(qStarter.restOfLine.trim());
      }
      continue;
    }

    // 4. Otherwise, continuation line of current question
    currentQuestionBuffer.push(trimmed);
  }

  // Flush any remaining question buffer
  flushQuestionBuffer();

  // Push final section if it contains questions
  if (currentSection.questions.length > 0) {
    sections.push(currentSection);
  }

  // If no sections were found at all, create a default section
  if (sections.length === 0) {
    sections.push({
      id: generateId('sec'),
      title: 'SECTION A',
      description: 'Answer all questions.',
      questions: [],
    });
  }

  return sections;
}

export interface DuplicateMatch {
  /** 0-based line index where the duplicate question starts */
  startLine: number;
  /** 0-based line index (inclusive) where the duplicate question block ends */
  endLine: number;
  /** 0-based line index of the first/original occurrence */
  originalStartLine: number;
  /** Display label e.g. "Q5" or "Line 14" */
  label: string;
  /** Display label of the first occurrence */
  originalLabel: string;
  /** Short snippet of the duplicated question stem */
  snippet: string;
}

function normalizeQuestionFingerprint(blockText: string): string {
  // Remove answer hints, marks tags, option prefixes? Keep options stripped so same question text flags duplicate
  const { cleanText: noAns } = extractAnswer(blockText);
  const { cleanText: stemOnly } = extractMcqOptions(noAns);
  const { cleanText: noMarks } = extractMarks(stemOnly);
  return noMarks
    .toLowerCase()
    .replace(/[\[\](){}.,?!:;'"`“”‘’\-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface RawQuestionBlock {
  startLine: number;
  endLine: number;
  label: string;
  rawLines: string[];
  fingerprint: string;
}

function collectRawQuestionBlocks(rawText: string): RawQuestionBlock[] {
  const lines = rawText.split(/\r?\n/);
  const blocks: RawQuestionBlock[] = [];

  let active: { startLine: number; label: string; rawLines: string[] } | null = null;
  let seq = 1;

  const commit = (endLine: number) => {
    if (!active) return;
    // Trim trailing blank lines from endLine
    let actualEnd = endLine;
    while (actualEnd > active.startLine && !lines[actualEnd]?.trim()) {
      actualEnd--;
    }
    const text = active.rawLines.join('\n').trim();
    if (text && text.toUpperCase() !== 'OR' && text.toUpperCase() !== '[OR]') {
      const fp = normalizeQuestionFingerprint(text);
      if (fp.length >= 6) {
        blocks.push({
          startLine: active.startLine,
          endLine: actualEnd,
          label: active.label,
          rawLines: active.rawLines,
          fingerprint: fp,
        });
      }
    }
    active = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      if (active) active.rawLines.push('');
      continue;
    }

    if (isSectionHeader(trimmed)) {
      commit(i - 1);
      continue;
    }

    if (trimmed.toUpperCase() === 'OR' || trimmed.toUpperCase() === '[OR]') {
      commit(i - 1);
      continue;
    }

    const starter = isQuestionStarter(trimmed);
    if (starter.isMatch) {
      commit(i - 1);
      const qLabel = starter.numStr ? `Q${starter.numStr}` : `Q${seq}`;
      seq++;
      active = {
        startLine: i,
        label: qLabel,
        rawLines: starter.restOfLine?.trim() ? [starter.restOfLine.trim()] : [],
      };
      continue;
    }

    if (active) {
      active.rawLines.push(trimmed);
    }
  }
  commit(lines.length - 1);
  return blocks;
}

/**
 * Detects duplicate question blocks inside the raw pasted/typed question text.
 * Ignores question numbers, marks tags like [2 Marks], and minor punctuation differences.
 */
export function detectDuplicatesInRawText(rawText: string): {
  duplicates: DuplicateMatch[];
  duplicateLineSet: Set<number>;
} {
  const duplicateLineSet = new Set<number>();
  const duplicates: DuplicateMatch[] = [];
  if (!rawText || !rawText.trim()) {
    return { duplicates, duplicateLineSet };
  }

  const blocks = collectRawQuestionBlocks(rawText);
  const firstSeen = new Map<string, RawQuestionBlock>();

  for (const block of blocks) {
    const prev = firstSeen.get(block.fingerprint);
    if (prev) {
      for (let ln = block.startLine; ln <= block.endLine; ln++) {
        duplicateLineSet.add(ln);
      }
      const snippet = block.rawLines
        .filter(Boolean)[0]
        ?.slice(0, 72) || block.fingerprint.slice(0, 72);
      duplicates.push({
        startLine: block.startLine,
        endLine: block.endLine,
        originalStartLine: prev.startLine,
        label: block.label,
        originalLabel: prev.label,
        snippet,
      });
    } else {
      firstSeen.set(block.fingerprint, block);
    }
  }

  return { duplicates, duplicateLineSet };
}

/** Removes all duplicate question blocks from raw text, preserving the first occurrence. */
export function removeDuplicateQuestionsFromRawText(rawText: string): string {
  const { duplicateLineSet } = detectDuplicatesInRawText(rawText);
  if (duplicateLineSet.size === 0) return rawText;

  const lines = rawText.split(/\r?\n/);
  const kept = lines.filter((_, idx) => !duplicateLineSet.has(idx));
  // Collapse 3+ consecutive blank lines down to 1 blank line
  return kept.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
