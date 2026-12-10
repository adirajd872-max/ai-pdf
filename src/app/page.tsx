import Link from 'next/link';
import {
  ShieldCheck,
  GraduationCap,
  FileUp,
  BarChart3,
  Clock,
  Lock,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 font-bold text-xl">
            <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <span>ExamForge</span>
          </Link>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              href="/dashboard"
              className="px-4 py-2 rounded-lg text-sm font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Student Dashboard
            </Link>
            <Link
              href="/admin/login"
              className="px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white transition"
            >
              Admin Portal
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-20 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold mb-6 border border-indigo-200 dark:border-indigo-800">
            <Sparkles className="w-3.5 h-3.5" />
            JEE &amp; NEET Grade CBT Mock Exam Platform
          </div>
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white max-w-4xl mx-auto leading-tight">
            Upload a Question PDF.{' '}
            <span className="text-indigo-600 dark:text-indigo-400">
              Launch a Proctored CBT Exam
            </span>{' '}
            in Minutes.
          </h1>
          <p className="mt-6 text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
            ExamForge converts exam PDFs and answer keys into full Computer-Based Tests with
            subject tabs, live question palettes, server-synced timers, soft proctoring, and
            instant percentile analytics.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/admin/login"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-lg shadow-indigo-600/20 transition"
            >
              <ShieldCheck className="w-5 h-5" />
              Conduct a Test (Admin)
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/test/jee-main-sample-mock"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold transition"
            >
              <GraduationCap className="w-5 h-5 text-indigo-600" />
              Try Sample JEE Mock
            </Link>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-20 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              icon: FileUp,
              title: 'AI PDF & Answer Key Parser',
              desc: 'Auto-extract MCQs from question PDFs, cross-check against CSV/Excel/PDF answer keys, or edit manually.',
            },
            {
              icon: Clock,
              title: 'Authentic CBT Interface',
              desc: 'Subject-wise tabs, color-coded question palette, Mark for Review, and server-validated countdown timer.',
            },
            {
              icon: Lock,
              title: 'Soft Proctoring & 1-Attempt Lock',
              desc: 'Google OAuth verified emails, DB-enforced single attempt, fullscreen enforcement, and tab-switch auto-submit.',
            },
            {
              icon: BarChart3,
              title: 'Live Percentile & Analytics',
              desc: 'Real-time rank, percentile curves, question-wise accuracy, CSV/Excel export, and PDF scorecards.',
            },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm"
              >
                <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-slate-900 dark:text-white mb-2">{f.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {f.desc}
                </p>
              </div>
            );
          })}
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
        ExamForge CBT Platform &bull; Built for JEE, NEET, and Competitive Mock Assessments
      </footer>
    </div>
  );
}
