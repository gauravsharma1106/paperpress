import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import 'katex/dist/katex.min.css';
import './globals.css';
import { PwaRegister } from '@/components/PwaRegister';
import { AuthProvider } from '@/components/AuthProvider';
import { AuthModal } from '@/components/AuthModal';
import { PwaInstallBanner } from '@/components/PwaInstallBanner';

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
  applicationName: 'PaperPress',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'PaperPress',
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: [
      { url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: '#1b365d',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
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
        <AuthProvider>
          {children}
          <AuthModal />
          <PwaInstallBanner />
        </AuthProvider>
      </body>
    </html>
  );
}
