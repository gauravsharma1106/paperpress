'use client';

import React, { useRef, useEffect } from 'react';

interface ZoomablePreviewViewportProps {
  scaleMode: 'fit' | number;
  fitScale: number;
  onScaleChange: (next: 'fit' | number) => void;
  className?: string;
  children: React.ReactNode;
}

const MIN_SCALE = 0.25;
const MAX_SCALE = 2.5;
const clamp = (v: number) => Math.max(MIN_SCALE, Math.min(MAX_SCALE, v));

/**
 * Interactive scroll + pinch-to-zoom viewport strictly scoped to the preview
 * pane. Prevents trackpad pinch (Ctrl+wheel), Safari gesture events, and mobile
 * 2-finger pinch from zooming the entire browser window.
 */
export const ZoomablePreviewViewport: React.FC<ZoomablePreviewViewportProps> = ({
  scaleMode,
  fitScale,
  onScaleChange,
  className = '',
  children,
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const scaleRef = useRef<number>(fitScale);
  const pendingAnchorRef = useRef<{
    ratioX: number;
    ratioY: number;
    clientX: number;
    clientY: number;
  } | null>(null);

  const currentScale = scaleMode === 'fit' ? fitScale : scaleMode;

  useEffect(() => {
    scaleRef.current = currentScale;
  }, [currentScale]);

  // Apply scroll anchor right after React commits the zoomed size
  useEffect(() => {
    const anchor = pendingAnchorRef.current;
    const el = viewportRef.current;
    if (!anchor || !el) return;
    pendingAnchorRef.current = null;

    const rect = el.getBoundingClientRect();
    const localX = anchor.clientX - rect.left;
    const localY = anchor.clientY - rect.top;
    el.scrollLeft = Math.max(0, anchor.ratioX * el.scrollWidth - localX);
    el.scrollTop = Math.max(0, anchor.ratioY * el.scrollHeight - localY);
  }, [currentScale]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const applyZoomAtPoint = (nextScaleRaw: number, clientX: number, clientY: number) => {
      const nextScale = Math.round(clamp(nextScaleRaw) * 100) / 100;
      const prev = scaleRef.current;
      if (Math.abs(nextScale - prev) < 0.005) return;

      const rect = el.getBoundingClientRect();
      const contentX = el.scrollLeft + (clientX - rect.left);
      const contentY = el.scrollTop + (clientY - rect.top);
      pendingAnchorRef.current = {
        ratioX: el.scrollWidth > 0 ? contentX / el.scrollWidth : 0,
        ratioY: el.scrollHeight > 0 ? contentY / el.scrollHeight : 0,
        clientX,
        clientY,
      };
      scaleRef.current = nextScale;
      onScaleChange(nextScale);
    };

    // Trackpad pinch & Ctrl+Mousewheel (must be passive: false to prevent browser zoom!)
    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      e.stopPropagation();

      // Smooth exponential zoom factor tuned for both trackpads and mouse wheels
      const sensitivity = Math.abs(e.deltaY) < 40 ? 0.01 : 0.004;
      const factor = Math.exp(-e.deltaY * sensitivity);
      applyZoomAtPoint(scaleRef.current * factor, e.clientX, e.clientY);
    };

    // Mobile & touchscreen 2-finger pinch zoom
    let pinchStartDist = 0;
    let pinchStartScale = 1;

    const getTouchDist = (t1: Touch, t2: Touch) =>
      Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        pinchStartDist = getTouchDist(e.touches[0], e.touches[1]);
        pinchStartScale = scaleRef.current;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 2 || pinchStartDist <= 0) return;
      e.preventDefault();
      e.stopPropagation();
      const dist = getTouchDist(e.touches[0], e.touches[1]);
      const ratio = dist / pinchStartDist;
      const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      applyZoomAtPoint(pinchStartScale * ratio, midX, midY);
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinchStartDist = 0;
      }
    };

    // Safari trackpad gesture events
    const handleGesture = (e: Event) => {
      e.preventDefault();
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });
    el.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    el.addEventListener('gesturestart', handleGesture, { passive: false });
    el.addEventListener('gesturechange', handleGesture, { passive: false });

    return () => {
      el.removeEventListener('wheel', handleWheel);
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', handleTouchEnd);
      el.removeEventListener('gesturestart', handleGesture);
      el.removeEventListener('gesturechange', handleGesture);
    };
  }, [onScaleChange]);

  return (
    <div
      ref={viewportRef}
      data-preview-viewport="true"
      onDoubleClick={(e) => {
        if ((e.target as HTMLElement).closest('button, input, textarea, select')) return;
        onScaleChange(scaleMode === 'fit' ? 1 : 'fit');
      }}
      style={{ touchAction: 'pan-x pan-y' }}
      className={`overflow-auto overscroll-contain relative ${className}`}
    >
      {children}
    </div>
  );
};
