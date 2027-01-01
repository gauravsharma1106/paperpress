'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { User } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  pullCloudLibraryToLocal,
  pushLocalLibraryToCloud,
  subscribeToUserRealtime,
} from '@/lib/cloud-sync';
import { fetchOwnProfile, touchLastSeen, UserProfile } from '@/lib/admin-api';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  loading: boolean;
  configured: boolean;
  authModalOpen: boolean;
  authReason: string | null;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'offline';
  openAuthModal: (reason?: string) => void;
  closeAuthModal: () => void;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  libraryVersion: number;
  papersVersion: number;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  isAdmin: false,
  loading: false,
  configured: false,
  authModalOpen: false,
  authReason: null,
  syncStatus: 'offline',
  openAuthModal: () => {},
  closeAuthModal: () => {},
  refreshProfile: async () => {},
  signOut: async () => {},
  syncNow: async () => {},
  libraryVersion: 0,
  papersVersion: 0,
});

export function useAuth() {
  return useContext(AuthContext);
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authReason, setAuthReason] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'offline'>(
    isSupabaseConfigured ? 'idle' : 'offline'
  );
  const [libraryVersion, setLibraryVersion] = useState(0);
  const [papersVersion, setPapersVersion] = useState(0);

  const openAuthModal = useCallback((reason?: string) => {
    setAuthReason(reason || null);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    setAuthReason(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user) {
      setProfile(null);
      return;
    }
    const p = await fetchOwnProfile(user.id);
    if (p && p.status === 'suspended') {
      const sb = getSupabaseClient();
      if (sb) await sb.auth.signOut();
      setUser(null);
      setProfile(null);
      setSyncStatus('idle');
      setAuthReason('Your account has been suspended by an administrator.');
      setAuthModalOpen(true);
      return;
    }
    setProfile(p);
  }, [user]);

  const syncNow = useCallback(async () => {
    if (!user || !isSupabaseConfigured) return;
    setSyncStatus('syncing');
    try {
      await pushLocalLibraryToCloud(user.id);
      await pullCloudLibraryToLocal(user.id);
      setLibraryVersion((v) => v + 1);
      setPapersVersion((v) => v + 1);
      setSyncStatus('synced');
    } catch {
      setSyncStatus('offline');
    }
  }, [user]);

  useEffect(() => {
    const sb = getSupabaseClient();
    if (!sb) {
      setLoading(false);
      return;
    }

    sb.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setLoading(false);
    });

    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (!session?.user) {
        setProfile(null);
      } else {
        setAuthModalOpen(false);
        setAuthReason(null);
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  // Fetch profile, enforce suspension check & subscribe to real-time updates
  useEffect(() => {
    if (!user || !isSupabaseConfigured) {
      setProfile(null);
      return;
    }
    let active = true;

    (async () => {
      setSyncStatus('syncing');
      try {
        const p = await fetchOwnProfile(user.id);
        if (!active) return;

        if (p && p.status === 'suspended') {
          const sb = getSupabaseClient();
          if (sb) await sb.auth.signOut();
          setUser(null);
          setProfile(null);
          setSyncStatus('idle');
          setAuthReason('Your account has been suspended by an administrator.');
          setAuthModalOpen(true);
          return;
        }

        setProfile(p);
        touchLastSeen().catch(() => {});

        await pushLocalLibraryToCloud(user.id);
        await pullCloudLibraryToLocal(user.id);
        if (active) {
          setLibraryVersion((v) => v + 1);
          setSyncStatus('synced');
        }
      } catch {
        if (active) setSyncStatus('offline');
      }
    })();

    const unsubscribe = subscribeToUserRealtime(user.id, {
      onPaperChange: () => {
        if (active) setPapersVersion((v) => v + 1);
      },
      onLibraryChange: async () => {
        try {
          await pullCloudLibraryToLocal(user.id);
          if (active) {
            setLibraryVersion((v) => v + 1);
            setSyncStatus('synced');
          }
        } catch {
          // ignore transient offline errors
        }
      },
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [user]);

  const signOut = useCallback(async () => {
    const sb = getSupabaseClient();
    if (sb) await sb.auth.signOut();
    setUser(null);
    setProfile(null);
    setSyncStatus(isSupabaseConfigured ? 'idle' : 'offline');
  }, []);

  const isAdmin = Boolean(profile && profile.role === 'admin' && profile.status === 'active');

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isAdmin,
        loading,
        configured: isSupabaseConfigured,
        authModalOpen,
        authReason,
        syncStatus,
        openAuthModal,
        closeAuthModal,
        refreshProfile,
        signOut,
        syncNow,
        libraryVersion,
        papersVersion,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
