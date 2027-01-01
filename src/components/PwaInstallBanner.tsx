'use client';

import React, { useEffect, useState } from 'react';
import { Download, Share, PlusSquare, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'paperpress_pwa_banner_dismissed_v1';

export const PwaInstallBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Already installed as standalone PWA? Never show install prompt.
    const nav = window.navigator as Navigator & { standalone?: boolean };
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)').matches || nav.standalone === true;
    if (isStandalone) return;

    try {
      const dismissedAt = localStorage.getItem(DISMISS_KEY);
      if (dismissedAt) {
        const daysAgo = (Date.now() - Number(dismissedAt)) / (1000 * 60 * 60 * 24);
        if (daysAgo < 7) return;
      }
    } catch {
      // ignore storage errors
    }

    setDismissed(false);

    // Detect iOS Safari (iPhone / iPad / iPod)
    const ua = window.navigator.userAgent.toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(ua);
    const isSafari = /safari/.test(ua) && !/crios|fxios|edgios|opios/.test(ua);
    if (isIos && isSafari) {
      setShowIosHint(true);
    }

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setShowIosHint(false);
      setDismissed(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    setShowIosGuide(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDismissed(true);
    }
    setDeferredPrompt(null);
  };

  if (dismissed || (!deferredPrompt && !showIosHint)) return null;

  return (
    <>
      <div className="fixed top-[calc(62px+env(safe-area-inset-top))] right-3 z-40 max-w-[calc(100vw-24px)] print:hidden">
        <div className="flex items-center gap-2 px-3 py-2 rounded-full bg-[#1b365d]/95 text-white shadow-lg border border-white/15 backdrop-blur-md text-[11.5px]">
          <img
            src="/icons/icon-192.png"
            alt=""
            className="w-5 h-5 rounded flex-shrink-0"
          />
          {deferredPrompt ? (
            <button
              onClick={handleInstallClick}
              className="inline-flex items-center gap-1.5 font-semibold whitespace-nowrap hover:underline"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install App</span>
            </button>
          ) : (
            <button
              onClick={() => setShowIosGuide(true)}
              className="inline-flex items-center gap-1.5 font-semibold whitespace-nowrap hover:underline"
            >
              <Share className="w-3.5 h-3.5" />
              <span>Add to iPhone</span>
            </button>
          )}
          <button
            onClick={handleDismiss}
            className="p-0.5 -mr-1 rounded-full hover:bg-white/15 text-white/75 hover:text-white"
            aria-label="Dismiss install hint"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showIosGuide && (
        <div
          className="fixed inset-0 z-[95] bg-black/50 backdrop-blur-[2px] flex items-end justify-center p-3 pb-safe print:hidden"
          onClick={() => setShowIosGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#fffefc] border border-[#dcd6ca] shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/icons/apple-touch-icon.png"
                  alt="PaperPress"
                  className="w-11 h-11 rounded-xl border border-[#e0dbd1]"
                />
                <div>
                  <h3 className="font-display font-bold text-base text-[#1c1917] leading-tight">
                    Install PaperPress
                  </h3>
                  <p className="text-[11px] text-[#78716c]">
                    Full-screen offline app for iPhone &amp; iPad
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowIosGuide(false)}
                className="p-1 text-[#57534e] hover:text-[#1c1917]"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="space-y-2.5 text-xs text-[#44403c]">
              <li className="flex items-center gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#eef2f6] text-[#1b365d] font-bold text-[11px] flex items-center justify-center flex-shrink-0">
                  1
                </span>
                <span className="inline-flex items-center gap-1 flex-wrap">
                  Tap the <strong>Share</strong> icon
                  <Share className="w-3.5 h-3.5 text-[#1b365d]" /> in Safari&apos;s toolbar.
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#eef2f6] text-[#1b365d] font-bold text-[11px] flex items-center justify-center flex-shrink-0">
                  2
                </span>
                <span className="inline-flex items-center gap-1 flex-wrap">
                  Scroll down and tap <strong>Add to Home Screen</strong>
                  <PlusSquare className="w-3.5 h-3.5 text-[#1b365d]" />.
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#eef2f6] text-[#1b365d] font-bold text-[11px] flex items-center justify-center flex-shrink-0">
                  3
                </span>
                <span>
                  Tap <strong>Add</strong> — PaperPress opens like a native app and works offline.
                </span>
              </li>
            </ol>

            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={() => setShowIosGuide(false)}
                className="flex-1 py-2.5 rounded-lg bg-[#1b365d] text-white text-xs font-semibold"
              >
                Got it
              </button>
              <button
                onClick={handleDismiss}
                className="px-3 py-2.5 rounded-lg border border-[#d6d0c4] text-xs font-medium text-[#57534e]"
              >
                Don&apos;t show
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
