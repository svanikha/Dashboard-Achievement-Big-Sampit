import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { Suspense } from 'react';
import { TopProgress } from '@/components/TopProgress';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'Achievement KPI Sampit Big',
  description: 'Dashboard achievement KPI OPPO Big Sampit: ranking sales dan trainer.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={inter.variable}>
      <body>
        <Suspense fallback={null}><TopProgress /></Suspense>
        {children}
      </body>
    </html>
  );
}
