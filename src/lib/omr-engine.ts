import { OmrConfig, OmrQuestionResult, OmrScanRecord, PaperSetCode } from '@/types/exam';

export const OMR_WIDTH = 794;
export const OMR_HEIGHT = 1123;

export const OMR_FIDUCIAL_SIZE = 24;
export const OMR_FIDUCIALS = {
  tl: { x: 40, y: 40 },
  tr: { x: OMR_WIDTH - 40, y: 40 },
  br: { x: OMR_WIDTH - 40, y: OMR_HEIGHT - 40 },
  bl: { x: 40, y: OMR_HEIGHT - 40 },
};

export interface OmrBubbleCoord {
  option: string;
  cx: number;
  cy: number;
  r: number;
}

export interface OmrRowLayout {
  questionNumber: number;
  labelX: number;
  y: number;
  bubbles: OmrBubbleCoord[];
}

export interface OmrColumnBox {
  colIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  startQ: number;
  endQ: number;
}

export interface RollNoColumnLayout {
  digitIndex: number;
  boxX: number;
  boxY: number;
  bubbles: OmrBubbleCoord[]; // digits '0'..'9'
}

export interface OmrSheetLayout {
  questionCount: number;
  optionCount: 4 | 5;
  optionKeys: string[];
  columns: number;
  rowsPerColumn: number;
  bubbleRadius: number;
  columnBoxes: OmrColumnBox[];
  rows: OmrRowLayout[];
  showRollNoGrid: boolean;
  showSetCodeGrid: boolean;
  rollColumns: RollNoColumnLayout[];
  setCodeBubbles: OmrBubbleCoord[];
}

const OPTION_KEYS_5 = ['A', 'B', 'C', 'D', 'E'];
const SET_CODES: PaperSetCode[] = ['A', 'B', 'C', 'D'];
export const ROLL_DIGITS = 6;

/**
 * Single source of truth for both printing the SVG OMR sheet AND optically
 * reading Roll Number, Set Code, and filled answer bubbles back from any scan.
 */
