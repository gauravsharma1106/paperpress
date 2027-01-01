import {
  ExamTemplate,
  SavedQuestionBankItem,
  QuestionBankFolder,
  QuestionItem,
  DifficultyLevel,
} from '@/types/exam';

const TEMPLATES_KEY = 'paperpress_saved_templates_v1';
const QUESTION_BANK_KEY = 'paperpress_question_bank_v1';
const QUESTION_FOLDERS_KEY = 'paperpress_question_folders_v1';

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

  const existingIdx = list.findIndex(
    (t) => t.id === nextTemplate.id && t.name === nextTemplate.name
  );
  const updated =
    existingIdx >= 0
      ? list.map((t, idx) => (idx === existingIdx ? nextTemplate : t))
      : [
          { ...nextTemplate, id: `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` },
          ...list,
        ];

  saveTemplatesList(updated);
  return updated;
}

export function deleteSavedTemplate(id: string): ExamTemplate[] {
  const updated = loadSavedTemplates().filter((t) => t.id !== id);
  saveTemplatesList(updated);
  return updated;
}

// ----------------- NESTED QUESTION BANK FOLDERS -----------------

export function loadQuestionFolders(): QuestionBankFolder[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(QUESTION_FOLDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveQuestionFolders(folders: QuestionBankFolder[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(QUESTION_FOLDERS_KEY, JSON.stringify(folders));
  } catch {
    // ignore quota errors
  }
}

export function createQuestionFolder(
  name: string,
  parentId: string | null = null
): { folder: QuestionBankFolder; folders: QuestionBankFolder[] } {
  const clean = name.trim();
  const existing = loadQuestionFolders();
  const duplicate = existing.find(
    (f) => f.parentId === parentId && f.name.toLowerCase() === clean.toLowerCase()
  );
  if (duplicate) {
    return { folder: duplicate, folders: existing };
  }
  const folder: QuestionBankFolder = {
    id: `fld_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: clean || 'New Folder',
    parentId,
    createdAt: new Date().toISOString(),
  };
  const updated = [...existing, folder];
  saveQuestionFolders(updated);
  return { folder, folders: updated };
}

export function renameQuestionFolder(id: string, name: string): QuestionBankFolder[] {
  const clean = name.trim();
  if (!clean) return loadQuestionFolders();
  const updated = loadQuestionFolders().map((f) => (f.id === id ? { ...f, name: clean } : f));
  saveQuestionFolders(updated);
  return updated;
}

/** Collects a folder ID and all of its descendant subfolder IDs */
export function getDescendantFolderIds(
  folderId: string,
  folders: QuestionBankFolder[]
): Set<string> {
  const set = new Set<string>([folderId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const f of folders) {
      if (f.parentId && set.has(f.parentId) && !set.has(f.id)) {
        set.add(f.id);
        changed = true;
      }
    }
  }
  return set;
}

/** Deletes a folder (and optionally moves its questions to parent or deletes nested folders) */
export function deleteQuestionFolder(id: string): {
  folders: QuestionBankFolder[];
  items: SavedQuestionBankItem[];
} {
  const folders = loadQuestionFolders();
  const target = folders.find((f) => f.id === id);
  const toRemove = getDescendantFolderIds(id, folders);
  const nextFolders = folders.filter((f) => !toRemove.has(f.id));
  saveQuestionFolders(nextFolders);

  const fallbackParent = target?.parentId || null;
  const nextItems = loadQuestionBank().map((item) =>
    item.folderId && toRemove.has(item.folderId) ? { ...item, folderId: fallbackParent } : item
  );
  saveQuestionBank(nextItems);
  return { folders: nextFolders, items: nextItems };
}

/** Returns ordered breadcrumb ancestors from root down to folderId */
export function getFolderPath(
  folderId: string | null | undefined,
  folders: QuestionBankFolder[]
): QuestionBankFolder[] {
  if (!folderId) return [];
  const byId = new Map(folders.map((f) => [f.id, f]));
  const chain: QuestionBankFolder[] = [];
  let cur: QuestionBankFolder | undefined = byId.get(folderId);
  const seen = new Set<string>();
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    chain.unshift(cur);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return chain;
}

export function formatFolderPathLabel(
  folderId: string | null | undefined,
  folders: QuestionBankFolder[]
): string {
  const path = getFolderPath(folderId, folders);
  return path.map((f) => f.name).join(' / ');
}

/** Ensures a nested slash path like "Class X / English / First Flight / Dust of Snow" exists */
export function ensureFolderPath(pathSegments: string[]): {
  folderId: string | null;
  folders: QuestionBankFolder[];
} {
  let parentId: string | null = null;
  let folders = loadQuestionFolders();
  for (const raw of pathSegments) {
    const seg = raw.trim();
    if (!seg) continue;
    const res = createQuestionFolder(seg, parentId);
    folders = res.folders;
    parentId = res.folder.id;
  }
  return { folderId: parentId, folders };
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
  meta: {
    subject: string;
    gradeClass: string;
    chapter?: string;
    difficulty?: DifficultyLevel;
    folderId?: string | null;
  }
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
    folderId: meta.folderId ?? null,
    savedAt: new Date().toISOString(),
  };
  const updated = [newItem, ...items];
  saveQuestionBank(updated);
  return updated;
}

/**
 * Bulk-saves an array of questions into the Question Bank (inside an optional folder),
 * skipping exact text duplicates inside the SAME folder (or globally if no folder).
 */
export function addQuestionsBatchToBank(
  questions: QuestionItem[],
  meta: {
    subject: string;
    gradeClass: string;
    chapter?: string;
    difficulty?: DifficultyLevel;
    folderId?: string | null;
  }
): { updated: SavedQuestionBankItem[]; addedCount: number; skippedCount: number } {
  const existing = loadQuestionBank();
  const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
  const targetFolder = meta.folderId ?? null;
  const seen = new Set(
    existing
      .filter((i) => (i.folderId ?? null) === targetFolder)
      .map((i) => normalize(i.question.text))
  );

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
      folderId: targetFolder,
      savedAt: new Date().toISOString(),
    });
  }

  const updated = [...toAdd, ...existing];
  saveQuestionBank(updated);
  return { updated, addedCount: toAdd.length, skippedCount };
}

export function moveQuestionToFolder(
  questionBankId: string,
  folderId: string | null
): SavedQuestionBankItem[] {
  const updated = loadQuestionBank().map((i) =>
    i.id === questionBankId ? { ...i, folderId } : i
  );
  saveQuestionBank(updated);
  return updated;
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
