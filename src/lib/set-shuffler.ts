import { ExamPaper, ExamSection, PaperSetCode, QuestionItem } from '@/types/exam';

/** Deterministic PRNG (Mulberry32) so Set A/B/C/D are reproducible */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function extractCorrectKeyFromHint(hint?: string): string | null {
  if (!hint) return null;
  const m = hint.match(/\(?([A-Ea-e])\)?/);
  return m ? m[1].toUpperCase() : null;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E'];

const SET_SEEDS: Record<PaperSetCode, number> = {
  A: 101,
  B: 2027,
  C: 4099,
  D: 8191,
};

/**
 * Generates a shuffled paper variant (Set A/B/C/D) keeping sections intact,
 * shuffling question order inside each section and MCQ option order, and
 * accurately remapping answer hints + OMR answer key.
 */
export function generatePaperSet(basePaper: ExamPaper, setCode: PaperSetCode): ExamPaper {
  const rng = mulberry32(SET_SEEDS[setCode] + basePaper.sections.length * 17);
  const newAnswerKey: Record<number, string> = {};
  let runningQ = 1;
  let runningMcqIdx = 1;

  const shuffledSections: ExamSection[] = basePaper.sections.map((sec) => {
    const clonedQs: QuestionItem[] = sec.questions.map((q) => JSON.parse(JSON.stringify(q)));
    const reordered = setCode === 'A' ? clonedQs : shuffleWithRng(clonedQs, rng);

    const processed = reordered.map((q) => {
      const nextNum = `${runningQ++}`;
      let nextOptions = q.options;
      let nextHint = q.answerHint;

      if (q.type === 'mcq' && q.options && q.options.length >= 2) {
        const originalCorrectKey = extractCorrectKeyFromHint(q.answerHint);
        const origOptions = q.options.map((o) => ({
          ...o,
          isCorrect: originalCorrectKey ? o.key.toUpperCase() === originalCorrectKey : false,
        }));

        const shuffledOpts = setCode === 'A' ? origOptions : shuffleWithRng(origOptions, rng);
        nextOptions = shuffledOpts.map((o, idx) => ({
          key: OPTION_KEYS[idx] || String.fromCharCode(65 + idx),
          text: o.text,
        }));

        const newCorrectIdx = shuffledOpts.findIndex((o) => o.isCorrect);
        if (newCorrectIdx >= 0) {
          const newKey = OPTION_KEYS[newCorrectIdx];
          newAnswerKey[runningMcqIdx] = newKey;
          nextHint = `(${newKey.toLowerCase()}) ${shuffledOpts[newCorrectIdx].text}`;
        }
        runningMcqIdx++;
      }

      return {
        ...q,
        number: nextNum,
        options: nextOptions,
        answerHint: nextHint,
      };
    });

    return {
      ...sec,
      questions: processed,
    };
  });

  const existingOmr = basePaper.omr;
  const setAnswerKeys = {
    ...(existingOmr?.setAnswerKeys || {}),
    [setCode]: Object.keys(newAnswerKey).length > 0 ? newAnswerKey : existingOmr?.answerKey || {},
  };

  return {
    ...basePaper,
    setCode,
    sections: shuffledSections,
    omr: existingOmr
      ? {
          ...existingOmr,
          answerKey:
            Object.keys(newAnswerKey).length > 0 ? newAnswerKey : existingOmr.answerKey,
          setAnswerKeys,
        }
      : undefined,
    updatedAt: new Date().toISOString(),
  };
}

/** Builds all 4 set answer keys at once for batch OMR grading */
export function buildAllSetAnswerKeys(
  basePaper: ExamPaper
): Partial<Record<PaperSetCode, Record<number, string>>> {
  const keys: Partial<Record<PaperSetCode, Record<number, string>>> = {};
  (['A', 'B', 'C', 'D'] as PaperSetCode[]).forEach((code) => {
    const variant = generatePaperSet(basePaper, code);
    if (variant.omr?.setAnswerKeys?.[code]) {
      keys[code] = variant.omr.setAnswerKeys[code];
    } else {
      const k: Record<number, string> = {};
      let idx = 1;
      variant.sections.forEach((sec) => {
        sec.questions.forEach((q) => {
          if (q.type === 'mcq') {
            const key = extractCorrectKeyFromHint(q.answerHint);
            if (key) k[idx] = key;
            idx++;
          }
        });
      });
      keys[code] = k;
    }
  });
  return keys;
}

/** Renumbers questions continuously across the whole paper or restarting per section */
export function renumberSections(
  sections: ExamSection[],
  mode: 'continuous' | 'per-section'
): ExamSection[] {
  let globalNum = 1;
  return sections.map((sec) => {
    let secNum = 1;
    return {
      ...sec,
      questions: sec.questions.map((q) => ({
        ...q,
        number: `${mode === 'continuous' ? globalNum++ : secNum++}`,
      })),
    };
  });
}