export function computeOmrLayout(
  questionCount: number,
  optionCount: 4 | 5,
  showRollNoGrid: boolean = true,
  showSetCodeGrid: boolean = true
): OmrSheetLayout {
  const safeCount = Math.max(1, Math.min(100, Math.round(questionCount)));
  const optionKeys = OPTION_KEYS_5.slice(0, optionCount);

  // Header Roll No 6-digit bubble grid (right side)
  const rollColumns: RollNoColumnLayout[] = [];
  const rollStartX = 508;
  const rollColStep = 28;
  const rollBoxY = 148;
  const rollBubbleStartY = 180;
  const rollBubbleStepY = 14.5;
  const rollR = 5.4;

  if (showRollNoGrid) {
    for (let d = 0; d < ROLL_DIGITS; d++) {
      const cx = rollStartX + d * rollColStep + 10;
      const bubbles: OmrBubbleCoord[] = [];
      for (let num = 0; num <= 9; num++) {
        bubbles.push({
          option: `${num}`,
          cx,
          cy: rollBubbleStartY + num * rollBubbleStepY,
          r: rollR,
        });
      }
      rollColumns.push({
        digitIndex: d,
        boxX: rollStartX + d * rollColStep,
        boxY: rollBoxY,
        bubbles,
      });
    }
  }

  // Test Set Code bubbles (A/B/C/D)
  const setCodeBubbles: OmrBubbleCoord[] = [];
  if (showSetCodeGrid) {
    SET_CODES.forEach((code, idx) => {
      setCodeBubbles.push({
        option: code,
        cx: 709,
        cy: 194 + idx * 28,
        r: 8.5,
      });
    });
  }

  // Answer bubble grid shifted slightly down when Roll No grid is enabled
  const gridTop = showRollNoGrid || showSetCodeGrid ? 350 : 296;
  const gridBottom = 1044;
  const gridLeft = 58;
  const gridRight = OMR_WIDTH - 58;

  let columns = 4;
  if (safeCount <= 30) columns = 2;
  else if (safeCount <= 60) columns = 3;
  else columns = 4;

  const rowsPerColumn = Math.ceil(safeCount / columns);
  const colGap = columns === 2 ? 36 : columns === 3 ? 22 : 16;
  const totalWidth = gridRight - gridLeft;
  const colWidth = (totalWidth - colGap * (columns - 1)) / columns;
  const headerBandH = 26;
  const availableRowH = gridBottom - gridTop - headerBandH - 10;
  const rowStep = Math.min(34, Math.max(21.5, availableRowH / Math.max(1, rowsPerColumn)));
  const bubbleRadius = Math.min(9.2, Math.max(6.8, rowStep * 0.34, colWidth / (optionCount * 4.1)));

  const columnBoxes: OmrColumnBox[] = [];
  const rows: OmrRowLayout[] = [];

  for (let c = 0; c < columns; c++) {
    const startQ = c * rowsPerColumn + 1;
    if (startQ > safeCount) break;
    const endQ = Math.min(safeCount, startQ + rowsPerColumn - 1);
    const x = gridLeft + c * (colWidth + colGap);
    const boxHeight = headerBandH + (endQ - startQ + 1) * rowStep + 10;

    columnBoxes.push({
      colIndex: c,
      x,
      y: gridTop,
      width: colWidth,
      height: boxHeight,
      startQ,
      endQ,
    });

    const labelWidth = Math.min(38, colWidth * 0.22);
    const bubblesAreaStart = x + labelWidth + 8;
    const bubblesAreaEnd = x + colWidth - 10;
    const bubbleStep =
      optionCount > 1
        ? (bubblesAreaEnd - bubblesAreaStart - bubbleRadius * 2) / (optionCount - 1)
        : 0;

    for (let q = startQ; q <= endQ; q++) {
      const rIdx = q - startQ;
      const cy = gridTop + headerBandH + rIdx * rowStep + rowStep / 2 + 2;
      const bubbles: OmrBubbleCoord[] = optionKeys.map((opt, oIdx) => ({
        option: opt,
        cx: bubblesAreaStart + bubbleRadius + oIdx * bubbleStep,
        cy,
        r: bubbleRadius,
      }));

      rows.push({
        questionNumber: q,
        labelX: x + labelWidth - 4,
        y: cy,
        bubbles,
      });
    }
  }

  return {
    questionCount: safeCount,
    optionCount,
    optionKeys,
    columns,
    rowsPerColumn,
    bubbleRadius,
    columnBoxes,
    rows,
    showRollNoGrid,
    showSetCodeGrid,
    rollColumns,
    setCodeBubbles,
  };
}

interface Point {
  x: number;
  y: number;
}

