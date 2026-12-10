import type { Metadata } from 'next';
import { Providers } from '@/components/Providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'ExamForge — CBT Mock Exam Platform',
  description:
    'Computer Based Test (CBT) mock exam platform for JEE, NEET, and competitive assessments with AI PDF extraction, proctoring, and live analytics.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
