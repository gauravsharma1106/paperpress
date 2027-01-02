'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSupabaseClient } from '@/lib/supabase';
import { fetchOwnProfile } from '@/lib/admin-api';
import { useAuth } from './AuthProvider';
import { X, Mail, Lock, User, Building2, Cloud, CheckCircle2, AlertCircle, Eye, EyeOff } from 'lucide-react';

export const AuthModal: React.FC = () => {
  const router = useRouter();
  const { authModalOpen, authReason, closeAuthModal, configured } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup' | 'magic'>('signin');
  const [fullName, setFullName] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const sb = getSupabaseClient();
    if (!sb) {
      setError('Cloud sync is not connected yet. Add Supabase keys in Vercel / .env.local.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'magic') {
        const { error: err } = await sb.auth.signInWithOtp({
          email: email.trim(),
          options: { emailRedirectTo: window.location.origin },
        });
        if (err) throw err;
        setMessage('Magic sign-in link sent! Check your email inbox.');
      } else if (mode === 'signup') {
        const { data, error: err } = await sb.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim() || email.trim().split('@')[0],
              school_name: schoolName.trim(),
            },
          },
        });
        if (err) throw err;
        if (data.session) {
          closeAuthModal();
        } else {
          setMessage('Account created! Check your email to confirm, then sign in.');
        }
      } else {
        const { data, error: err } = await sb.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (err) throw err;
        closeAuthModal();
        if (data.user) {
          const prof = await fetchOwnProfile(data.user.id);
          if (prof && prof.status === 'suspended') {
            await sb.auth.signOut();
            setError('This account has been suspended.');
            return;
          }
          if (prof && prof.role === 'admin' && prof.status === 'active') {
            router.push('/admin');
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    const sb = getSupabaseClient();
    if (!sb) return;
    setBusy(true);
    try {
      const { error: err } = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (err) throw err;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
      onClick={closeAuthModal}
    >
      <div
        className="bg-[#fffefc] rounded-t-2xl sm:rounded-xl border border-[#dcd6ca] shadow-2xl w-full sm:max-w-md max-h-[92dvh] overflow-y-auto pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#e0dbd1] bg-[#f8f5ef] flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#1b365d]">
              <Cloud className="w-3.5 h-3.5" />
              <span>Optional Cloud Account</span>
            </div>
            <h2 className="font-display text-xl font-bold text-[#1c1917]">
              {mode === 'signup'
                ? 'Create free account'
                : mode === 'magic'
                ? 'Sign in with email link'
                : 'Sign in to sync devices'}
            </h2>
            {authReason && (
              <p className="text-xs text-[#57534e]">{authReason}</p>
            )}
          </div>
          <button
            onClick={closeAuthModal}
            className="p-1.5 -mr-1 text-[#57534e] hover:text-[#1c1917]"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!configured ? (
            <div className="space-y-3 text-xs text-[#44403c]">
              <div className="p-3 rounded-lg bg-[#fdf4ee] border border-[#ecc9b5] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-[#b44c2a] flex-shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[#7c2d12] block mb-0.5">
                    Supabase not configured yet
                  </strong>
                  PaperPress still works completely offline as a guest. To enable real-time phone-to-PC cloud sync:
                </div>
              </div>
              <ol className="list-decimal list-inside space-y-1.5 text-[11.5px] leading-relaxed">
                <li>
                  Run <code>supabase/schema.sql</code> in Supabase <strong>SQL Editor</strong>.
                </li>
                <li>
                  Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
                  <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in Vercel Environment Variables and redeploy.
                </li>
              </ol>
              <button
                onClick={closeAuthModal}
                className="w-full py-2.5 rounded-lg bg-[#1b365d] text-white text-sm font-medium"
              >
                Continue as Guest (Offline Mode)
              </button>
            </div>
          ) : (
            <>
              {/* Mode Tabs */}
              <div className="grid grid-cols-3 bg-[#f0ece3] p-0.5 rounded-lg text-xs">
                {(
                  [
                    { id: 'signin', label: 'Sign In' },
                    { id: 'signup', label: 'Sign Up' },
                    { id: 'magic', label: 'Magic Link' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setMode(t.id);
                      setError(null);
                      setMessage(null);
                    }}
                    className={`py-1.5 rounded-md font-medium transition-colors ${
                      mode === t.id ? 'bg-white text-[#1c1917] shadow-sm' : 'text-[#57534e]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="space-y-3">
                {mode === 'signup' && (
                  <>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534e] mb-1">
                        Full Name
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-[#a8a29e] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g. Gaurav Sharma"
                          className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#d6d0c4] bg-white text-base sm:text-sm focus:outline-none focus:ring-1 focus:ring-[#1b365d]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534e] mb-1">
                        School / Institute (optional)
                      </label>
                      <div className="relative">
                        <Building2 className="w-4 h-4 text-[#a8a29e] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={schoolName}
                          onChange={(e) => setSchoolName(e.target.value)}
                          placeholder="e.g. RVS Classes"
                          className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#d6d0c4] bg-white text-base sm:text-sm focus:outline-none focus:ring-1 focus:ring-[#1b365d]"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534e] mb-1">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#a8a29e] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="teacher@school.edu"
                      className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#d6d0c4] bg-white text-base sm:text-sm focus:outline-none focus:ring-1 focus:ring-[#1b365d]"
                    />
                  </div>
                </div>

                {mode !== 'magic' && (
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534e] mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#a8a29e] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        className="w-full pl-9 pr-10 py-2.5 rounded-lg border border-[#d6d0c4] bg-white text-base sm:text-sm focus:outline-none focus:ring-1 focus:ring-[#1b365d]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-[#78716c] hover:text-[#1c1917]"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        title={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="px-3 py-2 rounded-lg bg-[#fef2f2] border border-[#f5c2c2] text-xs text-[#8a1c1c] flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                {message && (
                  <div className="px-3 py-2 rounded-lg bg-[#edf5f0] border border-[#b7dcc6] text-xs text-[#2d6a4f] flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <span>{message}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 rounded-lg bg-[#1b365d] hover:bg-[#142847] text-white text-sm font-semibold disabled:opacity-50"
                >
                  {busy
                    ? 'Please wait...'
                    : mode === 'signup'
                    ? 'Create Account'
                    : mode === 'magic'
                    ? 'Send Sign-In Link'
                    : 'Sign In'}
                </button>
              </form>

              <div className="relative flex items-center py-0.5">
                <div className="flex-1 border-t border-[#ece7dd]" />
                <span className="px-2.5 text-[10px] uppercase tracking-wider text-[#a8a29e]">
                  or
                </span>
                <div className="flex-1 border-t border-[#ece7dd]" />
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={busy}
                className="w-full py-2.5 rounded-lg border border-[#d6d0c4] bg-white hover:bg-[#f2efe9] text-sm font-medium text-[#1c1917] flex items-center justify-center gap-2"
              >
                <span>Continue with Google</span>
              </button>

              <button
                type="button"
                onClick={closeAuthModal}
                className="w-full py-1.5 text-xs font-medium text-[#78716c] hover:text-[#1c1917]"
              >
                Continue as Guest without signing in →
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