function findCornerFiducial(
  gray: Uint8ClampedArray,
  width: number,
  height: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  corner: 'tl' | 'tr' | 'br' | 'bl'
): Point | null {
  const rx0 = Math.max(0, Math.floor(x0));
  const ry0 = Math.max(0, Math.floor(y0));
  const rx1 = Math.min(width - 1, Math.floor(x1));
  const ry1 = Math.min(height - 1, Math.floor(y1));

  let minVal = 255;
  let sumVal = 0;
  let count = 0;
  for (let y = ry0; y <= ry1; y += 2) {
    for (let x = rx0; x <= rx1; x += 2) {
      const v = gray[y * width + x];
      if (v < minVal) minVal = v;
      sumVal += v;
      count++;
    }
  }
  const meanVal = count > 0 ? sumVal / count : 240;
  if (meanVal - minVal < 45) return null;

  const darkThresh = minVal + (meanVal - minVal) * 0.4;
  const win = Math.max(8, Math.round(Math.min(width, height) * 0.018));
  let bestScore = -1;
  let bestX = 0;
  let bestY = 0;

  for (let y = ry0; y <= ry1 - win; y += 3) {
    for (let x = rx0; x <= rx1 - win; x += 3) {
      let darkCount = 0;
      let total = 0;
      for (let dy = 0; dy < win; dy += 2) {
        const rowOff = (y + dy) * width;
        for (let dx = 0; dx < win; dx += 2) {
          if (gray[rowOff + x + dx] < darkThresh) darkCount++;
          total++;
        }
      }
      const density = darkCount / total;
      if (density < 0.65) continue;

      const normX = (x - rx0) / Math.max(1, rx1 - rx0);
      const normY = (y - ry0) / Math.max(1, ry1 - ry0);
      const cornerBias =
        corner === 'tl'
          ? 1 - normX + (1 - normY)
          : corner === 'tr'
          ? normX + (1 - normY)
          : corner === 'br'
          ? normX + normY
          : 1 - normX + normY;

      const score = density * 3 + cornerBias * 0.35;
      if (score > bestScore) {
        bestScore = score;
        bestX = x + win / 2;
        bestY = y + win / 2;
      }
    }
  }

  if (bestScore < 0) return null;

  const refineR = Math.round(win * 1.4);
  let sumX = 0;
  let sumY = 0;
  let darkHits = 0;
  for (
    let y = Math.max(ry0, Math.floor(bestY - refineR));
    y <= Math.min(ry1, Math.floor(bestY + refineR));
    y++
  ) {
    for (
      let x = Math.max(rx0, Math.floor(bestX - refineR));
      x <= Math.min(rx1, Math.floor(bestX + refineR));
      x++
    ) {
      if (gray[y * width + x] < darkThresh) {
        sumX += x;
        sumY += y;
        darkHits++;
      }
    }
  }

  if (darkHits < 12) return null;
  return { x: sumX / darkHits, y: sumY / darkHits };
}

function mapSheetToImage(
  sheetPt: Point,
  corners: { tl: Point; tr: Point; br: Point; bl: Point }
): Point {
  const u = (sheetPt.x - OMR_FIDUCIALS.tl.x) / (OMR_FIDUCIALS.tr.x - OMR_FIDUCIALS.tl.x);
  const v = (sheetPt.y - OMR_FIDUCIALS.tl.y) / (OMR_FIDUCIALS.bl.y - OMR_FIDUCIALS.tl.y);

  const topX = corners.tl.x + (corners.tr.x - corners.tl.x) * u;
  const topY = corners.tl.y + (corners.tr.y - corners.tl.y) * u;
  const botX = corners.bl.x + (corners.br.x - corners.bl.x) * u;
  const botY = corners.bl.y + (corners.br.y - corners.bl.y) * u;

  return {
    x: topX + (botX - topX) * v,
    y: topY + (botY - topY) * v,
  };
}

function sampleCircleMean(
  gray: Uint8ClampedArray,
  width: number,
  height: number,
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number
): number {
  let sum = 0;
  let count = 0;
  const r2In = rInner * rInner;
  const r2Out = rOuter * rOuter;
  const minX = Math.max(0, Math.floor(cx - rOuter));
  const maxX = Math.min(width - 1, Math.ceil(cx + rOuter));
  const minY = Math.max(0, Math.floor(cy - rOuter));
  const maxY = Math.min(height - 1, Math.ceil(cy + rOuter));

  for (let y = minY; y <= maxY; y++) {
    const dy = y - cy;
    const rowOff = y * width;
    for (let x = minX; x <= maxX; x++) {
      const dx = x - cx;
      const d2 = dx * dx + dy * dy;
      if (d2 >= r2In && d2 <= r2Out) {
        sum += gray[rowOff + x];
        count++;
      }
    }
  }
  return count > 0 ? sum / count : 240;
}

