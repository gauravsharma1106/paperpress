'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';
import {
  AdminPaperRow,
  AdminStats,
  AdminUserRow,
  adminCreateTeacherAccount,
  adminDeletePaper,
  adminDeleteUser,
  adminUpdateUser,
  exportUsersCsv,
  fetchAdminAllPapers,
  fetchAdminStats,
  fetchAdminUsers,
  subscribeToAdminRealtime,
} from '@/lib/admin-api';
import {
  ArrowLeft,
  ShieldCheck,
  Users,
  FileText,
  Bookmark,
  Database,
  RefreshCw,
  Search,
  UserPlus,
  Download,
  Trash2,
  Ban,
  CheckCircle2,
  Pencil,
  X,
  AlertCircle,
  Settings,
  ShieldOff,
  FolderOpen,
  Copy,
  Check,
} from 'lucide-react';

export default function AdminPanelPage() {
  const { user, profile, isAdmin, loading: authLoading, configured, openAuthModal } = useAuth();

  const [tab, setTab] = useState<'users' | 'papers' | 'settings'>('users');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [papers, setPapers] = useState<AdminPaperRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'user'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [paperSearch, setPaperSearch] = useState('');
  const [paperOwnerFilter, setPaperOwnerFilter] = useState<AdminUserRow | null>(null);

  // Modals
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSchool, setNewSchool] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [creating, setCreating] = useState(false);

  const [editTarget, setEditTarget] = useState<AdminUserRow | null>(null);
  const [editName, setEditName] = useState('');
  const [editSchool, setEditSchool] = useState('');

  const [copiedSql, setCopiedSql] = useState(false);

  const flash = useCallback((msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    setBusy(true);
    setError(null);
    try {
      const [s, u, p] = await Promise.all([
        fetchAdminStats(),
        fetchAdminUsers(),
        fetchAdminAllPapers(),
      ]);
      setStats(s);
      setUsers(u);
      setPapers(p);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load admin data. Make sure you ran the updated supabase/schema.sql.'
      );
    } finally {
      setBusy(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    loadAll();
    const unsub = subscribeToAdminRealtime(() => {
      loadAll();
    });
    return () => unsub();
  }, [isAdmin, loadAll]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        (u.full_name || '').toLowerCase().includes(q) ||
        (u.school_name || '').toLowerCase().includes(q)
      );
    });
  }, [users, search, roleFilter, statusFilter]);

  const filteredPapers = useMemo(() => {
    const q = paperSearch.trim().toLowerCase();
    return papers.filter((p) => {
      if (paperOwnerFilter && p.user_id !== paperOwnerFilter.id) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.owner_email.toLowerCase().includes(q) ||
        (p.owner_name || '').toLowerCase().includes(q) ||
        (p.subject || '').toLowerCase().includes(q)
      );
    });
  }, [papers, paperSearch, paperOwnerFilter]);

  const handleToggleRole = async (u: AdminUserRow) => {
    const nextRole = u.role === 'admin' ? 'user' : 'admin';
    if (u.id === user?.id) {
      setError('You cannot demote your own admin account.');
      return;
    }
    if (!confirm(`Change ${u.full_name || u.email} to "${nextRole === 'admin' ? 'Admin' : 'Teacher'}"?`)) {
      return;
    }
    setError(null);
    try {
      await adminUpdateUser({ targetUserId: u.id, role: nextRole });
      flash(`Updated role for ${u.email} → ${nextRole}`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Role update failed.');
    }
  };

  const handleToggleStatus = async (u: AdminUserRow) => {
    const nextStatus = u.status === 'active' ? 'suspended' : 'active';
    if (u.id === user?.id) {
      setError('You cannot suspend your own admin account.');
      return;
    }
    if (
      !confirm(
        nextStatus === 'suspended'
          ? `Suspend ${u.full_name || u.email}? They will be signed out and blocked from cloud sync.`
          : `Re-activate ${u.full_name || u.email}?`
      )
    ) {
      return;
    }
    setError(null);
    try {
      await adminUpdateUser({ targetUserId: u.id, status: nextStatus });
      flash(`Account ${nextStatus}: ${u.email}`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleDeleteUser = async (u: AdminUserRow) => {
    if (u.id === user?.id) {
      setError('You cannot delete your own admin account.');
      return;
    }
    if (
      !confirm(
        `PERMANENTLY delete "${u.full_name || u.email}" and ALL their cloud papers, templates, and question bank items?`
      )
    ) {
      return;
    }
    setError(null);
    try {
      await adminDeleteUser(u.id);
      flash(`Deleted user ${u.email}`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setError(null);
    try {
      await adminUpdateUser({
        targetUserId: editTarget.id,
        fullName: editName.trim(),
        schoolName: editSchool.trim(),
      });
      flash(`Updated profile for ${editTarget.email}`);
      setEditTarget(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update profile.');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const { needsConfirmation } = await adminCreateTeacherAccount({
        email: newEmail,
        password: newPassword,
        fullName: newName,
        schoolName: newSchool,
      });
      setCreateOpen(false);
      setNewName('');
      setNewSchool('');
      setNewEmail('');
      setNewPassword('');
      flash(
        needsConfirmation
          ? 'Teacher account created! Confirmation email sent.'
          : 'Teacher account created and ready to sign in.'
      );
      setTimeout(() => loadAll(), 600);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create user.');
    } finally {
      setCreating(false);
    }
  };

  const handleDeletePaper = async (p: AdminPaperRow) => {
    if (!confirm(`Delete cloud paper "${p.title}" owned by ${p.owner_email}?`)) return;
    setError(null);
    try {
      await adminDeletePaper(p.user_id, p.id);
      flash(`Deleted paper "${p.title}"`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete paper.');
    }
  };

  const promoteSql = `update public.paperpress_profiles\nset role = 'admin', status = 'active'\nwhere lower(email) = lower('${user?.email || 'you@example.com'}');`;

  const copySql = async () => {
    try {
      await navigator.clipboard.writeText(promoteSql);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#f2efe9] text-[#1c1917] flex flex-col pb-safe">
      {/* Header */}
      <header className="sticky top-0 z-40 pt-safe bg-[#fffefc]/95 backdrop-blur-sm border-b border-[#e0dbd1]">
        <div className="max-w-[1320px] mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-xs font-medium text-[#1c1917] flex-shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Studio</span>
            </Link>
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded bg-[#b44c2a] text-white flex items-center justify-center flex-shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="leading-tight min-w-0">
                <h1 className="font-display font-bold text-base sm:text-lg truncate">
                  PaperPress Admin
                </h1>
              </div>
            </div>
          </div>

          {isAdmin && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={loadAll}
                disabled={busy}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-xs font-medium"
                title="Refresh data"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
              <button
                onClick={() => exportUsersCsv(users)}
                disabled={users.length === 0}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-xs font-medium disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
              <button
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#1b365d] hover:bg-[#142847] text-white text-xs font-semibold"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Add Teacher</span>
                <span className="sm:hidden">Add</span>
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-3 sm:px-6 py-5 space-y-5">
        {/* Guard states */}
        {!configured ? (
          <div className="max-w-lg mx-auto bg-[#fffefc] border border-[#dcd6ca] rounded-xl p-6 space-y-3 text-sm">
            <div className="flex items-center gap-2 text-[#b44c2a] font-semibold">
              <AlertCircle className="w-5 h-5" />
              <span>Supabase is not configured</span>
            </div>
            <p className="text-xs text-[#57534e] leading-relaxed">
              Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in Vercel Environment Variables and run <code>supabase/schema.sql</code> in Supabase SQL Editor.
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1b365d] text-white text-xs font-semibold"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to PaperPress
            </Link>
          </div>
        ) : authLoading ? (
          <div className="text-center py-16 text-sm text-[#78716c]">Checking admin session...</div>
        ) : !user ? (
          <div className="max-w-md mx-auto bg-[#fffefc] border border-[#dcd6ca] rounded-xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-[#eef2f6] text-[#1b365d] flex items-center justify-center mx-auto">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-xl font-bold">Admin Sign In Required</h2>
              <p className="text-xs text-[#57534e]">
                Sign in with your administrator account to manage registered teachers, roles, and cloud papers.
              </p>
            </div>
            <button
              onClick={() => openAuthModal('Sign in with your admin account to access the Admin Panel.')}
              className="w-full py-2.5 rounded-lg bg-[#1b365d] hover:bg-[#142847] text-white text-sm font-semibold"
            >
              Sign In
            </button>
          </div>
        ) : !isAdmin ? (
          <div className="max-w-lg mx-auto bg-[#fffefc] border border-[#dcd6ca] rounded-xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-[#fdf4ee] text-[#b44c2a] flex items-center justify-center flex-shrink-0">
                <ShieldOff className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-xl font-bold">Admin access required</h2>
                <p className="text-xs text-[#57534e]">
                  You are signed in as <strong>{user.email}</strong> (role:{' '}
                  <strong>{profile?.role || 'not found'}</strong>).
                </p>
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#f8f5ef] border border-[#e0dbd1] text-xs space-y-2">
              <p className="text-[#44403c]">
                If you are the database owner, make sure you ran the updated{' '}
                <code>supabase/schema.sql</code> in Supabase SQL Editor, or promote your email directly:
              </p>
              <pre className="p-2.5 rounded bg-[#1c1917] text-[#f2efe9] text-[11px] overflow-x-auto">
                {promoteSql}
              </pre>
              <button
                onClick={copySql}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#d6d0c4] bg-white text-[11px] font-medium"
              >
                {copiedSql ? <Check className="w-3 h-3 text-[#2d6a4f]" /> : <Copy className="w-3 h-3" />}
                {copiedSql ? 'Copied!' : 'Copy SQL'}
              </button>
            </div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1b365d] text-white text-xs font-semibold"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to PaperPress
            </Link>
          </div>
        ) : (
          <>
            {/* Alerts */}
            {notice && (
              <div className="px-4 py-2.5 rounded-lg bg-[#edf5f0] border border-[#b7dcc6] text-xs text-[#2d6a4f] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>{notice}</span>
              </div>
            )}
            {error && (
              <div className="px-4 py-2.5 rounded-lg bg-[#fef2f2] border border-[#f5c2c2] text-xs text-[#8a1c1c] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{error}</span>
                </div>
                <button onClick={() => setError(null)} className="p-0.5">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {[
                {
                  label: 'Total Users',
                  value: stats?.total_users ?? 0,
                  sub: `+${stats?.new_users_7d ?? 0} this week`,
                  icon: Users,
                  accent: 'text-[#1b365d]',
                },
                {
                  label: 'Active',
                  value: stats?.active_users ?? 0,
                  sub: `${stats?.suspended_users ?? 0} suspended`,
                  icon: CheckCircle2,
                  accent: 'text-[#2d6a4f]',
                },
                {
                  label: 'Admins',
                  value: stats?.total_admins ?? 0,
                  sub: 'Full access',
                  icon: ShieldCheck,
                  accent: 'text-[#b44c2a]',
                },
                {
                  label: 'Cloud Papers',
                  value: stats?.total_papers ?? 0,
                  sub: 'Across all users',
                  icon: FileText,
                  accent: 'text-[#1b365d]',
                },
                {
                  label: 'Templates',
                  value: stats?.total_templates ?? 0,
                  sub: 'Saved headers',
                  icon: Bookmark,
                  accent: 'text-[#2d6a4f]',
                },
                {
                  label: 'Bank Items',
                  value: stats?.total_bank_items ?? 0,
                  sub: 'Stored questions',
                  icon: Database,
                  accent: 'text-[#b44c2a]',
                },
              ].map((card) => (
                <div
                  key={card.label}
                  className="bg-[#fffefc] border border-[#dcd6ca] rounded-xl p-3.5 space-y-1"
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#78716c] uppercase tracking-wider">
                    <span>{card.label}</span>
                    <card.icon className={`w-3.5 h-3.5 ${card.accent}`} />
                  </div>
                  <p className="font-display text-2xl font-bold tabular-nums text-[#1c1917]">
                    {card.value}
                  </p>
                  <p className="text-[11px] text-[#78716c] tabular-nums">{card.sub}</p>
                </div>
              ))}
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-1 border-b border-[#e0dbd1] overflow-x-auto no-scrollbar">
              {[
                { id: 'users', label: `Users (${users.length})`, icon: Users },
                { id: 'papers', label: `All Papers (${papers.length})`, icon: FileText },
                { id: 'settings', label: 'Database & Setup', icon: Settings },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setTab(t.id as 'users' | 'papers' | 'settings');
                    if (t.id !== 'papers') setPaperOwnerFilter(null);
                  }}
                  className={`relative px-3.5 py-2.5 text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                    tab === t.id ? 'text-[#b44c2a]' : 'text-[#57534e] hover:text-[#1c1917]'
                  }`}
                >
                  <t.icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                  {tab === t.id && (
                    <span className="absolute bottom-0 left-2 right-2 h-[2px] bg-[#b44c2a]" />
                  )}
                </button>
              ))}
            </div>

            {/* USERS TAB */}
            {tab === 'users' && (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#a8a29e] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search name, email, or school..."
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#d6d0c4] bg-white text-sm focus:outline-none focus:ring-1 focus:ring-[#1b365d]"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={roleFilter}
                      onChange={(e) => setRoleFilter(e.target.value as 'all' | 'admin' | 'user')}
                      className="flex-1 sm:flex-initial px-3 py-2 rounded-lg border border-[#d6d0c4] bg-white text-xs font-medium"
                    >
                      <option value="all">All Roles</option>
                      <option value="admin">Admins</option>
                      <option value="user">Teachers</option>
                    </select>
                    <select
                      value={statusFilter}
                      onChange={(e) =>
                        setStatusFilter(e.target.value as 'all' | 'active' | 'suspended')
                      }
                      className="flex-1 sm:flex-initial px-3 py-2 rounded-lg border border-[#d6d0c4] bg-white text-xs font-medium"
                    >
                      <option value="all">All Status</option>
                      <option value="active">Active</option>
                      <option value="suspended">Suspended</option>
                    </select>
                  </div>
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block bg-[#fffefc] border border-[#dcd6ca] rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#f8f5ef] border-b border-[#e0dbd1] text-[10.5px] uppercase tracking-wider text-[#57534e]">
                      <tr>
                        <th className="px-4 py-3 font-semibold">User</th>
                        <th className="px-4 py-3 font-semibold">School</th>
                        <th className="px-4 py-3 font-semibold">Role</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold text-right">Papers</th>
                        <th className="px-4 py-3 font-semibold text-right">Bank</th>
                        <th className="px-4 py-3 font-semibold">Last Active</th>
                        <th className="px-4 py-3 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ece7dd]">
                      {filteredUsers.map((u) => {
                        const isSelf = u.id === user?.id;
                        return (
                          <tr key={u.id} className="hover:bg-[#faf8f4]">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-[#1c1917]">
                                {u.full_name || '—'}
                                {isSelf && (
                                  <span className="ml-1.5 text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#eef2f6] text-[#1b365d]">
                                    You
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#78716c]">{u.email}</div>
                            </td>
                            <td className="px-4 py-3 text-[#44403c]">{u.school_name || '—'}</td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded text-[10.5px] font-bold uppercase tracking-wide ${
                                  u.role === 'admin'
                                    ? 'bg-[#f8ede8] text-[#b44c2a]'
                                    : 'bg-[#eef2f6] text-[#1b365d]'
                                }`}
                              >
                                {u.role === 'admin' ? 'Admin' : 'Teacher'}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded text-[10.5px] font-bold uppercase tracking-wide ${
                                  u.status === 'active'
                                    ? 'bg-[#edf5f0] text-[#2d6a4f]'
                                    : 'bg-[#fef2f2] text-[#8a1c1c]'
                                }`}
                              >
                                {u.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums font-medium">
                              {u.paper_count}
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums text-[#57534e]">
                              {u.bank_count}
                            </td>
                            <td className="px-4 py-3 text-[#78716c] tabular-nums whitespace-nowrap">
                              {new Date(u.last_seen_at).toLocaleDateString()}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  onClick={() => {
                                    setPaperOwnerFilter(u);
                                    setTab('papers');
                                  }}
                                  className="p-1.5 rounded hover:bg-[#e9e4da] text-[#57534e]"
                                  title="View user's papers"
                                >
                                  <FolderOpen className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => {
                                    setEditTarget(u);
                                    setEditName(u.full_name || '');
                                    setEditSchool(u.school_name || '');
                                  }}
                                  className="p-1.5 rounded hover:bg-[#e9e4da] text-[#57534e]"
                                  title="Edit name / school"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                {!isSelf && (
                                  <>
                                    <button
                                      onClick={() => handleToggleRole(u)}
                                      className="p-1.5 rounded hover:bg-[#f8ede8] text-[#b44c2a]"
                                      title={u.role === 'admin' ? 'Demote to Teacher' : 'Promote to Admin'}
                                    >
                                      <ShieldCheck className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleToggleStatus(u)}
                                      className={`p-1.5 rounded ${
                                        u.status === 'active'
                                          ? 'hover:bg-amber-50 text-amber-700'
                                          : 'hover:bg-[#edf5f0] text-[#2d6a4f]'
                                      }`}
                                      title={u.status === 'active' ? 'Suspend account' : 'Activate account'}
                                    >
                                      {u.status === 'active' ? (
                                        <Ban className="w-3.5 h-3.5" />
                                      ) : (
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                    <button
                                      onClick={() => handleDeleteUser(u)}
                                      className="p-1.5 rounded hover:bg-red-50 text-red-700"
                                      title="Delete user permanently"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredUsers.length === 0 && (
                        <tr>
                          <td colSpan={8} className="px-4 py-8 text-center text-[#78716c]">
                            No users match your filter.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden space-y-2.5">
                  {filteredUsers.map((u) => {
                    const isSelf = u.id === user?.id;
                    return (
                      <div
                        key={u.id}
                        className="bg-[#fffefc] border border-[#dcd6ca] rounded-xl p-3.5 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-sm text-[#1c1917] truncate">
                              {u.full_name || '—'} {isSelf && <span className="text-[10px] text-[#1b365d]">(You)</span>}
                            </div>
                            <div className="text-xs text-[#78716c] truncate">{u.email}</div>
                            {u.school_name && (
                              <div className="text-[11px] text-[#57534e] truncate">{u.school_name}</div>
                            )}
                          </div>
                          <div className="flex flex-col items-end gap-1 flex-shrink-0">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                u.role === 'admin'
                                  ? 'bg-[#f8ede8] text-[#b44c2a]'
                                  : 'bg-[#eef2f6] text-[#1b365d]'
                              }`}
                            >
                              {u.role === 'admin' ? 'Admin' : 'Teacher'}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                u.status === 'active'
                                  ? 'bg-[#edf5f0] text-[#2d6a4f]'
                                  : 'bg-[#fef2f2] text-[#8a1c1c]'
                              }`}
                            >
                              {u.status}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 text-[11px] text-[#57534e] tabular-nums pt-1 border-t border-[#ece7dd]">
                          <span><strong>{u.paper_count}</strong> papers</span>
                          <span><strong>{u.template_count}</strong> templates</span>
                          <span><strong>{u.bank_count}</strong> Qs</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            onClick={() => {
                              setPaperOwnerFilter(u);
                              setTab('papers');
                            }}
                            className="px-2.5 py-1.5 rounded border border-[#d6d0c4] bg-white text-[11px] font-medium inline-flex items-center gap-1"
                          >
                            <FolderOpen className="w-3 h-3" /> Papers
                          </button>
                          <button
                            onClick={() => {
                              setEditTarget(u);
                              setEditName(u.full_name || '');
                              setEditSchool(u.school_name || '');
                            }}
                            className="px-2.5 py-1.5 rounded border border-[#d6d0c4] bg-white text-[11px] font-medium inline-flex items-center gap-1"
                          >
                            <Pencil className="w-3 h-3" /> Edit
                          </button>
                          {!isSelf && (
                            <>
                              <button
                                onClick={() => handleToggleRole(u)}
                                className="px-2.5 py-1.5 rounded border border-[#e6c4b5] bg-[#f8ede8] text-[#b44c2a] text-[11px] font-medium"
                              >
                                {u.role === 'admin' ? 'Make Teacher' : 'Make Admin'}
                              </button>
                              <button
                                onClick={() => handleToggleStatus(u)}
                                className="px-2.5 py-1.5 rounded border border-[#d6d0c4] bg-white text-[11px] font-medium"
                              >
                                {u.status === 'active' ? 'Suspend' : 'Activate'}
                              </button>
                              <button
                                onClick={() => handleDeleteUser(u)}
                                className="px-2.5 py-1.5 rounded border border-[#f5c2c2] bg-[#fef2f2] text-[#8a1c1c] text-[11px] font-medium ml-auto"
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ALL PAPERS TAB */}
            {tab === 'papers' && (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#a8a29e] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={paperSearch}
                      onChange={(e) => setPaperSearch(e.target.value)}
                      placeholder="Search paper title, subject, or owner..."
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#d6d0c4] bg-white text-sm focus:outline-none focus:ring-1 focus:ring-[#1b365d]"
                    />
                  </div>
                  {paperOwnerFilter && (
                    <button
                      onClick={() => setPaperOwnerFilter(null)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#eef2f6] text-[#1b365d] text-xs font-semibold"
                    >
                      <span>Owner: {paperOwnerFilter.full_name || paperOwnerFilter.email}</span>
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="bg-[#fffefc] border border-[#dcd6ca] rounded-xl divide-y divide-[#ece7dd]">
                  {filteredPapers.map((p) => (
                    <div
                      key={`${p.user_id}_${p.id}`}
                      className="p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-[#1c1917] truncate">
                            {p.title}
                          </span>
                          <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#f2efe9] text-[#57534e] flex-shrink-0">
                            {p.mode === 'omr' ? 'OMR' : p.mode === 'worksheet' ? 'Write-On' : 'Normal'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#78716c] truncate tabular-nums">
                          {p.owner_name || p.owner_email} ({p.owner_email}) · {p.subject || '—'} ·{' '}
                          {new Date(p.updated_at).toLocaleString()}
                        </p>
                      </div>
                      <button
                        onClick={() => handleDeletePaper(p)}
                        className="p-2 rounded hover:bg-red-50 text-red-700 flex-shrink-0"
                        title="Delete paper"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  {filteredPapers.length === 0 && (
                    <p className="p-8 text-center text-xs text-[#78716c]">
                      No saved cloud papers found.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* DATABASE & SETUP TAB */}
            {tab === 'settings' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#fffefc] border border-[#dcd6ca] rounded-xl p-5 space-y-3 text-xs">
                  <h3 className="font-display text-lg font-bold text-[#1c1917]">
                    Supabase Database Status
                  </h3>
                  <dl className="space-y-2">
                    <div className="flex justify-between py-1.5 border-b border-[#ece7dd]">
                      <dt className="text-[#78716c]">Signed-in Admin</dt>
                      <dd className="font-semibold text-[#1c1917]">{user.email}</dd>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-[#ece7dd]">
                      <dt className="text-[#78716c]">Realtime Sync</dt>
                      <dd className="font-semibold text-[#2d6a4f]">Enabled (Live)</dd>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-[#ece7dd]">
                      <dt className="text-[#78716c]">Auth Storage</dt>
                      <dd className="font-semibold text-[#1c1917]">
                        auth.users + paperpress_profiles
                      </dd>
                    </div>
                    <div className="flex justify-between py-1.5">
                      <dt className="text-[#78716c]">Security Mode</dt>
                      <dd className="font-semibold text-[#1b365d]">RLS + Admin RPCs</dd>
                    </div>
                  </dl>
                  <button
                    onClick={() => exportUsersCsv(users)}
                    className="w-full py-2 rounded-lg border border-[#d6d0c4] bg-white hover:bg-[#f2efe9] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Export All Users as CSV
                  </button>
                </div>

                <div className="bg-[#fffefc] border border-[#dcd6ca] rounded-xl p-5 space-y-3 text-xs">
                  <h3 className="font-display text-lg font-bold text-[#1c1917]">
                    Promote Another Admin (SQL)
                  </h3>
                  <p className="text-[#57534e] leading-relaxed">
                    You can promote any registered teacher straight from the <strong>Users</strong> tab, or run this inside Supabase SQL Editor:
                  </p>
                  <pre className="p-3 rounded-lg bg-[#1c1917] text-[#f2efe9] text-[11px] overflow-x-auto">
                    {promoteSql}
                  </pre>
                  <button
                    onClick={copySql}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d6d0c4] bg-white hover:bg-[#f2efe9] text-xs font-medium"
                  >
                    {copiedSql ? <Check className="w-3.5 h-3.5 text-[#2d6a4f]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedSql ? 'Copied SQL!' : 'Copy SQL Snippet'}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* CREATE USER MODAL */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setCreateOpen(false)}
        >
          <form
            onSubmit={handleCreateUser}
            onClick={(e) => e.stopPropagation()}
            className="bg-[#fffefc] w-full sm:max-w-md rounded-t-2xl sm:rounded-xl border border-[#dcd6ca] shadow-2xl p-5 space-y-3.5 pb-safe"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#ece7dd]">
              <h3 className="font-display text-lg font-bold">Add Teacher Account</h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-[#78716c]">
              Creates a new account directly in your Supabase database without logging you out.
            </p>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534e] mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Teacher name"
                className="w-full px-3 py-2 rounded-lg border border-[#d6d0c4] bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534e] mb-1">
                School / Institute
              </label>
              <input
                type="text"
                value={newSchool}
                onChange={(e) => setNewSchool(e.target.value)}
                placeholder="e.g. RVS Classes"
                className="w-full px-3 py-2 rounded-lg border border-[#d6d0c4] bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534e] mb-1">
                Email
              </label>
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="teacher@school.edu"
                className="w-full px-3 py-2 rounded-lg border border-[#d6d0c4] bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534e] mb-1">
                Temporary Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full px-3 py-2 rounded-lg border border-[#d6d0c4] bg-white text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={creating}
              className="w-full py-2.5 rounded-lg bg-[#1b365d] hover:bg-[#142847] text-white text-sm font-semibold disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Create Account'}
            </button>
          </form>
        </div>
      )}

      {/* EDIT USER MODAL */}
      {editTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditTarget(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="bg-[#fffefc] w-full sm:max-w-md rounded-t-2xl sm:rounded-xl border border-[#dcd6ca] shadow-2xl p-5 space-y-3.5 pb-safe"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#ece7dd]">
              <h3 className="font-display text-lg font-bold">Edit User Profile</h3>
              <button type="button" onClick={() => setEditTarget(null)} className="p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#78716c]">{editTarget.email}</p>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534e] mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#d6d0c4] bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534e] mb-1">
                School / Institute
              </label>
              <input
                type="text"
                value={editSchool}
                onChange={(e) => setEditSchool(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#d6d0c4] bg-white text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#1b365d] hover:bg-[#142847] text-white text-sm font-semibold"
            >
              Save Changes
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
