'use client';

import React from 'react';
import { ExamTemplate, OmrConfig } from '@/types/exam';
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
  scale?: 'fit' | number;
  maxFitScale?: number;
  showAnswerKeyOverlay?: boolean;
  containerId?: string;
}

export const OmrSheetPrintable: React.FC<OmrSheetPrintableProps> = ({
  template,
  config,
  scale = 'fit',
  maxFitScale = 1,
  showAnswerKeyOverlay = false,
  containerId = 'printable-omr-sheet',
}) => {
  const layout = computeOmrLayout(config.questionCount, config.optionCount);
  const half = OMR_FIDUCIAL_SIZE / 2;

  return (
    <div id={containerId} className="flex flex-col w-fit min-w-full mx-auto print-reset">
      <ScaledSheet
        scaleMode={scale}
        maxFitScale={maxFitScale}
        pageLabel={showAnswerKeyOverlay ? 'OMR Answer Key Sheet' : 'Printable Student OMR Sheet'}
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

            {/* 4 Corner Black Fiducial Markers for Automated Optical Alignment */}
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

            {/* Sheet Header */}
            <text
              x={OMR_WIDTH / 2}
              y={84}
              textAnchor="middle"
              fontFamily="Georgia, serif"
              fontWeight="700"
              fontSize="19"
              fill="#111111"
            >
              {(template.institution.name || 'INSTITUTION NAME').toUpperCase()}
            </text>
            <text
              x={OMR_WIDTH / 2}
              y={106}
              textAnchor="middle"
              fontFamily="system-ui, sans-serif"
              fontWeight="700"
              fontSize="12.5"
              letterSpacing="1.5"
              fill="#1f2937"
            >
              {(config.sheetTitle || `${template.examTitle} — OMR ANSWER SHEET`).toUpperCase()}
            </text>
            {showAnswerKeyOverlay && (
              <text
                x={OMR_WIDTH / 2}
                y={124}
                textAnchor="middle"
                fontFamily="system-ui, sans-serif"
                fontWeight="700"
                fontSize="10.5"
                fill="#1b365d"
              >
                [ TEACHER MASTER ANSWER KEY ]
              </text>
            )}

            {/* Metadata strip */}
            <line x1={58} y1={134} x2={OMR_WIDTH - 58} y2={134} stroke="#111111" strokeWidth={1.5} />

            {/* Student Details Box */}
            <rect
              x={58}
              y={144}
              width={OMR_WIDTH - 116}
              height={76}
              fill="none"
              stroke="#444444"
              strokeWidth={1}
            />
            <line x1={58} y1={182} x2={OMR_WIDTH - 58} y2={182} stroke="#a3a3a3" strokeWidth={0.8} />
            <line x1={470} y1={144} x2={470} y2={220} stroke="#a3a3a3" strokeWidth={0.8} />

            <text x={70} y={160} fontSize="9.5" fontWeight="700" fill="#525252" fontFamily="system-ui, sans-serif">
              STUDENT&apos;S NAME (IN BLOCK LETTERS)
            </text>
            <text x={482} y={160} fontSize="9.5" fontWeight="700" fill="#525252" fontFamily="system-ui, sans-serif">
              ROLL NUMBER
            </text>
            {/* Individual roll digit boxes */}
            {[0, 1, 2, 3, 4, 5, 6, 7].map((d) => (
              <rect
                key={d}
                x={482 + d * 28}
                y={165}
                width={24}
                height={14}
                fill="none"
                stroke="#525252"
                strokeWidth={0.8}
              />
            ))}

            <text x={70} y={197} fontSize="9.5" fontWeight="700" fill="#525252" fontFamily="system-ui, sans-serif">
              SUBJECT: {template.metadata.subject || '—'}   |   CLASS: {template.metadata.gradeClass || '—'}
            </text>
            <text x={70} y={212} fontSize="9" fill="#525252" fontFamily="system-ui, sans-serif">
              Date: ___________________      Total Marks: {config.questionCount * config.marksPerCorrect}   (+{config.marksPerCorrect} / -{config.negativeMarks})
            </text>

            <text x={482} y={197} fontSize="9.5" fontWeight="700" fill="#525252" fontFamily="system-ui, sans-serif">
              CANDIDATE SIGNATURE
            </text>

            {/* Instructions Box */}
            <rect
              x={58}
              y={230}
              width={OMR_WIDTH - 116}
              height={46}
              fill="#f7f7f5"
              stroke="#a3a3a3"
              strokeWidth={0.8}
            />
            <text x={70} y={248} fontSize="9.5" fontWeight="700" fill="#171717" fontFamily="system-ui, sans-serif">
              INSTRUCTIONS FOR MARKING:
            </text>
            <text x={70} y={263} fontSize="9" fill="#404040" fontFamily="system-ui, sans-serif">
              1. Use BLUE or BLACK ballpoint pen only.   2. Darken the circle completely.   3. Do not fold, crease, or mark the 4 black corner squares.
            </text>
            {/* Correct vs wrong marking visual guide */}
            <text x={582} y={256} fontSize="8.5" fontWeight="700" fill="#404040" fontFamily="system-ui, sans-serif">
              RIGHT:
            </text>
            <circle cx={622} cy={253} r={7} fill="#111111" stroke="#111111" strokeWidth={1} />
            <text x={642} y={256} fontSize="8.5" fontWeight="700" fill="#404040" fontFamily="system-ui, sans-serif">
              WRONG:
            </text>
            <circle cx={686} cy={253} r={7} fill="none" stroke="#525252" strokeWidth={1} />
            <path d="M681 253 L685 257 L692 249" stroke="#111111" strokeWidth={1.2} fill="none" />
            <circle cx={708} cy={253} r={7} fill="none" stroke="#525252" strokeWidth={1} />
            <path d="M704 249 L712 257 M712 249 L704 257" stroke="#111111" strokeWidth={1.2} />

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
                <rect
                  x={box.x + 0.5}
                  y={box.y + 0.5}
                  width={box.width - 1}
                  height={25}
                  fill="#efefec"
                />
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

            {/* Question Rows & Bubbles */}
            {layout.rows.map((row, idx) => {
              const isKeyRow = showAnswerKeyOverlay && config.answerKey[row.questionNumber];
              return (
                <g key={row.questionNumber}>
                  {/* Subtle zebra tint every 5 rows for easy human eye tracking */}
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
                    fontSize="10.5"
                    fontWeight="700"
                    fill="#171717"
                    fontFamily="system-ui, sans-serif"
                  >
                    {row.questionNumber}.
                  </text>
                  {row.bubbles.map((b) => {
                    const isFilledKey = isKeyRow === b.option;
                    return (
                      <g key={b.option}>
                        <circle
                          cx={b.cx}
                          cy={b.cy}
                          r={b.r}
                          fill={isFilledKey ? '#1b365d' : '#ffffff'}
                          stroke={isFilledKey ? '#1b365d' : '#404040'}
                          strokeWidth={1.15}
                        />
                        <text
                          x={b.cx}
                          y={b.cy + 3}
                          textAnchor="middle"
                          fontSize="8.5"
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
            <line x1={58} y1={1054} x2={OMR_WIDTH - 58} y2={1054} stroke="#d4d4d4" strokeWidth={0.8} />
            <text
              x={OMR_WIDTH / 2}
              y={1074}
              textAnchor="middle"
              fontSize="9"
              fill="#737373"
              fontFamily="system-ui, sans-serif"
              letterSpacing="1"
            >
              OMR-{config.questionCount}Q-{config.optionCount}OPT · DO NOT STAPLE OR TEAR · KEEP ALL 4 CORNER SQUARES CLEAR
            </text>
          </svg>
        </div>
      </ScaledSheet>
    </div>
  );
};
