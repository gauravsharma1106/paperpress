'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { ExamPaper } from '@/types/exam';
import { useAuth } from './AuthProvider';
import {
  CloudPaperRow,
  listCloudPapers,
  upsertCloudPaper,
  deleteCloudPaper,
} from '@/lib/cloud-sync';
import { X, Cloud, RefreshCw, Trash2, Printer, FolderOpen, UploadCloud } from 'lucide-react';

interface CloudPapersModalProps {
  open: boolean;
  currentPaper: ExamPaper;
  onClose: () => void;
  onOpenPaper: (paper: ExamPaper, goToPrint?: boolean) => void;
}

export const CloudPapersModal: React.FC<CloudPapersModalProps> = ({
  open,
  currentPaper,
  onClose,
  onOpenPaper,
}) => {
  const { user, openAuthModal, papersVersion, syncStatus } = useAuth();
  const [rows, setRows] = useState<CloudPaperRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const list = await listCloudPapers(user.id);
      setRows(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load cloud papers.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (open && user) load();
  }, [open, user, papersVersion, load]);

  if (!open) return null;

  const handleSaveCurrent = async () => {
    if (!user) {
      openAuthModal('Sign in to save this paper to your cloud and open it on any phone or PC.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await upsertCloudPaper(user.id, currentPaper);
      setNotice('Saved to cloud! Now available on all your signed-in devices.');
      setTimeout(() => setNotice(null), 3000);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save to cloud.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: CloudPaperRow) => {
    if (!user) return;
    if (!confirm(`Delete "${row.title}" from cloud?`)) return;
    try {
      await deleteCloudPaper(user.id, row.id);
      setRows((prev) => prev.filter((r) => r.id !== row.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div
        className="bg-[#fffefc] rounded-t-2xl sm:rounded-xl border border-[#dcd6ca] shadow-2xl w-full sm:max-w-2xl max-h-[85dvh] flex flex-col overflow-hidden pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#e0dbd1] bg-[#f8f5ef] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-[#1b365d]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#1c1917] leading-tight">
                My Cloud Papers
              </h2>
              {user && (
                <p className="text-[10.5px] text-[#78716c]">
                  {user.email} ·{' '}
                  <span className={syncStatus === 'synced' ? 'text-[#2d6a4f]' : ''}>
                    {syncStatus === 'synced' ? 'Live synced' : syncStatus}
                  </span>
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {user && (
              <button
                onClick={load}
                className="p-1.5 rounded hover:bg-[#e9e4da] text-[#57534e]"
                title="Refresh"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button onClick={onClose} className="p-1.5 text-[#57534e] hover:text-[#1c1917]">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 border-b border-[#ece7dd] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-[#faf8f4]">
          <div className="text-xs text-[#57534e] truncate">
            Current: <strong className="text-[#1c1917]">{currentPaper.template.examTitle || 'Untitled'}</strong>
          </div>
          <button
            onClick={handleSaveCurrent}
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1b365d] hover:bg-[#142847] text-white text-xs font-semibold disabled:opacity-50"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Current to Cloud'}</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {notice && (
            <div className="px-3 py-2 rounded-lg bg-[#edf5f0] border border-[#b7dcc6] text-xs text-[#2d6a4f]">
              {notice}
            </div>
          )}
          {error && (
            <div className="px-3 py-2 rounded-lg bg-[#fef2f2] border border-[#f5c2c2] text-xs text-[#8a1c1c]">
              {error}
            </div>
          )}

          {!user ? (
            <div className="text-center py-10 space-y-3">
              <Cloud className="w-8 h-8 text-[#c7c0b2] mx-auto" />
              <p className="text-sm font-medium text-[#1c1917]">
                Create on phone, print on PC — synced live
              </p>
              <p className="text-xs text-[#78716c] max-w-sm mx-auto">
                You don&apos;t need an account to create or print papers. Sign in only when you want to save papers and question banks to the cloud.
              </p>
              <button
                onClick={() =>
                  openAuthModal('Sign in to access your saved cloud papers across all devices.')
                }
                className="px-4 py-2 rounded-lg bg-[#1b365d] text-white text-xs font-semibold"
              >
                Sign In / Sign Up
              </button>
            </div>
          ) : loading && rows.length === 0 ? (
            <p className="text-xs text-[#78716c] text-center py-8">Loading cloud papers...</p>
          ) : rows.length === 0 ? (
            <p className="text-xs text-[#78716c] text-center py-8">
              No cloud papers saved yet. Click &ldquo;Save Current to Cloud&rdquo; above!
            </p>
          ) : (
            rows.map((row) => {
              const modeLabel =
                row.mode === 'omr' ? 'OMR' : row.mode === 'worksheet' ? 'Write-On' : 'Normal';
              return (
                <div
                  key={row.id}
                  className="p-3 rounded-lg border border-[#e0dbd1] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-[#1c1917] truncate">
                        {row.title}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#f2efe9] text-[#57534e] flex-shrink-0">
                        {modeLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#78716c] tabular-nums">
                      {row.data.template.institution.name} · {row.data.template.metadata.subject} ·{' '}
                      Updated {new Date(row.updated_at).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button
                      onClick={() => {
                        onOpenPaper(row.data, false);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#d6d0c4] bg-white hover:bg-[#e9e4da] text-xs font-medium text-[#1c1917]"
                    >
                      <FolderOpen className="w-3.5 h-3.5" /> Open
                    </button>
                    <button
                      onClick={() => {
                        onOpenPaper(row.data, true);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#1b365d] hover:bg-[#142847] text-white text-xs font-medium"
                    >
                      <Printer className="w-3.5 h-3.5" /> Print
                    </button>
                    <button
                      onClick={() => handleDelete(row)}
                      className="p-1.5 text-[#a8a29e] hover:text-red-700"
                      title="Delete from cloud"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
