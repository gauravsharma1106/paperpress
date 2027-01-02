import {
  ExamPaper,
  ExamTemplate,
  QuestionBankFolder,
  SavedQuestionBankItem,
} from '@/types/exam';
import { getSupabaseClient } from './supabase';
import {
  loadQuestionBank,
  loadQuestionFolders,
  loadSavedTemplates,
  normalizeBankQuestionFingerprint,
  saveQuestionBank,
  saveQuestionFolders,
  saveTemplatesList,
} from './storage';

export interface CloudPaperRow {
  id: string;
  user_id: string;
  title: string;
  mode: string;
  data: ExamPaper;
  updated_at: string;
  created_at: string;
}

// ---------------- PAPERS ----------------

export async function listCloudPapers(userId: string): Promise<CloudPaperRow[]> {
  const sb = getSupabaseClient();
  if (!sb) return [];
  const { data, error } = await sb
    .from('paperpress_papers')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data as CloudPaperRow[]) || [];
}

export async function upsertCloudPaper(userId: string, paper: ExamPaper): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Supabase is not configured.');
  const now = new Date().toISOString();
  const payload = {
    id: paper.id,
    user_id: userId,
    title: paper.template.examTitle || paper.title || 'Untitled Exam',
    mode: paper.mode || 'standard',
    data: { ...paper, updatedAt: now },
    updated_at: now,
  };
  const { error } = await sb
    .from('paperpress_papers')
    .upsert(payload, { onConflict: 'user_id,id' });
  if (error) throw error;
}

export async function deleteCloudPaper(userId: string, paperId: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Supabase is not configured.');
  const { error } = await sb
    .from('paperpress_papers')
    .delete()
    .eq('user_id', userId)
    .eq('id', paperId);
  if (error) throw error;
}

// ---------------- FULL WORKSPACE SYNC (TEMPLATES + FOLDERS + BANK) ----------------

export async function pushLocalLibraryToCloud(userId: string): Promise<{
  templates: number;
  folders: number;
  bankItems: number;
}> {
  const sb = getSupabaseClient();
  if (!sb) return { templates: 0, folders: 0, bankItems: 0 };

  const templates = loadSavedTemplates();
  const folders = loadQuestionFolders();
  const bankItems = loadQuestionBank();

  const tasks: Promise<unknown>[] = [];

  if (templates.length > 0) {
    const rows = templates.map((t) => ({
      id: t.id,
      user_id: userId,
      name: t.name || t.examTitle || 'Template',
      data: t,
      updated_at: new Date().toISOString(),
    }));
    tasks.push(
      Promise.resolve(
        sb.from('paperpress_templates').upsert(rows, { onConflict: 'user_id,id' })
      )
    );
  }

  if (folders.length > 0) {
    const rows = folders.map((f) => ({
      id: f.id,
      user_id: userId,
      name: f.name,
      parent_id: f.parentId,
      created_at: f.createdAt || new Date().toISOString(),
    }));
    tasks.push(
      Promise.resolve(
        sb.from('paperpress_bank_folders').upsert(rows, { onConflict: 'user_id,id' })
      )
    );
  }

  if (bankItems.length > 0) {
    const seen = new Set<string>();
    const rows: Array<{
      id: string;
      user_id: string;
      folder_id: string | null;
      fingerprint: string;
      subject: string;
      grade_class: string;
      chapter: string;
      difficulty: string;
      question: SavedQuestionBankItem['question'];
      saved_at: string;
    }> = [];

    for (const i of bankItems) {
      const fp = normalizeBankQuestionFingerprint(i.question?.text || '');
      if (!fp || seen.has(fp)) continue;
      seen.add(fp);
      rows.push({
        id: i.id,
        user_id: userId,
        folder_id: i.folderId ?? null,
        fingerprint: fp,
        subject: i.subject || 'General',
        grade_class: i.gradeClass || 'All',
        chapter: i.chapter || 'General',
        difficulty: i.difficulty || 'medium',
        question: i.question,
        saved_at: i.savedAt || new Date().toISOString(),
      });
    }

    // Upload bank items in parallel chunks of 50 so large banks stay fast & reliable
    const CHUNK = 50;
    for (let idx = 0; idx < rows.length; idx += CHUNK) {
      const slice = rows.slice(idx, idx + CHUNK);
      tasks.push(
        Promise.resolve(
          sb
            .from('paperpress_bank_items')
            .upsert(slice, { onConflict: 'user_id,fingerprint', ignoreDuplicates: true })
        )
      );
    }
  }

  if (tasks.length > 0) {
    await Promise.all(tasks);
  }

  return { templates: templates.length, folders: folders.length, bankItems: bankItems.length };
}

export async function pullCloudLibraryToLocal(userId: string): Promise<{
  templates: ExamTemplate[];
  folders: QuestionBankFolder[];
  bankItems: SavedQuestionBankItem[];
}> {
  const sb = getSupabaseClient();
  if (!sb) {
    return {
      templates: loadSavedTemplates(),
      folders: loadQuestionFolders(),
      bankItems: loadQuestionBank(),
    };
  }

  const [tplRes, fldRes, itemRes] = await Promise.all([
    sb.from('paperpress_templates').select('*').eq('user_id', userId),
    sb.from('paperpress_bank_folders').select('*').eq('user_id', userId),
    sb.from('paperpress_bank_items').select('*').eq('user_id', userId),
  ]);

  const templates: ExamTemplate[] = (tplRes.data || []).map((r) => r.data as ExamTemplate);
  const folders: QuestionBankFolder[] = (fldRes.data || []).map((r) => ({
    id: r.id,
    name: r.name,
    parentId: r.parent_id,
    createdAt: r.created_at,
  }));
  const bankItems: SavedQuestionBankItem[] = (itemRes.data || []).map((r) => ({
    id: r.id,
    question: r.question,
    subject: r.subject,
    gradeClass: r.grade_class,
    chapter: r.chapter,
    difficulty: r.difficulty,
    folderId: r.folder_id,
    savedAt: r.saved_at,
  }));

  if (templates.length > 0) saveTemplatesList(templates);
  if (folders.length > 0) saveQuestionFolders(folders);
  if (bankItems.length > 0) saveQuestionBank(bankItems);

  return { templates, folders, bankItems };
}

// ---------------- REALTIME SUBSCRIPTIONS ----------------

export function subscribeToUserRealtime(
  userId: string,
  callbacks: {
    onPaperChange?: () => void;
    onLibraryChange?: () => void;
  }
): () => void {
  const sb = getSupabaseClient();
  if (!sb) return () => {};

  const channel = sb
    .channel(`paperpress-sync-${userId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'paperpress_papers',
        filter: `user_id=eq.${userId}`,
      },
      () => callbacks.onPaperChange?.()
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'paperpress_templates',
        filter: `user_id=eq.${userId}`,
      },
      () => callbacks.onLibraryChange?.()
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'paperpress_bank_folders',
        filter: `user_id=eq.${userId}`,
      },
      () => callbacks.onLibraryChange?.()
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'paperpress_bank_items',
        filter: `user_id=eq.${userId}`,
      },
      () => callbacks.onLibraryChange?.()
    )
    .subscribe();

  return () => {
    sb.removeChannel(channel);
  };
}