export function gradeOmrResults(
  results: OmrQuestionResult[],
  config: OmrConfig,
  setCode?: PaperSetCode
): {
  score: number;
  maxScore: number;
  correctCount: number;
  wrongCount: number;
  blankCount: number;
  multipleCount: number;
  accuracy: number;
} {
  const activeKey =
    (setCode && config.setAnswerKeys?.[setCode]) || config.answerKey;

  let correctCount = 0;
  let wrongCount = 0;
  let blankCount = 0;
  let multipleCount = 0;
  let gradedQuestions = 0;

  for (const r of results) {
    const keyOpt = activeKey[r.questionNumber]?.toUpperCase() || null;
    r.correctOption = keyOpt;

    if (!keyOpt) {
      r.status = 'no-key';
      if (r.detectedOption === null) blankCount++;
      else if (r.detectedOption === 'MULTIPLE') multipleCount++;
      continue;
    }

    gradedQuestions++;
    if (r.detectedOption === null) {
      r.status = 'blank';
      blankCount++;
    } else if (r.detectedOption === 'MULTIPLE') {
      r.status = 'multiple';
      multipleCount++;
    } else if (r.detectedOption === keyOpt) {
      r.status = 'correct';
      correctCount++;
    } else {
      r.status = 'wrong';
      wrongCount++;
    }
  }

  const maxScore = gradedQuestions * config.marksPerCorrect;
  const rawScore = correctCount * config.marksPerCorrect - wrongCount * config.negativeMarks;
  const score = Math.round(rawScore * 100) / 100;
  const attempted = correctCount + wrongCount + multipleCount;
  const accuracy = attempted > 0 ? Math.round((correctCount / attempted) * 100) : 0;

  return { score, maxScore, correctCount, wrongCount, blankCount, multipleCount, accuracy };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode OMR sheet image.'));
    img.src = src;
  });
}

/**
 * Scans an uploaded/captured OMR sheet image using 4-corner fiducial alignment.
 * Automatically reads Roll Number, Set Code (A/B/C/D), and answer bubbles, then
 * grades against the matching Set's Answer Key!
 */
