'use client';

import React from 'react';
import { ExamTemplate, OmrConfig, PaperSetCode } from '@/types/exam';
import {
  OMR_WIDTH,
  OMR_HEIGHT,
  OMR_FIDUCIAL_SIZE,
  OMR_FIDUCIALS,
  computeOmrLayout,
} from '@/lib/omr-engine';
import { ScaledSheet } from './A4PaperPreview';

interface OmrSheetPrintableProps {
  template: ExamTemplate;
  config: OmrConfig;
  setCode?: PaperSetCode;
  scale?: 'fit' | number;
  maxFitScale?: number;
  showAnswerKeyOverlay?: boolean;
  onFitScaleChange?: (fitScale: number) => void;
  containerId?: string;
}

export const OmrSheetPrintable: React.FC<OmrSheetPrintableProps> = ({
  template,
  config,
  setCode,
  scale = 'fit',
  maxFitScale = 1,
  showAnswerKeyOverlay = false,
  onFitScaleChange,
  containerId = 'printable-omr-sheet',
}) => {
  const showRoll = config.showRollNoGrid !== false;
  const showSet = config.showSetCodeGrid !== false;
  const layout = computeOmrLayout(config.questionCount, config.optionCount, showRoll, showSet);
  const half = OMR_FIDUCIAL_SIZE / 2;
  const activeKey = (setCode && config.setAnswerKeys?.[setCode]) || config.answerKey;

  return (
    <div id={containerId} className="flex flex-col items-center w-full min-w-0 mx-auto print-reset">
      <ScaledSheet
        scaleMode={scale}
        maxFitScale={maxFitScale}
        onFitScaleChange={onFitScaleChange}
        pageLabel={
          showAnswerKeyOverlay
            ? `OMR Master Key${setCode ? ` — Set ${setCode}` : ''}`
            : `Printable Student OMR Sheet${setCode ? ` — Set ${setCode}` : ''}`
        }
      >
        <div className="a4-sheet">
          <svg
            viewBox={`0 0 ${OMR_WIDTH} ${OMR_HEIGHT}`}
            width={OMR_WIDTH}
            height={OMR_HEIGHT}
            className="block w-full h-full bg-white"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Outer subtle frame */}
            <rect
              x={18}
              y={18}
              width={OMR_WIDTH - 36}
              height={OMR_HEIGHT - 36}
              fill="none"
              stroke="#d4d4d4"
              strokeWidth={1}
            />

            {/* 4 Corner Black Fiducial Markers */}
            {Object.values(OMR_FIDUCIALS).map((p, idx) => (
              <rect
                key={idx}
                x={p.x - half}
                y={p.y - half}
                width={OMR_FIDUCIAL_SIZE}
                height={OMR_FIDUCIAL_SIZE}
                fill="#000000"
              />
            ))}

            {/* Header */}
            <text
              x={OMR_WIDTH / 2}
              y={80}
              textAnchor="middle"
              fontFamily="Georgia, serif"
              fontWeight="700"
              fontSize="18.5"
              fill="#111111"
            >
              {(template.institution.name || 'INSTITUTION NAME').toUpperCase()}
            </text>
            <text
              x={OMR_WIDTH / 2}
              y={102}
              textAnchor="middle"
              fontFamily="system-ui, sans-serif"
              fontWeight="700"
              fontSize="11.5"
              letterSpacing="1.4"
              fill="#1f2937"
            >
              {(config.sheetTitle || `${template.examTitle} — OMR ANSWER SHEET`).toUpperCase()}
            </text>
            {showAnswerKeyOverlay && (
              <text
                x={OMR_WIDTH / 2}
                y={119}
                textAnchor="middle"
                fontFamily="system-ui, sans-serif"
                fontWeight="700"
                fontSize="10"
                fill="#1b365d"
              >
                [ TEACHER MASTER ANSWER KEY{setCode ? ` · SET ${setCode}` : ''} ]
              </text>
            )}
            <line x1={58} y1={128} x2={OMR_WIDTH - 58} y2={128} stroke="#111111" strokeWidth={1.4} />

            {/* Left Student Info & Instructions Box */}
            <rect
              x={58}
              y={136}
              width={436}
              height={196}
              fill="none"
              stroke="#444444"
              strokeWidth={1}
            />
            <text x={70} y={154} fontSize="9" fontWeight="700" fill="#525252" fontFamily="system-ui, sans-serif">
              STUDENT&apos;S NAME (BLOCK LETTERS)
            </text>
            <line x1={70} y1={174} x2={482} y2={174} stroke="#737373" strokeWidth={0.8} />

            <text x={70} y={194} fontSize="9" fontWeight="700" fill="#525252" fontFamily="system-ui, sans-serif">
              SUBJECT: {template.metadata.subject || '—'}
            </text>
            <text x={290} y={194} fontSize="9" fontWeight="700" fill="#525252" fontFamily="system-ui, sans-serif">
              CLASS: {template.metadata.gradeClass || '—'}
            </text>

            <text x={70} y={214} fontSize="9" fill="#525252" fontFamily="system-ui, sans-serif">
              Date: __________________   Marks: {config.questionCount * config.marksPerCorrect} (+{config.marksPerCorrect} / -{config.negativeMarks})
            </text>

            <line x1={58} y1={226} x2={494} y2={226} stroke="#d4d4d4" strokeWidth={0.8} />
            <text x={70} y={244} fontSize="9" fontWeight="700" fill="#171717" fontFamily="system-ui, sans-serif">
              CANDIDATE SIGNATURE
            </text>
            <text x={290} y={244} fontSize="9" fontWeight="700" fill="#171717" fontFamily="system-ui, sans-serif">
              INVIGILATOR SIGNATURE
            </text>
            <line x1={276} y1={226} x2={276} y2={272} stroke="#d4d4d4" strokeWidth={0.8} />
            <line x1={58} y1={272} x2={494} y2={272} stroke="#d4d4d4" strokeWidth={0.8} />

            {/* Marking guide inside left box */}
            <rect x={59} y={273} width={434} height={58} fill="#f7f7f5" />
            <text x={70} y={289} fontSize="8.5" fontWeight="700" fill="#171717" fontFamily="system-ui, sans-serif">
              MARKING INSTRUCTIONS:
            </text>
            <text x={70} y={303} fontSize="8.2" fill="#404040" fontFamily="system-ui, sans-serif">
              • Use BLUE/BLACK ballpoint pen only.  • Darken one circle completely per row.
            </text>
            <text x={70} y={317} fontSize="8.2" fill="#404040" fontFamily="system-ui, sans-serif">
              • Do not fold or mark corner squares.   RIGHT:
            </text>
            <circle cx={268} cy={314} r={6} fill="#111111" stroke="#111111" strokeWidth={1} />
            <text x={286} y={317} fontSize="8.2" fill="#404040" fontFamily="system-ui, sans-serif">
              WRONG:
            </text>
            <circle cx={332} cy={314} r={6} fill="none" stroke="#525252" strokeWidth={0.9} />
            <path d="M328 314 L331 317 L337 310" stroke="#111111" strokeWidth={1.1} fill="none" />
            <circle cx={352} cy={314} r={6} fill="none" stroke="#525252" strokeWidth={0.9} />
            <path d="M348 310 L356 318 M356 310 L348 318" stroke="#111111" strokeWidth={1.1} />

            {/* Right Box: 6-digit Roll Number Bubble Grid */}
            {showRoll && (
              <g>
                <rect x={502} y={136} width={174} height={196} fill="none" stroke="#444444" strokeWidth={1} />
                <text
                  x={589}
                  y={145}
                  textAnchor="middle"
                  fontSize="7.5"
                  fontWeight="700"
                  fill="#171717"
                  fontFamily="system-ui, sans-serif"
                >
                  ROLL NUMBER
                </text>
                {layout.rollColumns.map((col) => (
                  <g key={col.digitIndex}>
                    <rect
                      x={col.boxX}
                      y={col.boxY}
                      width={20}
                      height={20}
                      fill="#ffffff"
                      stroke="#404040"
                      strokeWidth={0.9}
                    />
                    {col.bubbles.map((b) => (
                      <g key={b.option}>
                        <circle
                          cx={b.cx}
                          cy={b.cy}
                          r={b.r}
                          fill="#ffffff"
                          stroke="#525252"
                          strokeWidth={0.85}
                        />
                        <text
                          x={b.cx}
                          y={b.cy + 2.4}
                          textAnchor="middle"
                          fontSize="6.5"
                          fontWeight="600"
                          fill="#525252"
                          fontFamily="system-ui, sans-serif"
                        >
                          {b.option}
                        </text>
                      </g>
                    ))}
                  </g>
                ))}
              </g>
            )}

            {/* Far Right Box: Set Code Bubbles (A/B/C/D) */}
            {showSet && (
              <g>
                <rect x={682} y={136} width={54} height={196} fill="none" stroke="#444444" strokeWidth={1} />
                <text
                  x={709}
                  y={152}
                  textAnchor="middle"
                  fontSize="7.5"
                  fontWeight="700"
                  fill="#171717"
                  fontFamily="system-ui, sans-serif"
                >
                  SET
                </text>
                <text
                  x={709}
                  y={163}
                  textAnchor="middle"
                  fontSize="7.5"
                  fontWeight="700"
                  fill="#171717"
                  fontFamily="system-ui, sans-serif"
                >
                  CODE
                </text>
                {layout.setCodeBubbles.map((b) => {
                  const isFilled = setCode === b.option;
                  return (
                    <g key={b.option}>
                      <circle
                        cx={b.cx}
                        cy={b.cy}
                        r={b.r}
                        fill={isFilled ? '#1b365d' : '#ffffff'}
                        stroke={isFilled ? '#1b365d' : '#404040'}
                        strokeWidth={1.1}
                      />
                      <text
                        x={b.cx}
                        y={b.cy + 3}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="700"
                        fill={isFilled ? '#ffffff' : '#171717'}
                        fontFamily="system-ui, sans-serif"
                      >
                        {b.option}
                      </text>
                    </g>
                  );
                })}
              </g>
            )}

            {/* Answer Bubble Columns */}
            {layout.columnBoxes.map((box) => (
              <g key={box.colIndex}>
                <rect
                  x={box.x}
                  y={box.y}
                  width={box.width}
                  height={box.height}
                  fill="none"
                  stroke="#333333"
                  strokeWidth={1}
                />
                <rect x={box.x + 0.5} y={box.y + 0.5} width={box.width - 1} height={25} fill="#efefec" />
                <line
                  x1={box.x}
                  y1={box.y + 26}
                  x2={box.x + box.width}
                  y2={box.y + 26}
                  stroke="#333333"
                  strokeWidth={0.8}
                />
                <text
                  x={box.x + 10}
                  y={box.y + 16.5}
                  fontSize="9.5"
                  fontWeight="700"
                  fill="#171717"
                  fontFamily="system-ui, sans-serif"
                >
                  Q.No
                </text>
                <text
                  x={box.x + box.width / 2 + 12}
                  y={box.y + 16.5}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  fill="#171717"
                  fontFamily="system-ui, sans-serif"
                >
                  RESPONSE
                </text>
              </g>
            ))}

            {/* Question Rows */}
            {layout.rows.map((row, idx) => {
              const keyOpt = showAnswerKeyOverlay ? activeKey[row.questionNumber] : null;
              return (
                <g key={row.questionNumber}>
                  {idx % 5 === 4 && (
                    <line
                      x1={
                        layout.columnBoxes.find(
                          (b) => row.questionNumber >= b.startQ && row.questionNumber <= b.endQ
                        )?.x || 58
                      }
                      y1={row.y + layout.bubbleRadius + 4}
                      x2={
                        (layout.columnBoxes.find(
                          (b) => row.questionNumber >= b.startQ && row.questionNumber <= b.endQ
                        )?.x || 58) +
                        (layout.columnBoxes.find(
                          (b) => row.questionNumber >= b.startQ && row.questionNumber <= b.endQ
                        )?.width || 100)
                      }
                      y2={row.y + layout.bubbleRadius + 4}
                      stroke="#e5e5e0"
                      strokeWidth={0.6}
                    />
                  )}
                  <text
                    x={row.labelX}
                    y={row.y + 3.5}
                    textAnchor="end"
                    fontSize="10.2"
                    fontWeight="700"
                    fill="#171717"
                    fontFamily="system-ui, sans-serif"
                  >
                    {row.questionNumber}.
                  </text>
                  {row.bubbles.map((b) => {
                    const isFilledKey = keyOpt === b.option;
                    return (
                      <g key={b.option}>
                        <circle
                          cx={b.cx}
                          cy={b.cy}
                          r={b.r}
                          fill={isFilledKey ? '#1b365d' : '#ffffff'}
                          stroke={isFilledKey ? '#1b365d' : '#404040'}
                          strokeWidth={1.1}
                        />
                        <text
                          x={b.cx}
                          y={b.cy + 3}
                          textAnchor="middle"
                          fontSize="8.2"
                          fontWeight="700"
                          fill={isFilledKey ? '#ffffff' : '#404040'}
                          fontFamily="system-ui, sans-serif"
                        >
                          {b.option}
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {/* Footer */}
            <line x1={58} y1={1058} x2={OMR_WIDTH - 58} y2={1058} stroke="#d4d4d4" strokeWidth={0.8} />
            <text
              x={OMR_WIDTH / 2}
              y={1077}
              textAnchor="middle"
              fontSize="8.8"
              fill="#737373"
              fontFamily="system-ui, sans-serif"
              letterSpacing="0.9"
            >
              OMR-{config.questionCount}Q-{config.optionCount}OPT · DO NOT STAPLE OR TEAR · KEEP ALL 4 CORNER SQUARES CLEAR
            </text>
          </svg>
        </div>
      </ScaledSheet>
    </div>
  );
};
