'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { PaperMode } from '@/types/exam';
import {
  RotateCcw,
  ChevronDown,
  Menu,
  X,
  FileSpreadsheet,
  Keyboard,
  Cloud,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from './AuthProvider';

interface NavbarProps {
  currentStep: number;
  paperMode: PaperMode;
  onSelectStep: (step: number) => void;
  onSwitchMode: () => void;
  onReset: () => void;
  onLoadPreset: (presetType: 'science' | 'math' | 'hindi') => void;
  onOpenShortcuts?: () => void;
  onOpenCloudPapers?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentStep,
  paperMode,
  onSelectStep,
  onSwitchMode,
  onReset,
  onLoadPreset,
  onOpenShortcuts,
  onOpenCloudPapers,
}) => {
  const { user, profile, isAdmin, openAuthModal, signOut, syncNow, syncStatus } = useAuth();
  const [samplesOpen, setSamplesOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const userInitial = (profile?.full_name || user?.email || 'T').charAt(0).toUpperCase();

  const steps =
    paperMode === 'omr'
      ? [
          { number: 1, short: 'Template', label: 'Template' },
          { number: 2, short: 'Questions', label: 'Paste MCQs' },
          { number: 3, short: 'Editor', label: 'Editor' },
          { number: 4, short: 'Export', label: 'Print & Export' },
          { number: 5, short: 'OMR', label: 'OMR & Scan' },
        ]
      : [
          { number: 1, short: 'Template', label: 'Template' },
          { number: 2, short: 'Questions', label: 'Paste Questions' },
          { number: 3, short: 'Editor', label: 'Editor' },
          { number: 4, short: 'Export', label: 'Print & Export' },
        ];

  const accentText =
    paperMode === 'omr'
      ? 'text-[#b44c2a]'
      : paperMode === 'worksheet'
      ? 'text-[#2d6a4f]'
      : 'text-[#1b365d]';
  const accentBg =
    paperMode === 'omr'
      ? 'bg-[#b44c2a]'
      : paperMode === 'worksheet'
      ? 'bg-[#2d6a4f]'
      : 'bg-[#1b365d]';
  const accentBorder =
    paperMode === 'omr'
      ? 'border-[#b44c2a]'
      : paperMode === 'worksheet'
      ? 'border-[#2d6a4f]'
      : 'border-[#1b365d]';

  const handlePreset = (preset: 'science' | 'math' | 'hindi') => {
    onLoadPreset(preset);
    setSamplesOpen(false);
    setMobileMenuOpen(false);
  };

  return (
    <header
      id="app-navbar"
      className="sticky top-0 z-50 flex-shrink-0 pt-safe bg-[#fffefc]/95 backdrop-blur-sm border-b border-[#e0dbd1] print:hidden"
    >
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6">
        <div className="flex items-center justify-between h-14 gap-3">
          {/* Brand mark + mode pill */}
          <div className="flex items-center gap-2.5 flex-shrink-0">
            <button
              onClick={onSwitchMode}
              className="flex items-center gap-2 text-left"
              title="Back to mode selection"
            >
              <div className={`w-7 h-7 rounded ${accentBg} text-white flex items-center justify-center transition-colors`}>
                <FileSpreadsheet className="w-4 h-4" />
              </div>
              <div className="leading-none">
                <span className="font-display font-bold text-[16px] text-[#1c1917] block">
                  PaperPress
                </span>
              </div>
            </button>

            {currentStep > 0 && (
              <button
                onClick={onSwitchMode}
                title="Switch paper type (Normal / Answer Space / OMR)"
                className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border transition-colors ${
                  paperMode === 'omr'
                    ? 'bg-[#f8ede8] border-[#e6c4b5] text-[#b44c2a] hover:bg-[#f2dfd6]'
                    : paperMode === 'worksheet'
                    ? 'bg-[#edf5f0] border-[#b7dcc6] text-[#2d6a4f] hover:bg-[#dfeee5]'
                    : 'bg-[#eef2f6] border-[#c8d4e3] text-[#1b365d] hover:bg-[#e1e8f0]'
                }`}
              >
                {paperMode === 'omr'
                  ? 'OMR Test'
                  : paperMode === 'worksheet'
                  ? 'Answer Space'
                  : 'Normal Paper'}
              </button>
            )}
          </div>

          {/* Desktop flat underline stepper (hidden on Start screen) */}
          {currentStep > 0 && (
            <nav className="hidden lg:flex items-center h-full gap-1">
              {steps.map((s) => {
                const isActive = currentStep === s.number;
                const isPast = currentStep > s.number;
                return (
                  <button
                    key={s.number}
                    onClick={() => onSelectStep(s.number)}
                    className={`relative h-full px-3.5 flex items-center gap-2 text-[13px] transition-colors ${
                      isActive
                        ? `${accentText} font-semibold`
                        : isPast
                        ? 'text-[#44403c] hover:text-[#1c1917] font-medium'
                        : 'text-[#78716c] hover:text-[#1c1917] font-medium'
                    }`}
                  >
                    <span
                      className={`w-[18px] h-[18px] rounded-full text-[10px] font-semibold flex items-center justify-center tabular-nums border ${
                        isActive
                          ? `${accentBg} ${accentBorder} text-white`
                          : isPast
                          ? 'bg-[#ece7dd] border-[#c7c0b2] text-[#44403c]'
                          : 'border-[#d6d0c4] text-[#a8a29e]'
                      }`}
                    >
                      {s.number}
                    </span>
                    <span>{s.label}</span>
                    {isActive && (
                      <span className={`absolute bottom-0 left-3 right-3 h-[2px] ${accentBg}`} />
                    )}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Right utilities */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {currentStep > 0 && (
              <button
                onClick={onSwitchMode}
                className="sm:hidden px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider border border-[#d6d0c4] text-[#44403c]"
              >
                {paperMode === 'omr' ? 'OMR' : paperMode === 'worksheet' ? 'Space' : 'Normal'}
              </button>
            )}

            {isAdmin && (
              <Link
                href="/admin"
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#e6c4b5] bg-[#f8ede8] hover:bg-[#f2dfd6] text-xs font-semibold text-[#b44c2a] transition-colors"
                title="Admin Panel"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Admin</span>
              </Link>
            )}

            {onOpenCloudPapers && (
              <button
                onClick={onOpenCloudPapers}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#d6d0c4] bg-[#fffefc] hover:bg-[#e9e4da] text-xs font-medium text-[#1c1917] transition-colors"
                title="My Cloud Papers (Phone ↔ PC Sync)"
              >
                <Cloud
                  className={`w-3.5 h-3.5 ${
                    user && syncStatus === 'synced' ? 'text-[#2d6a4f]' : 'text-[#1b365d]'
                  }`}
                />
                <span className="hidden md:inline">Cloud</span>
              </button>
            )}

            {/* Frictionless Guest-First Sign In / Account Menu */}
            {user ? (
              <div className="relative hidden sm:block">
                <button
                  onClick={() => setAccountOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full border border-[#d6d0c4] bg-[#fffefc] hover:bg-[#f2efe9] text-xs font-medium text-[#1c1917] transition-colors"
                  title={user.email || 'Account'}
                >
                  <span className="w-6 h-6 rounded-full bg-[#1b365d] text-white text-[11px] font-bold flex items-center justify-center">
                    {userInitial}
                  </span>
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      syncStatus === 'syncing'
                        ? 'bg-amber-500 animate-pulse'
                        : syncStatus === 'synced'
                        ? 'bg-[#2d6a4f]'
                        : 'bg-[#a8a29e]'
                    }`}
                  />
                </button>
                {accountOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setAccountOpen(false)} />
                    <div className="absolute right-0 mt-1.5 w-60 bg-[#fffefc] border border-[#d6d0c4] rounded-lg shadow-lg py-1.5 text-xs z-50">
                      <div className="px-3 py-2 border-b border-[#ece7dd]">
                        <p className="font-semibold text-[#1c1917] truncate">
                          {profile?.full_name || user.email}
                        </p>
                        {profile?.full_name && (
                          <p className="text-[10.5px] text-[#57534e] truncate">{user.email}</p>
                        )}
                        <p className="text-[10.5px] text-[#78716c]">
                          {syncStatus === 'syncing'
                            ? 'Syncing library...'
                            : syncStatus === 'synced'
                            ? 'Live cloud sync active'
                            : 'Offline mode (saved locally)'}
                        </p>
                      </div>
                      {isAdmin && (
                        <Link
                          href="/admin"
                          onClick={() => setAccountOpen(false)}
                          className="w-full text-left px-3 py-2 hover:bg-[#f8ede8] text-[#b44c2a] font-semibold flex items-center gap-2"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Admin Panel
                        </Link>
                      )}
                      {onOpenCloudPapers && (
                        <button
                          onClick={() => {
                            setAccountOpen(false);
                            onOpenCloudPapers();
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-[#f2efe9] text-[#1c1917] flex items-center gap-2"
                        >
                          <Cloud className="w-3.5 h-3.5 text-[#1b365d]" />
                          My Cloud Papers
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setAccountOpen(false);
                          syncNow();
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-[#f2efe9] text-[#1c1917] flex items-center gap-2"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 text-[#57534e] ${
                            syncStatus === 'syncing' ? 'animate-spin' : ''
                          }`}
                        />
                        Sync Now
                      </button>
                      <button
                        onClick={() => {
                          setAccountOpen(false);
                          signOut();
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-red-50 text-red-700 flex items-center gap-2 border-t border-[#ece7dd] mt-1 pt-2"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Sign Out
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <button
                onClick={() =>
                  openAuthModal('Optional: sign in to save papers & sync between phone and PC.')
                }
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#1b365d] hover:bg-[#142847] text-white text-xs font-semibold transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}

            <div className="relative hidden sm:block">
              <button
                onClick={() => setSamplesOpen((o) => !o)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#d6d0c4] bg-[#fffefc] hover:bg-[#e9e4da] text-xs font-medium text-[#44403c] transition-colors"
              >
                <span>Samples</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#a8a29e]" />
              </button>
              {samplesOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setSamplesOpen(false)} />
                  <div className="absolute right-0 mt-1.5 w-52 bg-[#fffefc] border border-[#d6d0c4] rounded-md shadow-lg py-1 text-xs z-50">
                    <button
                      onClick={() => handlePreset('science')}
                      className="w-full text-left px-3 py-2 hover:bg-[#f2efe9] text-[#1c1917]"
                    >
                      Science (MCQ + Subjective)
                    </button>
                    <button
                      onClick={() => handlePreset('math')}
                      className="w-full text-left px-3 py-2 hover:bg-[#f2efe9] text-[#1c1917]"
                    >
                      Mathematics (LaTeX)
                    </button>
                    <button
                      onClick={() => handlePreset('hindi')}
                      className="w-full text-left px-3 py-2 hover:bg-[#f2efe9] text-[#1c1917]"
                    >
                      हिंदी / Bilingual Paper
                    </button>
                  </div>
                </>
              )}
            </div>

            {onOpenShortcuts && (
              <button
                onClick={onOpenShortcuts}
                className="hidden sm:flex items-center justify-center p-1.5 rounded-md text-[#78716c] hover:text-[#1c1917] hover:bg-[#f2efe9] transition-colors"
                title="Keyboard shortcuts (?)"
                aria-label="Keyboard shortcuts"
              >
                <Keyboard className="w-4 h-4" />
              </button>
            )}

            {currentStep > 0 && (
              <button
                onClick={onReset}
                className="hidden sm:flex items-center justify-center p-1.5 rounded-md text-[#a8a29e] hover:text-red-700 hover:bg-red-50 transition-colors"
                title="Reset paper"
                aria-label="Reset paper"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="sm:hidden p-1.5 rounded-md text-[#57534e] hover:bg-[#f2efe9]"
              aria-label="Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Tablet & Mobile compact step strip */}
        {currentStep > 0 && (
          <div className="flex lg:hidden items-center border-t border-[#ece7dd] -mx-3 px-2 overflow-x-auto no-scrollbar scroll-touch">
            {steps.map((s) => {
              const isActive = currentStep === s.number;
              return (
                <button
                  key={s.number}
                  onClick={() => onSelectStep(s.number)}
                  className={`relative flex-1 min-w-[66px] py-2.5 px-2 text-center text-[11px] whitespace-nowrap transition-colors ${
                    isActive ? `${accentText} font-semibold` : 'text-[#78716c] font-medium'
                  }`}
                >
                  <span className="tabular-nums mr-1 opacity-60">{s.number}.</span>
                  {s.short}
                  {isActive && (
                    <span className={`absolute bottom-0 left-2 right-2 h-[2px] ${accentBg}`} />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Mobile menu sheet */}
        {mobileMenuOpen && (
          <div className="sm:hidden py-3 border-t border-[#e0dbd1] space-y-2 bg-[#fffefc]">
            {/* Auth status / Sign In */}
            {user ? (
              <div className="px-3 py-2.5 rounded-lg bg-[#f2efe9] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#1c1917] truncate">{user.email}</p>
                  <p className="text-[10.5px] text-[#57534e]">
                    {syncStatus === 'synced'
                      ? 'Live cloud sync active'
                      : syncStatus === 'syncing'
                      ? 'Syncing...'
                      : 'Saved locally'}
                  </p>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    onClick={() => {
                      syncNow();
                      setMobileMenuOpen(false);
                    }}
                    className="p-1.5 rounded bg-white border border-[#d6d0c4] text-[#1c1917]"
                    title="Sync Now"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      signOut();
                      setMobileMenuOpen(false);
                    }}
                    className="p-1.5 rounded bg-white border border-[#d6d0c4] text-red-700"
                    title="Sign Out"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  openAuthModal('Optional: sign in to save papers & sync between phone and PC.');
                }}
                className="w-full py-2.5 px-3 rounded-lg bg-[#1b365d] text-white text-xs font-semibold flex items-center justify-center gap-2"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In / Sign Up for Cloud Sync
              </button>
            )}

            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full text-left px-3 py-2 rounded-md border border-[#e6c4b5] bg-[#f8ede8] text-[#b44c2a] text-xs font-semibold flex items-center gap-2"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Admin Panel (Manage Users)
              </Link>
            )}

            {onOpenCloudPapers && (
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenCloudPapers();
                }}
                className="w-full text-left px-3 py-2 rounded-md border border-[#d6d0c4] bg-white text-[#1c1917] text-xs font-semibold flex items-center gap-2"
              >
                <Cloud className="w-3.5 h-3.5 text-[#1b365d]" />
                My Cloud Papers
              </button>
            )}

            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onSwitchMode();
              }}
              className="w-full text-left px-3 py-2 rounded-md bg-[#f2efe9] text-[#1c1917] text-xs font-semibold"
            >
              Switch Paper Type (Normal / Space / OMR)
            </button>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#78716c] px-1 pt-1">
              Load Sample Paper
            </p>
            <div className="grid grid-cols-1 gap-1">
              <button
                onClick={() => handlePreset('science')}
                className="text-left px-3 py-2 rounded-md hover:bg-[#f2efe9] text-[#1c1917] text-xs font-medium"
              >
                Science (MCQ + Subjective)
              </button>
              <button
                onClick={() => handlePreset('math')}
                className="text-left px-3 py-2 rounded-md hover:bg-[#f2efe9] text-[#1c1917] text-xs font-medium"
              >
                Mathematics (LaTeX)
              </button>
              <button
                onClick={() => handlePreset('hindi')}
                className="text-left px-3 py-2 rounded-md hover:bg-[#f2efe9] text-[#1c1917] text-xs font-medium"
              >
                हिंदी / Bilingual Paper
              </button>
            </div>
            {onOpenShortcuts && (
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenShortcuts();
                }}
                className="w-full text-left px-3 py-2 rounded-md hover:bg-[#f2efe9] text-[#44403c] text-xs font-medium flex items-center gap-2"
              >
                <Keyboard className="w-3.5 h-3.5" />
                Keyboard Shortcuts
              </button>
            )}

            {currentStep > 0 && (
              <div className="pt-2 border-t border-[#ece7dd]">
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onReset();
                  }}
                  className="w-full py-2 px-3 rounded-md text-xs font-medium text-red-700 hover:bg-red-50 flex items-center gap-2"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset &amp; Start Over
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
