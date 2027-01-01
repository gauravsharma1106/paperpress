import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import 'katex/dist/katex.min.css';
import './globals.css';
import { PwaRegister } from '@/components/PwaRegister';

const geistSans = localFont({
  src: './fonts/GeistVF.woff',
  variable: '--font-geist-sans',
  weight: '100 900',
});
const geistMono = localFont({
  src: './fonts/GeistMonoVF.woff',
  variable: '--font-geist-mono',
  weight: '100 900',
});

export const metadata: Metadata = {
  title: 'PaperPress — Exam Paper & OMR Studio',
  description:
    'Typeset examination papers with live multi-page preview, DOCX/PDF export, Set A/B/C/D shuffler, question bank, printable OMR sheets, and automated optical grading.',
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  themeColor: '#1b365d',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