export async function scanOmrImage(
  imageSrc: string,
  config: OmrConfig,
  meta: { studentName?: string; rollNo?: string; sourceName: string }
): Promise<OmrScanRecord> {
  const img = await loadImage(imageSrc);

  const targetW = 1000;
  const scale = Math.min(1.4, targetW / img.naturalWidth);
  const w = Math.max(400, Math.round(img.naturalWidth * scale));
  const h = Math.max(500, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  const gray = new Uint8ClampedArray(w * h);
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    gray[i] = Math.round(0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]);
  }

  const qW = w * 0.2;
  const qH = h * 0.16;
  const tl = findCornerFiducial(gray, w, h, 0, 0, qW, qH, 'tl');
  const tr = findCornerFiducial(gray, w, h, w - qW, 0, w - 1, qH, 'tr');
  const br = findCornerFiducial(gray, w, h, w - qW, h - qH, w - 1, h - 1, 'br');
  const bl = findCornerFiducial(gray, w, h, 0, h - qH, qW, h - 1, 'bl');

  const fiducialsFound = Boolean(tl && tr && br && bl);
  const corners = {
    tl: tl || { x: (OMR_FIDUCIALS.tl.x / OMR_WIDTH) * w, y: (OMR_FIDUCIALS.tl.y / OMR_HEIGHT) * h },
    tr: tr || { x: (OMR_FIDUCIALS.tr.x / OMR_WIDTH) * w, y: (OMR_FIDUCIALS.tr.y / OMR_HEIGHT) * h },
    br: br || { x: (OMR_FIDUCIALS.br.x / OMR_WIDTH) * w, y: (OMR_FIDUCIALS.br.y / OMR_HEIGHT) * h },
    bl: bl || { x: (OMR_FIDUCIALS.bl.x / OMR_WIDTH) * w, y: (OMR_FIDUCIALS.bl.y / OMR_HEIGHT) * h },
  };

  const pxScaleX = (corners.tr.x - corners.tl.x) / (OMR_FIDUCIALS.tr.x - OMR_FIDUCIALS.tl.x);
  const pxScaleY = (corners.bl.y - corners.tl.y) / (OMR_FIDUCIALS.bl.y - OMR_FIDUCIALS.tl.y);
  const avgScale = (Math.abs(pxScaleX) + Math.abs(pxScaleY)) / 2;

  const showRoll = config.showRollNoGrid !== false;
  const showSet = config.showSetCodeGrid !== false;
  const layout = computeOmrLayout(config.questionCount, config.optionCount, showRoll, showSet);

  const measureBubbleDelta = (b: OmrBubbleCoord) => {
    const pt = mapSheetToImage({ x: b.cx, y: b.cy }, corners);
    const rPx = Math.max(3.5, b.r * avgScale);
    const innerMean = sampleCircleMean(gray, w, h, pt.x, pt.y, 0, rPx * 0.68);
    const ringMean = sampleCircleMean(gray, w, h, pt.x, pt.y, rPx * 1.18, rPx * 1.55);
    return { delta: Math.max(0, (ringMean - innerMean) / Math.max(40, ringMean)), pt, rPx };
  };

  // Measure answer bubbles
  const results: OmrQuestionResult[] = [];
  const allDeltas: number[] = [];

  for (const row of layout.rows) {
    const fillScores: Record<string, number> = {};
    for (const b of row.bubbles) {
      const { delta } = measureBubbleDelta(b);
      fillScores[b.option] = Math.round(delta * 1000) / 1000;
      allDeltas.push(delta);
    }
    results.push({
      questionNumber: row.questionNumber,
      detectedOption: null,
      correctOption: null,
      status: 'blank',
      confidence: 0,
      fillScores,
    });
  }

  const sorted = [...allDeltas].sort((a, b) => a - b);
  const p25 = sorted[Math.floor(sorted.length * 0.25)] ?? 0.05;
  const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0.6;
  const fillThreshold = Math.max(0.24, Math.min(0.45, p25 + (p95 - p25) * 0.42));

  // Detect Set Code bubble
  let detectedSetCode: PaperSetCode | undefined;
  if (showSet && layout.setCodeBubbles.length > 0) {
    const scored = layout.setCodeBubbles.map((b) => ({
      code: b.option as PaperSetCode,
      ...measureBubbleDelta(b),
    }));
    scored.sort((a, b) => b.delta - a.delta);
    if (scored[0] && scored[0].delta >= Math.max(0.25, fillThreshold * 0.85)) {
      detectedSetCode = scored[0].code;
    }
  }

  // Detect Roll Number bubble grid
  let detectedRollNo = '';
  if (showRoll && layout.rollColumns.length > 0) {
    const digits: string[] = [];
    for (const col of layout.rollColumns) {
      const scored = col.bubbles.map((b) => ({
        digit: b.option,
        ...measureBubbleDelta(b),
      }));
      scored.sort((a, b) => b.delta - a.delta);
      if (scored[0] && scored[0].delta >= Math.max(0.25, fillThreshold * 0.8)) {
        digits.push(scored[0].digit);
      }
    }
    detectedRollNo = digits.join('');
  }

  // Classify answer rows
  for (const r of results) {
    const entries = Object.entries(r.fillScores).sort((a, b) => b[1] - a[1]);
    const filled = entries.filter(([, score]) => score >= fillThreshold);

    if (filled.length === 0) {
      r.detectedOption = null;
      r.confidence = 1 - Math.min(1, (entries[0]?.[1] || 0) / fillThreshold);
    } else if (filled.length > 1 && filled[1][1] >= filled[0][1] * 0.72) {
      r.detectedOption = 'MULTIPLE';
      r.confidence = 0.5;
    } else {
      r.detectedOption = filled[0][0];
      const gap = filled[0][1] - (entries[1]?.[1] || 0);
      r.confidence = Math.min(1, 0.5 + gap);
    }
  }

  const summary = gradeOmrResults(results, config, detectedSetCode);

  // Draw crisp audit overlay
  ctx.lineWidth = Math.max(2, avgScale * 2);

  // Fiducials
  ctx.strokeStyle = fiducialsFound ? '#059669' : '#d97706';
  [corners.tl, corners.tr, corners.br, corners.bl].forEach((pt) => {
    const half = (OMR_FIDUCIAL_SIZE * avgScale) / 2 + 4;
    ctx.strokeRect(pt.x - half, pt.y - half, half * 2, half * 2);
  });

  // Highlight detected Set Code
  if (detectedSetCode) {
    const sb = layout.setCodeBubbles.find((b) => b.option === detectedSetCode);
    if (sb) {
      const pt = mapSheetToImage({ x: sb.cx, y: sb.cy }, corners);
      ctx.strokeStyle = '#1b365d';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, sb.r * avgScale + 2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Highlight detected Roll No digits
  if (detectedRollNo) {
    layout.rollColumns.forEach((col, idx) => {
      const d = detectedRollNo[idx];
      const b = col.bubbles.find((x) => x.option === d);
      if (!b) return;
      const pt = mapSheetToImage({ x: b.cx, y: b.cy }, corners);
      ctx.strokeStyle = '#1b365d';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, b.r * avgScale + 1.5, 0, Math.PI * 2);
      ctx.stroke();
    });
  }

  // Highlight answers
  for (let i = 0; i < layout.rows.length; i++) {
    const row = layout.rows[i];
    const res = results[i];
    for (const b of row.bubbles) {
      const pt = mapSheetToImage({ x: b.cx, y: b.cy }, corners);
      const rPx = Math.max(5, b.r * avgScale + 2);
      const isDetected = res.detectedOption === b.option;
      const isKey = res.correctOption === b.option;

      if (res.status === 'correct' && isDetected) {
        ctx.strokeStyle = '#059669';
        ctx.fillStyle = 'rgba(5, 150, 105, 0.22)';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (res.status === 'wrong' && isDetected) {
        ctx.strokeStyle = '#dc2626';
        ctx.fillStyle = 'rgba(220, 38, 38, 0.22)';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (res.status === 'multiple' && (res.fillScores[b.option] || 0) >= fillThreshold) {
        ctx.strokeStyle = '#d97706';
        ctx.fillStyle = 'rgba(217, 119, 6, 0.22)';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (
        isKey &&
        (res.status === 'wrong' || res.status === 'blank' || res.status === 'multiple')
      ) {
        ctx.strokeStyle = '#1b365d';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rPx, 0, Math.PI * 2);
        ctx.stroke();
      } else if (res.status === 'no-key' && isDetected) {
        ctx.strokeStyle = '#1b365d';
        ctx.fillStyle = 'rgba(27, 54, 93, 0.18)';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  return {
    id: `omr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    studentName: meta.studentName || (detectedRollNo ? `Roll ${detectedRollNo}` : 'Student'),
    rollNo: meta.rollNo || detectedRollNo || '',
    detectedRollNo: detectedRollNo || undefined,
    setCode: detectedSetCode,
    scannedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    sourceName: meta.sourceName,
    ...summary,
    results,
    overlayDataUrl: canvas.toDataURL('image/jpeg', 0.88),
    fiducialsFound,
  };
}

/**
 * Generates a realistic filled-in OMR sheet PNG matching our exact layout
 * (including Roll Number + Set Code bubbles) for instant one-click demo testing.
 */
export function generateDemoOmrSheetDataUrl(
  config: OmrConfig,
  institutionName: string,
  examTitle: string,
  setCode: PaperSetCode = 'A'
): { dataUrl: string; studentName: string; rollNo: string } {
  const canvas = document.createElement('canvas');
  canvas.width = OMR_WIDTH;
  canvas.height = OMR_HEIGHT;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, OMR_WIDTH, OMR_HEIGHT);
  ctx.strokeStyle = '#d4d4d4';
  ctx.lineWidth = 1;
  ctx.strokeRect(18, 18, OMR_WIDTH - 36, OMR_HEIGHT - 36);

  ctx.fillStyle = '#000000';
  const half = OMR_FIDUCIAL_SIZE / 2;
  Object.values(OMR_FIDUCIALS).forEach((p) => {
    ctx.fillRect(p.x - half, p.y - half, OMR_FIDUCIAL_SIZE, OMR_FIDUCIAL_SIZE);
  });

  ctx.fillStyle = '#111111';
  ctx.textAlign = 'center';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText(institutionName || 'INSTITUTION', OMR_WIDTH / 2, 86);
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(`${examTitle || 'OMR TEST'} — OMR ANSWER SHEET`, OMR_WIDTH / 2, 108);

  const demoRoll = '102405';
  const showRoll = config.showRollNoGrid !== false;
  const showSet = config.showSetCodeGrid !== false;
  const layout = computeOmrLayout(config.questionCount, config.optionCount, showRoll, showSet);

  // Fill demo Roll Number bubbles
  if (showRoll) {
    layout.rollColumns.forEach((col, idx) => {
      const targetDigit = demoRoll[idx];
      ctx.strokeStyle = '#444444';
      ctx.lineWidth = 1;
      ctx.strokeRect(col.boxX, col.boxY, 20, 20);
      ctx.fillStyle = '#111111';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(targetDigit, col.boxX + 10, col.boxY + 11);

      col.bubbles.forEach((b) => {
        ctx.beginPath();
        ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2);
        if (b.option === targetDigit) {
          ctx.fillStyle = '#1f2937';
          ctx.fill();
        } else {
          ctx.strokeStyle = '#666666';
          ctx.lineWidth = 0.9;
          ctx.stroke();
        }
      });
    });
  }

  // Fill demo Set Code bubble
  if (showSet) {
    layout.setCodeBubbles.forEach((b) => {
      ctx.beginPath();
      ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2);
      if (b.option === setCode) {
        ctx.fillStyle = '#1f2937';
        ctx.fill();
      } else {
        ctx.strokeStyle = '#555555';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    });
  }

  for (const box of layout.columnBoxes) {
    ctx.strokeStyle = '#444444';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(box.x, box.y, box.width, box.height);
    ctx.fillStyle = '#f2f2f0';
    ctx.fillRect(box.x + 1, box.y + 1, box.width - 2, 24);
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Q.No', box.x + 8, box.y + 16);
  }

  const keyMap = config.setAnswerKeys?.[setCode] || config.answerKey;
  for (const row of layout.rows) {
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${row.questionNumber}.`, row.labelX, row.y);

    const keyOpt = keyMap[row.questionNumber];
    let pick: string | null = null;
    const roll = (row.questionNumber * 37) % 20;
    if (keyOpt) {
      if (roll < 15) pick = keyOpt;
      else if (roll < 18) pick = layout.optionKeys.find((k) => k !== keyOpt) || keyOpt;
      else pick = null;
    } else {
      pick = roll < 17 ? layout.optionKeys[row.questionNumber % layout.optionKeys.length] : null;
    }

    for (const b of row.bubbles) {
      ctx.beginPath();
      ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2);
      if (b.option === pick) {
        ctx.fillStyle = '#1f2937';
        ctx.fill();
      } else {
        ctx.strokeStyle = '#555555';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#666666';
        ctx.font = 'bold 8.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.option, b.cx, b.cy + 0.5);
      }
    }
  }

  return {
    dataUrl: canvas.toDataURL('image/png'),
    studentName: `Aarav Sharma (Demo Set ${setCode})`,
    rollNo: demoRoll,
  };
}

export function exportOmrResultsCsv(records: OmrScanRecord[], examTitle: string): void {
  const header = [
    'Roll No',
    'Student Name',
    'Set',
    'Score',
    'Max Marks',
    'Correct',
    'Wrong',
    'Blank',
    'Multiple',
    'Accuracy %',
    'Scanned At',
  ];
  const rows = records.map((r) => [
    `"${(r.rollNo || r.detectedRollNo || '').replace(/"/g, '""')}"`,
    `"${(r.studentName || '').replace(/"/g, '""')}"`,
    `"${r.setCode || 'A'}"`,
    r.score,
    r.maxScore,
    r.correctCount,
    r.wrongCount,
    r.blankCount,
    r.multipleCount,
    r.accuracy,
    `"${r.scannedAt}"`,
  ]);
  const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(examTitle || 'OMR_Results').replace(/[^a-zA-Z0-9_\-]/g, '_')}_Results.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
