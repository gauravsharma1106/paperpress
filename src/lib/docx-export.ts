import {
  Document,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  BorderStyle,
  Packer,
  HeadingLevel,
} from 'docx';
import { saveAs } from 'file-saver';
import { ExamPaper } from '@/types/exam';

/**
 * Generates and downloads a native Microsoft Word (.docx) document
 */
export async function exportToDocx(paper: ExamPaper, includeAnswerKey: boolean = false) {
  const { template, sections } = paper;

  const docChildren: (Paragraph | Table)[] = [];

  // 1. Institution Header
  docChildren.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: template.institution.name.toUpperCase(),
          bold: true,
          size: 32, // 16pt
          font: template.styling.fontFamily === 'serif' ? 'Times New Roman' : 'Arial',
        }),
      ],
      spacing: { after: 100 },
    })
  );

  if (template.institution.subHeader) {
    docChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: template.institution.subHeader,
            italics: true,
            size: 20, // 10pt
            font: template.styling.fontFamily === 'serif' ? 'Times New Roman' : 'Arial',
          }),
        ],
        spacing: { after: 120 },
      })
    );
  }

  // Exam Title
  docChildren.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: template.examTitle.toUpperCase(),
          bold: true,
          size: 26, // 13pt
          font: template.styling.fontFamily === 'serif' ? 'Times New Roman' : 'Arial',
        }),
      ],
      spacing: { after: 200 },
    })
  );

  // 2. Metadata Table (Subject, Class, Time, Marks)
  const metaRows: TableRow[] = [
    new TableRow({
      children: [
        new TableCell({
          width: { size: 50, type: WidthType.PERCENTAGE },
          borders: {
            top: { style: BorderStyle.NONE },
            bottom: { style: BorderStyle.NONE },
            left: { style: BorderStyle.NONE },
            right: { style: BorderStyle.NONE },
          },
          children: [
            new Paragraph({
              children: [
                new TextRun({ text: 'Subject: ', bold: true, size: 22 }),
                new TextRun({ text: template.metadata.subject, size: 22 }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({ text: 'Class / Grade: ', bold: true, size: 22 }),
                new TextRun({ text: template.metadata.gradeClass, size: 22 }),
              ],
            }),
          ],
        }),
        new TableCell({
          width: { size: 50, type: WidthType.PERCENTAGE },
          borders: {
            top: { style: BorderStyle.NONE },
            bottom: { style: BorderStyle.NONE },
            left: { style: BorderStyle.NONE },
            right: { style: BorderStyle.NONE },
          },
          children: [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [
                new TextRun({ text: 'Time Allowed: ', bold: true, size: 22 }),
                new TextRun({ text: template.metadata.duration, size: 22 }),
              ],
            }),
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [
                new TextRun({ text: 'Maximum Marks: ', bold: true, size: 22 }),
                new TextRun({ text: `${template.metadata.maxMarks}`, bold: true, size: 22 }),
              ],
            }),
          ],
        }),
      ],
    }),
  ];

  // Optional Student Roll No / Name Row
  if (template.metadata.showStudentDetailsBox) {
    metaRows.push(
      new TableRow({
        children: [
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' },
              left: { style: BorderStyle.NONE },
              right: { style: BorderStyle.NONE },
            },
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: "Student's Name: ___________________________", size: 20 }),
                ],
                spacing: { before: 80, after: 80 },
              }),
            ],
          }),
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' },
              left: { style: BorderStyle.NONE },
              right: { style: BorderStyle.NONE },
            },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({ text: 'Roll No: [ ___ / ___ / ___ ]', size: 20 }),
                ],
                spacing: { before: 80, after: 80 },
              }),
            ],
          }),
        ],
      })
    );
  }

  docChildren.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: metaRows,
    })
  );

  // Divider
  docChildren.push(
    new Paragraph({
      border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: '000000' } },
      spacing: { after: 160 },
    })
  );

  // 3. General Instructions (only when explicitly ticked)
  if (Boolean(template.metadata.showInstructions) && template.instructions && template.instructions.length > 0) {
    docChildren.push(
      new Paragraph({
        children: [
          new TextRun({ text: 'General Instructions:', bold: true, italics: true, size: 22 }),
        ],
        spacing: { before: 80, after: 60 },
      })
    );

    template.instructions.forEach((inst, index) => {
      docChildren.push(
        new Paragraph({
          children: [
            new TextRun({ text: `${index + 1}. `, bold: true, size: 19 }),
            new TextRun({ text: inst, size: 19 }),
          ],
          indent: { left: 360 },
          spacing: { after: 40 },
        })
      );
    });

    docChildren.push(
      new Paragraph({
        border: { bottom: { style: BorderStyle.DASHED, size: 4, color: '888888' } },
        spacing: { before: 100, after: 200 },
      })
    );
  }

  // 4. Exam Sections & Questions
  sections.forEach((sec) => {
    // Section Header (respect hideTitle / blank title)
    if (!sec.hideTitle && sec.title.trim()) {
      docChildren.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({
              text: sec.title.toUpperCase(),
              bold: true,
              size: 24, // 12pt
            }),
          ],
          spacing: { before: 200, after: 60 },
        })
      );

      if (sec.description) {
        docChildren.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: sec.description,
                italics: true,
                size: 20,
              }),
            ],
            spacing: { after: 140 },
          })
        );
      }
    }

    // Questions in Section
    sec.questions.forEach((q) => {
      // Question Row: [Q# + Text] and [Marks right aligned]
      const qRow = new TableRow({
        children: [
          new TableCell({
            width: { size: 90, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.NONE },
              bottom: { style: BorderStyle.NONE },
              left: { style: BorderStyle.NONE },
              right: { style: BorderStyle.NONE },
            },
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: `Q${q.number}.  `, bold: true, size: 22 }),
                  new TextRun({ text: q.text, size: 22 }),
                ],
                spacing: { before: 60, after: 40 },
              }),
            ],
          }),
          new TableCell({
            width: { size: 10, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.NONE },
              bottom: { style: BorderStyle.NONE },
              left: { style: BorderStyle.NONE },
              right: { style: BorderStyle.NONE },
            },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: q.marks !== undefined ? `[${q.marks}]` : '',
                    bold: true,
                    size: 22,
                  }),
                ],
                spacing: { before: 60, after: 40 },
              }),
            ],
          }),
        ],
      });

      docChildren.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [qRow],
        })
      );

      // MCQ Options if present
      if (q.options && q.options.length > 0) {
        // If 4 options, render in 2x2 grid table
        if (q.options.length === 4) {
          const optRow1 = new TableRow({
            children: [
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
                children: [
                  new Paragraph({
                    indent: { left: 400 },
                    children: [
                      new TextRun({ text: `(${q.options[0].key.toLowerCase()}) `, bold: true, size: 20 }),
                      new TextRun({ text: q.options[0].text, size: 20 }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
                children: [
                  new Paragraph({
                    indent: { left: 400 },
                    children: [
                      new TextRun({ text: `(${q.options[1].key.toLowerCase()}) `, bold: true, size: 20 }),
                      new TextRun({ text: q.options[1].text, size: 20 }),
                    ],
                  }),
                ],
              }),
            ],
          });

          const optRow2 = new TableRow({
            children: [
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
                children: [
                  new Paragraph({
                    indent: { left: 400 },
                    children: [
                      new TextRun({ text: `(${q.options[2].key.toLowerCase()}) `, bold: true, size: 20 }),
                      new TextRun({ text: q.options[2].text, size: 20 }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
                children: [
                  new Paragraph({
                    indent: { left: 400 },
                    children: [
                      new TextRun({ text: `(${q.options[3].key.toLowerCase()}) `, bold: true, size: 20 }),
                      new TextRun({ text: q.options[3].text, size: 20 }),
                    ],
                  }),
                ],
              }),
            ],
          });

          docChildren.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [optRow1, optRow2],
            })
          );
        } else {
          // Vertical or inline options
          q.options.forEach((opt) => {
            docChildren.push(
              new Paragraph({
                indent: { left: 500 },
                children: [
                  new TextRun({ text: `(${opt.key.toLowerCase()}) `, bold: true, size: 20 }),
                  new TextRun({ text: opt.text, size: 20 }),
                ],
                spacing: { after: 20 },
              })
            );
          });
        }
      }

      // OR Choice
      if (q.hasChoiceOr && q.orQuestionText) {
        docChildren.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({ text: '— OR —', bold: true, italics: true, size: 20 }),
            ],
            spacing: { before: 80, after: 80 },
          })
        );

        docChildren.push(
          new Paragraph({
            indent: { left: 400 },
            children: [
              new TextRun({ text: q.orQuestionText, size: 22 }),
            ],
            spacing: { after: 100 },
          })
        );
      }

      // Optional answer-on-paper ruled lines
      const lines =
        q.answerLines !== undefined
          ? q.answerLines
          : template.styling.answerSpaceEnabled
          ? template.styling.answerSpaceLines ?? 3
          : 0;
      if (lines > 0) {
        for (let l = 0; l < lines; l++) {
          docChildren.push(
            new Paragraph({
              border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: '999999' } },
              spacing: { before: 200, after: 40 },
            })
          );
        }
      }

      // Spacing after each question
      docChildren.push(
        new Paragraph({
          spacing: { after: 120 },
        })
      );
    });
  });

  // 5. Optional Answer Key / Solution Sheet
  if (includeAnswerKey) {
    docChildren.push(
      new Paragraph({
        border: { top: { style: BorderStyle.DOUBLE, size: 12, color: '000000' } },
        spacing: { before: 300, after: 150 },
      })
    );

    docChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: 'TEACHER MARKING SCHEME & ANSWER KEY',
            bold: true,
            size: 28,
          }),
        ],
        spacing: { after: 160 },
      })
    );

    sections.forEach((sec) => {
      docChildren.push(
        new Paragraph({
          children: [new TextRun({ text: sec.title, bold: true, size: 22 })],
          spacing: { before: 100, after: 60 },
        })
      );

      sec.questions.forEach((q) => {
        if (q.answerHint) {
          docChildren.push(
            new Paragraph({
              children: [
                new TextRun({ text: `Q${q.number}: `, bold: true, size: 20 }),
                new TextRun({ text: q.answerHint, size: 20 }),
              ],
              indent: { left: 300 },
              spacing: { after: 40 },
            })
          );
        }
      });
    });
  }

  // Final End of Paper marker
  docChildren.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: '*** END OF QUESTION PAPER ***',
          bold: true,
          size: 18,
          color: '666666',
        }),
      ],
      spacing: { before: 300 },
    })
  );

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: template.styling.margins === 'compact' ? 720 : template.styling.margins === 'wide' ? 1440 : 1080,
              bottom: template.styling.margins === 'compact' ? 720 : template.styling.margins === 'wide' ? 1440 : 1080,
              left: template.styling.margins === 'compact' ? 720 : template.styling.margins === 'wide' ? 1440 : 1080,
              right: template.styling.margins === 'compact' ? 720 : template.styling.margins === 'wide' ? 1440 : 1080,
            },
          },
        },
        children: docChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const fileName = `${template.institution.name.substring(0, 15).replace(/[^a-zA-Z0-9]/g, '_')}_${template.metadata.subject}_Exam.docx`;
  saveAs(blob, fileName);
}
