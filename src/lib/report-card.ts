import jsPDF from 'jspdf';
import { ExamTemplate, OmrConfig, OmrScanRecord } from '@/types/exam';

/**
 * Generates a crisp, single-page printable Student Report Card PDF from a graded OMR record.
 */
export function downloadStudentReportCardPdf(
  record: OmrScanRecord,
  template: ExamTemplate,
  config: OmrConfig
): void {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const passThreshold = config.passPercentage ?? 33;
  const pct = record.maxScore > 0 ? Math.round((record.score / record.maxScore) * 100) : 0;
  const passed = pct >= passThreshold;

  // Header band
  pdf.setFillColor(27, 54, 93);
  pdf.rect(0, 0, 210, 32, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.text((template.institution.name || 'INSTITUTION').toUpperCase(), 105, 13, { align: 'center' });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.text(`${template.examTitle || 'OMR ASSESSMENT'} — STUDENT REPORT CARD`, 105, 22, {
    align: 'center',
  });

  // Student info box
  pdf.setTextColor(28, 25, 23);
  pdf.setDrawColor(210, 205, 195);
  pdf.roundedRect(14, 40, 182, 26, 2, 2);

  pdf.setFontSize(10);
  pdf.setFont('helvetica', 'bold');
  pdf.text('Student Name:', 20, 49);
  pdf.text('Roll Number:', 20, 58);
  pdf.text('Subject:', 115, 49);
  pdf.text('Paper Set:', 115, 58);

  pdf.setFont('helvetica', 'normal');
  pdf.text(record.studentName || '—', 48, 49);
  pdf.text(record.rollNo || record.detectedRollNo || '—', 48, 58);
  pdf.text(template.metadata.subject || '—', 136, 49);
  pdf.text(record.setCode ? `Set ${record.setCode}` : 'Standard', 136, 58);

  // Score KPI boxes
  const kpis = [
    { label: 'SCORE', value: `${record.score} / ${record.maxScore}`, color: [27, 54, 93] },
    { label: 'PERCENTAGE', value: `${pct}%`, color: passed ? [45, 106, 79] : [180, 76, 42] },
    { label: 'ACCURACY', value: `${record.accuracy}%`, color: [27, 54, 93] },
    { label: 'STATUS', value: passed ? 'PASS' : 'NEEDS WORK', color: passed ? [45, 106, 79] : [180, 76, 42] },
  ];

  kpis.forEach((k, idx) => {
    const x = 14 + idx * 46.5;
    pdf.setFillColor(246, 244, 240);
    pdf.roundedRect(x, 73, 42.5, 22, 2, 2, 'F');
    pdf.setTextColor(100, 96, 90);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.text(k.label, x + 21.25, 80, { align: 'center' });
    pdf.setTextColor(k.color[0], k.color[1], k.color[2]);
    pdf.setFontSize(12);
    pdf.text(k.value, x + 21.25, 89, { align: 'center' });
  });

  // Breakdown counts
  pdf.setTextColor(40, 40, 40);
  pdf.setFontSize(9.5);
  pdf.setFont('helvetica', 'normal');
  pdf.text(
    `Correct: ${record.correctCount}   |   Wrong: ${record.wrongCount}   |   Blank: ${record.blankCount}   |   Multiple: ${record.multipleCount}   |   Scheme: +${config.marksPerCorrect} / -${config.negativeMarks}`,
    105,
    104,
    { align: 'center' }
  );

  // Question-by-question table (4 columns of rows)
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.text('Question-by-Question Breakdown', 14, 114);

  const cols = record.results.length <= 25 ? 2 : record.results.length <= 60 ? 3 : 4;
  const rowsPerCol = Math.ceil(record.results.length / cols);
  const colW = 182 / cols;

  pdf.setFontSize(7.5);
  for (let i = 0; i < record.results.length; i++) {
    const r = record.results[i];
    const col = Math.floor(i / rowsPerCol);
    const row = i % rowsPerCol;
    const x = 14 + col * colW;
    const y = 122 + row * 6.2;
    if (y > 276) continue;

    if (row % 2 === 0) {
      pdf.setFillColor(248, 246, 242);
      pdf.rect(x, y - 4, colW - 3, 5.5, 'F');
    }

    pdf.setTextColor(30, 30, 30);
    pdf.setFont('helvetica', 'bold');
    pdf.text(`Q${r.questionNumber}`, x + 2, y);

    pdf.setFont('helvetica', 'normal');
    const marked = r.detectedOption === 'MULTIPLE' ? 'MULTI' : r.detectedOption || '—';
    const key = r.correctOption || '—';
    pdf.text(`${marked} / ${key}`, x + 13, y);

    if (r.status === 'correct') pdf.setTextColor(45, 106, 79);
    else if (r.status === 'wrong') pdf.setTextColor(185, 28, 28);
    else if (r.status === 'multiple') pdf.setTextColor(180, 83, 9);
    else pdf.setTextColor(120, 113, 108);

    pdf.text(r.status.toUpperCase(), x + colW - 5, y, { align: 'right' });
  }

  // Footer
  pdf.setTextColor(130, 125, 120);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.text(
    `Generated on ${new Date().toLocaleDateString()} · Scanned at ${record.scannedAt}`,
    105,
    289,
    { align: 'center' }
  );

  const safeName = `${record.rollNo || record.studentName || 'Student'}_Report_Card`
    .replace(/[^a-zA-Z0-9_\-]/g, '_');
  pdf.save(`${safeName}.pdf`);
}
