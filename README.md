# PaperPress — Exam Paper & OMR Studio

A Next.js application for teachers to create, format, print, and grade examination papers.

## Features

- **Two Assessment Modes**: Choose between a **Normal Exam Paper** (written subjective + MCQs) or an **OMR-Based Test** (objective MCQs with printable bubble sheet and automated optical grading) right from the start screen.
- **Template & Branding Builder**: Customize school/institution name, subtitle, logo, exam metadata, student details strip, general instructions, columns, margins, fonts (Serif, Sans, Hindi/Unicode), and watermark.
- **Smart Regex Question Parser**: Paste raw questions from Word, PDF, or notes — automatically detects sections, question numbers, marks, MCQ options, `OR` choices, LaTeX math, and `Ans:` hints.
- **Split-Screen Live A4 Editor**: Independently scrollable question editor with a fixed, pinch-zoomable multi-page A4 preview (`Ctrl`+scroll / trackpad pinch / mobile 2-finger pinch).
- **Accurate Print, PDF & DOCX Export**: Discrete multi-page A4 pagination matching physical print output 1:1, direct PDF export (`html2canvas` + `jsPDF`), and editable Microsoft Word (`.docx`) download.
- **OMR Sheet Generator & Auto-Grader**: Print A4 bubble sheets (10–100 questions, 4 or 5 options) with 4 corner fiducial alignment markers. Grade filled sheets via batch image upload, mobile camera, live USB document camera/webcam, or a configurable local scanner bridge — with visual audit overlay, manual overrides, and CSV export.
- **Offline-First & Mobile Responsive**: Drafts auto-save in `localStorage`.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploy on Vercel

Import the `paperpress` repository on [Vercel](https://vercel.com/new). Next.js settings are detected automatically — click **Deploy**.
