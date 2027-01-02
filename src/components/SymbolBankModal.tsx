'use client';

import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  SYMBOL_BANK,
  SYMBOL_CATEGORIES,
  SymbolCategory,
  SymbolEntry,
  searchSymbols,
} from '@/lib/symbols-data';
import { X, Search, PenTool, Eraser, Undo2, Sparkles, Clock } from 'lucide-react';

interface SymbolBankModalProps {
  open: boolean;
  onClose: () => void;
  onInsertSymbol: (char: string) => void;
}

const RECENT_KEY = 'paperpress_recent_symbols_v1';
const GRID = 24;
const DRAW_SIZE = 240;

type Point = [number, number];
type Stroke = Point[];

/** Rasterizes user strokes into a centered 24x24 normalized grayscale bitmap */
function rasterizeStrokes(strokes: Stroke[]): Float32Array {
  const flat: Point[] = [];
  for (const s of strokes) for (const p of s) flat.push(p);
  const out = new Float32Array(GRID * GRID);
  if (flat.length === 0) return out;

  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const [x, y] of flat) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }

  const w = Math.max(10, maxX - minX);
  const h = Math.max(10, maxY - minY);
  const scale = (GRID - 6) / Math.max(w, h);
  const ox = (GRID - w * scale) / 2;
  const oy = (GRID - h * scale) / 2;

  const off = document.createElement('canvas');
  off.width = GRID;
  off.height = GRID;
  const ctx = off.getContext('2d');
  if (!ctx) return out;

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, GRID, GRID);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const s of strokes) {
    if (s.length === 0) continue;
    ctx.beginPath();
    ctx.moveTo((s[0][0] - minX) * scale + ox, (s[0][1] - minY) * scale + oy);
    if (s.length === 1) {
      ctx.lineTo((s[0][0] - minX) * scale + ox + 0.1, (s[0][1] - minY) * scale + oy + 0.1);
    } else {
      for (let i = 1; i < s.length; i++) {
        ctx.lineTo((s[i][0] - minX) * scale + ox, (s[i][1] - minY) * scale + oy);
      }
    }
    ctx.stroke();
  }

  const img = ctx.getImageData(0, 0, GRID, GRID).data;
  for (let i = 0; i < GRID * GRID; i++) {
    out[i] = img[i * 4] / 255;
  }
  return blur3x3(out);
}

/** Rasterizes a single Unicode symbol using the browser font into a 24x24 bitmap */
function rasterizeGlyph(char: string): { vec: Float32Array; aspect: number } {
  const big = 64;
  const c1 = document.createElement('canvas');
  c1.width = big;
  c1.height = big;
  const ctx = c1.getContext('2d');
  const empty = new Float32Array(GRID * GRID);
  if (!ctx) return { vec: empty, aspect: 1 };

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, big, big);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '44px "Cambria Math", "Segoe UI Symbol", "Apple Symbols", Georgia, serif';
  ctx.fillText(char, big / 2, big / 2 + 2);

  const d1 = ctx.getImageData(0, 0, big, big).data;
  let minX = big,
    minY = big,
    maxX = 0,
    maxY = 0;
  let found = false;
  for (let y = 0; y < big; y++) {
    for (let x = 0; x < big; x++) {
      if (d1[(y * big + x) * 4] > 40) {
        found = true;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (!found) return { vec: empty, aspect: 1 };

  const w = Math.max(4, maxX - minX + 1);
  const h = Math.max(4, maxY - minY + 1);
  const aspect = w / h;

  const c2 = document.createElement('canvas');
  c2.width = GRID;
  c2.height = GRID;
  const ctx2 = c2.getContext('2d');
  if (!ctx2) return { vec: empty, aspect };

  ctx2.fillStyle = '#000';
  ctx2.fillRect(0, 0, GRID, GRID);
  const scale = (GRID - 6) / Math.max(w, h);
  const dw = w * scale;
  const dh = h * scale;
  const ox = (GRID - dw) / 2;
  const oy = (GRID - dh) / 2;
  ctx2.drawImage(c1, minX, minY, w, h, ox, oy, dw, dh);

  const d2 = ctx2.getImageData(0, 0, GRID, GRID).data;
  const vec = new Float32Array(GRID * GRID);
  for (let i = 0; i < GRID * GRID; i++) vec[i] = d2[i * 4] / 255;
  return { vec: blur3x3(vec), aspect };
}

function blur3x3(src: Float32Array): Float32Array {
  const dst = new Float32Array(GRID * GRID);
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      let sum = 0;
      let wSum = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID) continue;
          const wt = dx === 0 && dy === 0 ? 4 : dx === 0 || dy === 0 ? 2 : 1;
          sum += src[ny * GRID + nx] * wt;
          wSum += wt;
        }
      }
      dst[y * GRID + x] = sum / wSum;
    }
  }
  return dst;
}

