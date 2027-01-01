import { createClient } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured } from './supabase';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  school_name: string;
  role: 'user' | 'admin';
  status: 'active' | 'suspended';
  created_at: string;
  last_seen_at: string;
  updated_at?: string;
}

export interface AdminUserRow extends UserProfile {
  paper_count: number;
  template_count: number;
  bank_count: number;
}

export interface AdminStats {
  total_users: number;
  active_users: number;
  suspended_users: number;
  total_admins: number;
  total_papers: number;
  total_templates: number;
  total_bank_items: number;
  new_users_7d: number;
}

export interface AdminPaperRow {
  id: string;
  user_id: string;
  owner_email: string;
  owner_name: string;
  title: string;
  mode: string;
  subject: string;
  updated_at: string;
  created_at: string;
}

export async function fetchOwnProfile(userId: string): Promise<UserProfile | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb
    .from('paperpress_profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) return null;
  return (data as UserProfile) || null;
}

export async function touchLastSeen(): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  try {
    await sb.rpc('paperpress_touch_seen');
  } catch {
    // ignore if schema hasn't been upgraded yet
  }
}

export async function fetchAdminStats(): Promise<AdminStats> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Supabase is not configured.');
  const { data, error } = await sb.rpc('admin_get_stats');
  if (error) throw error;
  return data as AdminStats;
}

export async function fetchAdminUsers(): Promise<AdminUserRow[]> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Supabase is not configured.');
  const { data, error } = await sb.rpc('admin_list_users');
  if (error) throw error;
  return ((data as AdminUserRow[]) || []).map((u) => ({
    ...u,
    paper_count: Number(u.paper_count || 0),
    template_count: Number(u.template_count || 0),
    bank_count: Number(u.bank_count || 0),
  }));
}

export async function adminUpdateUser(params: {
  targetUserId: string;
  role?: 'user' | 'admin';
  status?: 'active' | 'suspended';
  fullName?: string;
  schoolName?: string;
}): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Supabase is not configured.');
  const { error } = await sb.rpc('admin_update_user', {
    target_user_id: params.targetUserId,
    new_role: params.role ?? null,
    new_status: params.status ?? null,
    new_full_name: params.fullName ?? null,
    new_school_name: params.schoolName ?? null,
  });
  if (error) throw error;
}

export async function adminDeleteUser(targetUserId: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Supabase is not configured.');
  const { error } = await sb.rpc('admin_delete_user', {
    target_user_id: targetUserId,
  });
  if (error) throw error;
}

export async function fetchAdminAllPapers(filterUserId?: string): Promise<AdminPaperRow[]> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Supabase is not configured.');
  const { data, error } = await sb.rpc('admin_list_all_papers', {
    filter_user_id: filterUserId ?? null,
  });
  if (error) throw error;
  return (data as AdminPaperRow[]) || [];
}

export async function adminDeletePaper(targetUserId: string, targetPaperId: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Supabase is not configured.');
  const { error } = await sb.rpc('admin_delete_paper', {
    target_user_id: targetUserId,
    target_paper_id: targetPaperId,
  });
  if (error) throw error;
}

/**
 * Creates a new user account in Supabase using an ephemeral non-persisting client
 * so the currently signed-in admin is NEVER logged out.
 */
export async function adminCreateTeacherAccount(params: {
  email: string;
  password: string;
  fullName: string;
  schoolName: string;
}): Promise<{ needsConfirmation: boolean }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  if (!isSupabaseConfigured || !url || !anonKey) {
    throw new Error('Supabase is not configured.');
  }

  const ephemeral = createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: `paperpress-admin-ephemeral-${Date.now()}`,
    },
  });

  const { data, error } = await ephemeral.auth.signUp({
    email: params.email.trim(),
    password: params.password,
    options: {
      data: {
        full_name: params.fullName.trim(),
        school_name: params.schoolName.trim(),
      },
    },
  });
  if (error) throw error;
  return { needsConfirmation: !data.session };
}

export function subscribeToAdminRealtime(onChange: () => void): () => void {
  const sb = getSupabaseClient();
  if (!sb) return () => {};

  const channel = sb
    .channel('paperpress-admin-live')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'paperpress_profiles' },
      () => onChange()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'paperpress_papers' },
      () => onChange()
    )
    .subscribe();

  return () => {
    sb.removeChannel(channel);
  };
}

export function exportUsersCsv(users: AdminUserRow[]): void {
  const header = [
    'Full Name',
    'Email',
    'School / Institute',
    'Role',
    'Status',
    'Papers',
    'Templates',
    'Bank Questions',
    'Joined',
    'Last Active',
  ];
  const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [
    header.map(esc).join(','),
    ...users.map((u) =>
      [
        u.full_name,
        u.email,
        u.school_name,
        u.role,
        u.status,
        u.paper_count,
        u.template_count,
        u.bank_count,
        new Date(u.created_at).toISOString(),
        new Date(u.last_seen_at).toISOString(),
      ]
        .map(esc)
        .join(',')
    ),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `paperpress_users_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
