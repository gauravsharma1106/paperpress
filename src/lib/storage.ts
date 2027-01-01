import { ExamTemplate, SavedQuestionBankItem, QuestionItem, DifficultyLevel } from '@/types/exam';

const TEMPLATES_KEY = 'paperpress_saved_templates_v1';
const QUESTION_BANK_KEY = 'paperpress_question_bank_v1';

// ----------------- SAVED TEMPLATES -----------------

export function loadSavedTemplates(): ExamTemplate[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTemplatesList(list: ExamTemplate[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

export function addOrUpdateTemplate(template: ExamTemplate, customName?: string): ExamTemplate[] {
  const list = loadSavedTemplates();
  const nextTemplate: ExamTemplate = {
    ...template,
    id: template.id && template.id !== 'template_default' ? template.id : `tpl_${Date.now()}`,
    name: (customName || template.name || template.examTitle || 'Untitled Template').trim(),
  };

  const existingIdx = list.findIndex((t) => t.id === nextTemplate.id && t.name === nextTemplate.name);
  const updated =
    existingIdx >= 0
      ? list.map((t, idx) => (idx === existingIdx ? nextTemplate : t))
      : [{ ...nextTemplate, id: `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` }, ...list];

  saveTemplatesList(updated);
  return updated;
}

export function deleteSavedTemplate(id: string): ExamTemplate[] {
  const updated = loadSavedTemplates().filter((t) => t.id !== id);
  saveTemplatesList(updated);
  return updated;
}

// ----------------- QUESTION BANK -----------------

export function loadQuestionBank(): SavedQuestionBankItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(QUESTION_BANK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveQuestionBank(items: SavedQuestionBankItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(QUESTION_BANK_KEY, JSON.stringify(items));
  } catch {
    // ignore quota errors
  }
}

export function addQuestionToBank(
  question: QuestionItem,
  meta: { subject: string; gradeClass: string; chapter?: string; difficulty?: DifficultyLevel }
): SavedQuestionBankItem[] {
  const items = loadQuestionBank();
  const clonedQ: QuestionItem = JSON.parse(JSON.stringify(question));
  const newItem: SavedQuestionBankItem = {
    id: `qb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    question: clonedQ,
    subject: (meta.subject || 'General').trim(),
    gradeClass: (meta.gradeClass || 'All').trim(),
    chapter: (meta.chapter || clonedQ.chapter || 'General').trim(),
    difficulty: meta.difficulty || clonedQ.difficulty || 'medium',
    savedAt: new Date().toISOString(),
  };
  const updated = [newItem, ...items];
  saveQuestionBank(updated);
  return updated;
}

/**
 * Bulk-saves an array of questions into the Question Bank, skipping exact text duplicates.
 * Returns { updated, addedCount, skippedCount }.
 */
export function addQuestionsBatchToBank(
  questions: QuestionItem[],
  meta: { subject: string; gradeClass: string; chapter?: string; difficulty?: DifficultyLevel }
): { updated: SavedQuestionBankItem[]; addedCount: number; skippedCount: number } {
  const existing = loadQuestionBank();
  const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
  const seen = new Set(existing.map((i) => normalize(i.question.text)));

  const toAdd: SavedQuestionBankItem[] = [];
  let skippedCount = 0;

  for (let idx = 0; idx < questions.length; idx++) {
    const q = questions[idx];
    const key = normalize(q.text || '');
    if (!key || seen.has(key)) {
      skippedCount++;
      continue;
    }
    seen.add(key);
    toAdd.push({
      id: `qb_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      question: JSON.parse(JSON.stringify(q)),
      subject: (meta.subject || 'General').trim(),
      gradeClass: (meta.gradeClass || 'All').trim(),
      chapter: (meta.chapter || q.chapter || 'General').trim(),
      difficulty: meta.difficulty || q.difficulty || 'medium',
      savedAt: new Date().toISOString(),
    });
  }

  const updated = [...toAdd, ...existing];
  saveQuestionBank(updated);
  return { updated, addedCount: toAdd.length, skippedCount };
}

export function deleteFromQuestionBank(id: string): SavedQuestionBankItem[] {
  const updated = loadQuestionBank().filter((i) => i.id !== id);
  saveQuestionBank(updated);
  return updated;
}

export function exportJsonDownload(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