function cosineSim(a: Float32Array, b: Float32Array): number {
  let dot = 0,
    na = 0,
    nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export const SymbolBankModal: React.FC<SymbolBankModalProps> = ({
  open,
  onClose,
  onInsertSymbol,
}) => {
  const [tab, setTab] = useState<'browse' | 'draw'>('browse');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SymbolCategory | 'All'>('All');
  const [keepOpen, setKeepOpen] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [lastInserted, setLastInserted] = useState<string | null>(null);

  // Draw-to-find state
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const isDrawingRef = useRef(false);
  const glyphCacheRef = useRef<Array<{ entry: SymbolEntry; vec: Float32Array; aspect: number }> | null>(null);
  const [drawMatches, setDrawMatches] = useState<SymbolEntry[]>([]);
  const [hasStroke, setHasStroke] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setRecent(parsed.slice(0, 14));
      }
    } catch {
      // ignore
    }
  }, [open]);

  const redrawCanvas = useCallback(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);

    // Subtle crosshair guide
    ctx.strokeStyle = '#ebe6dc';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(c.width / 2, 12);
    ctx.lineTo(c.width / 2, c.height - 12);
    ctx.moveTo(12, c.height / 2);
    ctx.lineTo(c.width - 12, c.height / 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const stroke of strokesRef.current) {
      if (stroke.length === 0) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0][0], stroke[0][1]);
      if (stroke.length === 1) {
        ctx.lineTo(stroke[0][0] + 0.2, stroke[0][1] + 0.2);
      } else {
        for (let i = 1; i < stroke.length; i++) {
          ctx.lineTo(stroke[i][0], stroke[i][1]);
        }
      }
      ctx.stroke();
    }
  }, []);

  const ensureGlyphCache = useCallback(() => {
    if (glyphCacheRef.current) return glyphCacheRef.current;
    // Build bitmap index for single-character symbols only
    const singles = SYMBOL_BANK.filter((s) => Array.from(s.char).length === 1);
    const cache = singles.map((entry) => {
      const { vec, aspect } = rasterizeGlyph(entry.char);
      return { entry, vec, aspect };
    });
    glyphCacheRef.current = cache;
    return cache;
  }, []);

  const computeMatches = useCallback(() => {
    const strokes = strokesRef.current;
    if (strokes.length === 0) {
      setDrawMatches([]);
      setHasStroke(false);
      return;
    }
    setHasStroke(true);
    const cache = ensureGlyphCache();
    const userVec = rasterizeStrokes(strokes);

    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const s of strokes) {
      for (const [x, y] of s) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
    const userAspect = Math.max(8, maxX - minX) / Math.max(8, maxY - minY);

    const scored = cache
      .map(({ entry, vec, aspect }) => {
        const sim = cosineSim(userVec, vec);
        const aspectDiff = Math.abs(Math.log(Math.max(0.2, userAspect) / Math.max(0.2, aspect)));
        const score = sim - aspectDiff * 0.09;
        return { entry, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 16)
      .map((r) => r.entry);

    setDrawMatches(scored);
  }, [ensureGlyphCache]);

  useEffect(() => {
    if (open && tab === 'draw') {
      setTimeout(redrawCanvas, 40);
    }
  }, [open, tab, redrawCanvas]);

  const results = useMemo(() => searchSymbols(query, category), [query, category]);

  if (!open) return null;

  const handlePick = (char: string) => {
    onInsertSymbol(char);
    setLastInserted(char);
    setTimeout(() => setLastInserted((cur) => (cur === char ? null : cur)), 1400);
    const next = [char, ...recent.filter((r) => r !== char)].slice(0, 14);
    setRecent(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    if (!keepOpen) onClose();
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const c = canvasRef.current!;
    const rect = c.getBoundingClientRect();
    return [
      ((e.clientX - rect.left) / rect.width) * c.width,
      ((e.clientY - rect.top) / rect.height) * c.height,
    ];
  };

  const onCanvasDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    strokesRef.current.push([getCanvasPoint(e)]);
    redrawCanvas();
  };

  const onCanvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    e.preventDefault();
    const cur = strokesRef.current[strokesRef.current.length - 1];
    if (cur) cur.push(getCanvasPoint(e));
    redrawCanvas();
  };

  const onCanvasUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    computeMatches();
  };

  const handleClearCanvas = () => {
    strokesRef.current = [];
    redrawCanvas();
    setDrawMatches([]);
    setHasStroke(false);
  };

  const handleUndoStroke = () => {
    strokesRef.current.pop();
    redrawCanvas();
    computeMatches();
  };

  return (
    <div
      className="fixed inset-0 z-[75] bg-black/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div
        className="bg-[#fffefc] rounded-t-2xl sm:rounded-xl border border-[#dcd6ca] shadow-2xl w-full sm:max-w-3xl max-h-[88dvh] flex flex-col overflow-hidden pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#e0dbd1] bg-[#f8f5ef] flex items-center justify-between gap-2 flex-shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-[#b44c2a] flex-shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#1c1917] leading-tight truncate">
                Symbol Bank ({SYMBOL_BANK.length})
              </h2>
              <p className="text-[10.5px] text-[#78716c] truncate">
                Search by name, function, look (e.g. &ldquo;sideways 8&rdquo;, &ldquo;wavy line&rdquo;) or draw it
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <label className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-[#57534e] cursor-pointer">
              <input
                type="checkbox"
                checked={keepOpen}
                onChange={(e) => setKeepOpen(e.target.checked)}
                className="accent-[#1b365d]"
              />
              Keep open
            </label>
            <button onClick={onClose} className="p-1.5 text-[#57534e] hover:text-[#1c1917]">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="px-4 py-2 border-b border-[#ece7dd] bg-white flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
          <div className="inline-flex bg-[#f0ece3] p-0.5 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setTab('browse')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition-colors ${
                tab === 'browse' ? 'bg-white text-[#1c1917] shadow-sm' : 'text-[#57534e]'
              }`}
            >
              <Search className="w-3.5 h-3.5" /> Browse &amp; Search
            </button>
            <button
              type="button"
              onClick={() => setTab('draw')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition-colors ${
                tab === 'draw' ? 'bg-white text-[#b44c2a] shadow-sm' : 'text-[#57534e]'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" /> Draw to Find
            </button>
          </div>

          {lastInserted && (
            <span className="text-[11px] font-semibold text-[#2d6a4f] bg-[#edf5f0] border border-[#b7dcc6] px-2.5 py-0.5 rounded-full">
              Inserted &ldquo;{lastInserted}&rdquo;
            </span>
          )}
        </div>

        {/* Recent Strip */}
        {recent.length > 0 && (
          <div className="px-4 py-1.5 border-b border-[#ece7dd] bg-[#faf8f4] flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-shrink-0">
            <Clock className="w-3 h-3 text-[#a8a29e] flex-shrink-0" />
            {recent.map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => handlePick(ch)}
                className="min-w-[30px] h-7 px-1.5 rounded border border-[#dcd6ca] bg-white hover:border-[#1b365d] hover:bg-[#eef2f6] text-sm font-serif text-[#1c1917] flex-shrink-0"
              >
                {ch}
              </button>
            ))}
          </div>
        )}

        {/* TAB 1: BROWSE & SMART DESCRIPTION SEARCH */}
        {tab === 'browse' && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="px-4 pt-3 pb-2 space-y-2 flex-shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-[#a8a29e] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder='Try "upside down t", "reversible", "wavelength", "rupee", "sideways 8"...'
                  className="w-full pl-9 pr-8 py-2 rounded-lg border border-[#d6d0c4] bg-white text-sm focus:outline-none focus:ring-1 focus:ring-[#1b365d]"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#a8a29e] hover:text-[#1c1917]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {(['All', ...SYMBOL_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap border transition-colors ${
                      category === cat
                        ? 'bg-[#1b365d] border-[#1b365d] text-white'
                        : 'bg-white border-[#d6d0c4] text-[#57534e] hover:bg-[#f2efe9]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 pb-4 scroll-touch">
              {results.length === 0 ? (
                <div className="text-center py-10 space-y-2 text-xs text-[#78716c]">
                  <p>No symbols matched &ldquo;{query}&rdquo;.</p>
                  <button
                    type="button"
                    onClick={() => setTab('draw')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f8ede8] border border-[#e6c4b5] text-[#b44c2a] font-semibold"
                  >
                    <PenTool className="w-3.5 h-3.5" /> Try drawing it instead
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-1.5">
                  {results.map((s) => (
                    <button
                      key={`${s.category}-${s.char}-${s.name}`}
                      type="button"
                      onClick={() => handlePick(s.char)}
                      title={`${s.name} — ${s.keywords}`}
                      className="group p-2 rounded-lg border border-[#e0dbd1] bg-white hover:border-[#1b365d] hover:bg-[#eef2f6] active:scale-95 transition-all flex flex-col items-center justify-center gap-0.5 min-h-[60px]"
                    >
                      <span className="text-xl leading-none font-serif text-[#1c1917] group-hover:text-[#1b365d]">
                        {s.char}
                      </span>
                      <span className="text-[9.5px] leading-tight text-[#78716c] text-center line-clamp-1 w-full">
                        {s.name}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: DRAW TO FIND */}
        {tab === 'draw' && (
          <div className="flex-1 min-h-0 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
            <div className="sm:col-span-5 flex flex-col items-center gap-2.5">
              <div className="w-full max-w-[260px] aspect-square rounded-xl border-2 border-dashed border-[#c7c0b2] bg-white overflow-hidden shadow-inner relative">
                <canvas
                  ref={canvasRef}
                  width={DRAW_SIZE}
                  height={DRAW_SIZE}
                  onPointerDown={onCanvasDown}
                  onPointerMove={onCanvasMove}
                  onPointerUp={onCanvasUp}
                  onPointerCancel={onCanvasUp}
                  style={{ touchAction: 'none' }}
                  className="w-full h-full cursor-crosshair block"
                />
                {!hasStroke && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-[#a8a29e]">
                    Draw any symbol here
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 w-full max-w-[260px]">
                <button
                  type="button"
                  onClick={handleUndoStroke}
                  disabled={!hasStroke}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-2 rounded-lg border border-[#d6d0c4] bg-white hover:bg-[#f2efe9] text-xs font-medium disabled:opacity-40"
                >
                  <Undo2 className="w-3.5 h-3.5" /> Undo
                </button>
                <button
                  type="button"
                  onClick={handleClearCanvas}
                  disabled={!hasStroke}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-2 rounded-lg border border-[#d6d0c4] bg-white hover:bg-red-50 hover:text-red-700 text-xs font-medium disabled:opacity-40"
                >
                  <Eraser className="w-3.5 h-3.5" /> Clear
                </button>
              </div>
              <p className="text-[11px] text-[#78716c] text-center max-w-[260px]">
                Sketch ∞, ∑, √, θ, λ, Ω, ⊥, ⇌, ∠, Δ, ₹ or any shape using your finger or mouse.
              </p>
            </div>

            <div className="sm:col-span-7 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#57534e]">
                  {hasStroke ? 'Best Visual Matches' : 'Try sketching one of these'}
                </h3>
                {hasStroke && (
                  <span className="text-[10.5px] text-[#78716c]">Tap to insert</span>
                )}
              </div>

              {drawMatches.length === 0 ? (
                <div className="grid grid-cols-4 gap-2">
                  {['∑', '∫', '√', '∞', 'θ', 'λ', 'Ω', 'Δ', '⊥', '∠', '⇌', '₹'].map((ch) => {
                    const entry = SYMBOL_BANK.find((s) => s.char === ch);
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => handlePick(ch)}
                        className="p-2.5 rounded-lg border border-[#e0dbd1] bg-[#faf8f4] hover:border-[#b44c2a] flex flex-col items-center gap-0.5"
                      >
                        <span className="text-xl font-serif">{ch}</span>
                        <span className="text-[9.5px] text-[#78716c] truncate max-w-full">
                          {entry?.name || ch}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {drawMatches.map((s) => (
                    <button
                      key={`${s.category}-${s.char}`}
                      type="button"
                      onClick={() => handlePick(s.char)}
                      className="p-2.5 rounded-lg border border-[#e0dbd1] bg-white hover:border-[#b44c2a] hover:bg-[#f8ede8] active:scale-95 transition-all flex flex-col items-center justify-center gap-0.5"
                    >
                      <span className="text-2xl leading-none font-serif text-[#1c1917]">
                        {s.char}
                      </span>
                      <span className="text-[9.5px] text-[#78716c] text-center line-clamp-1 w-full">
                        {s.name}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
