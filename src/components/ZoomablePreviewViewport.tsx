'use client';

import React, { useRef, useEffect } from 'react';

interface ZoomablePreviewViewportProps {
  scaleMode: 'fit' | number;
  fitScale: number;
  onScaleChange: (next: 'fit' | number) => void;
  onInteract?: () => void;
  className?: string;
  children: React.ReactNode;
}

const MIN_SCALE = 0.25;
const MAX_SCALE = 3;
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
  onInteract,
  className = '',
  children,
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const scaleRef = useRef<number>(fitScale);
  const onInteractRef = useRef(onInteract);
  onInteractRef.current = onInteract;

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

      const sensitivity = Math.abs(e.deltaY) < 40 ? 0.01 : 0.004;
      const factor = Math.exp(-e.deltaY * sensitivity);
      applyZoomAtPoint(scaleRef.current * factor, e.clientX, e.clientY);
    };

    // Mobile & touchscreen 2-finger pinch zoom (Android Chrome & iOS Safari)
    let pinchStartDist = 0;
    let pinchStartScale = 1;
    let gestureStartScale = 1;

    const getTouchDist = (t1: Touch, t2: Touch) =>
      Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        onInteractRef.current?.();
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

    // iOS Safari native GestureEvent pinch-zoom inside the preview box
    const handleGestureStart = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      onInteractRef.current?.();
      gestureStartScale = scaleRef.current;
    };

    const handleGestureChange = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      const ge = e as Event & { scale?: number; clientX?: number; clientY?: number };
      if (typeof ge.scale !== 'number') return;
      const rect = el.getBoundingClientRect();
      const cx = ge.clientX ?? rect.left + rect.width / 2;
      const cy = ge.clientY ?? rect.top + rect.height / 2;
      applyZoomAtPoint(gestureStartScale * ge.scale, cx, cy);
    };

    const handleGestureEnd = (e: Event) => {
      e.preventDefault();
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });
    el.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    el.addEventListener('gesturestart', handleGestureStart, { passive: false });
    el.addEventListener('gesturechange', handleGestureChange, { passive: false });
    el.addEventListener('gestureend', handleGestureEnd, { passive: false });

    return () => {
      el.removeEventListener('wheel', handleWheel);
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', handleTouchEnd);
      el.removeEventListener('gesturestart', handleGestureStart);
      el.removeEventListener('gesturechange', handleGestureChange);
      el.removeEventListener('gestureend', handleGestureEnd);
    };
  }, [onScaleChange]);

  return (
    <div
      ref={viewportRef}
      data-preview-viewport="true"
      onPointerDownCapture={() => onInteractRef.current?.()}
      onDoubleClick={(e) => {
        if ((e.target as HTMLElement).closest('button, input, textarea, select')) return;
        onScaleChange(scaleMode === 'fit' ? 1 : 'fit');
      }}
      style={{ touchAction: 'pan-x pan-y' }}
      className={`overflow-auto overscroll-contain scroll-touch relative ${className}`}
    >
      {children}
    </div>
  );
};
