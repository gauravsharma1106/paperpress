import { ExamPaper } from '@/types/exam';

export interface PaperHealthIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  message: string;
}

/**
 * Checks common exam-authoring mistakes before printing or distributing.
 */
export function checkPaperHealth(paper: ExamPaper): PaperHealthIssue[] {
  const issues: PaperHealthIssue[] = [];
  const { template, sections, omr } = paper;

  const totalQuestions = sections.reduce((s, sec) => s + sec.questions.length, 0);
  if (totalQuestions === 0) {
    issues.push({
      id: 'no-questions',
      severity: 'error',
      message: 'This paper has no questions yet.',
    });
    return issues;
  }

  // Marks mismatch check
  const allocated = sections.reduce(
    (sum, sec) => sum + sec.questions.reduce((qs, q) => qs + (q.marks || 0), 0),
    0
  );
  if (template.metadata.maxMarks > 0 && allocated !== template.metadata.maxMarks) {
    const diff = template.metadata.maxMarks - allocated;
    issues.push({
      id: 'marks-mismatch',
      severity: 'warning',
      message: `Allocated marks (${allocated}) differ from Maximum Marks (${template.metadata.maxMarks}) by ${
        diff > 0 ? `${diff} remaining` : `${Math.abs(diff)} over`
      }.`,
    });
  }

  // Empty sections
  sections.forEach((sec) => {
    if (sec.questions.length === 0) {
      issues.push({
        id: `empty-${sec.id}`,
        severity: 'warning',
        message: `"${sec.title}" has no questions.`,
      });
    }
    sec.questions.forEach((q) => {
      if (!q.text.trim()) {
        issues.push({
          id: `blank-${q.id}`,
          severity: 'error',
          message: `Q${q.number} in ${sec.title} has empty text.`,
        });
      }
      if (q.type === 'mcq' && (!q.options || q.options.length < 2)) {
        issues.push({
          id: `opts-${q.id}`,
          severity: 'warning',
          message: `Q${q.number} is marked as MCQ but has fewer than 2 options.`,
        });
      }
    });
  });

  // Watermark contrast warning
  if (
    template.styling.watermarkText &&
    template.styling.watermarkOpacity > 0.14 &&
    !template.styling.lowInkMode
  ) {
    issues.push({
      id: 'watermark-dark',
      severity: 'info',
      message: `Watermark opacity (${Math.round(
        template.styling.watermarkOpacity * 100
      )}%) may reduce readability on photocopies.`,
    });
  }

  // OMR answer key completeness check
  if (paper.mode === 'omr' && omr) {
    const missingKeys: number[] = [];
    for (let i = 1; i <= omr.questionCount; i++) {
      if (!omr.answerKey[i]) missingKeys.push(i);
    }
    if (missingKeys.length > 0 && missingKeys.length === omr.questionCount) {
      issues.push({
        id: 'omr-no-keys',
        severity: 'warning',
        message: 'OMR Answer Key is empty. Set keys in step 5 before auto-grading.',
      });
    } else if (missingKeys.length > 0) {
      issues.push({
        id: 'omr-partial-keys',
        severity: 'info',
        message: `${missingKeys.length} OMR question(s) have no answer key set.`,
      });
    }
  }

  return issues;
}
