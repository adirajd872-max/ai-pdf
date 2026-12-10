'use client';

import { useEffect, useState } from 'react';
import { signIn, signOut, useSession } from 'next-auth/react';
import Link from 'next/link';
import { GraduationCap, LogOut, Trophy, Clock, ExternalLink, ShieldCheck } from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import { formatDateTime, formatDuration } from '@/lib/utils';

interface HistoryAttempt {
  id: string;
  status: string;
  score: number;
  maxScore: number;
  percentage: number;
  percentile: number;
  rank: number | null;
  timeTakenSeconds: number;
  startedAt: string;
  submittedAt: string | null;
  test: {
    slug: string;
    title: string;
    conductedBy: string;
    mode: string;
    instantResult: boolean;
    durationMinutes: number;
  };
}

export default function StudentDashboardPage() {
  const { data: session, status } = useSession();
  const [attempts, setAttempts] = useState<HistoryAttempt[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (status === 'authenticated') {
      setLoading(true);
      fetch('/api/student/history')
        .then((r) => r.json())
        .then((d) => setAttempts(d.attempts || []))
        .catch(console.error)
        .finally(() => setLoading(false));
    }
  }, [status]);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-bold text-lg">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            ExamForge
          </Link>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            {session?.user && (
              <button
                onClick={() => signOut({ callbackUrl: '/' })}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-10 flex-1">
        {status === 'loading' ? (
          <div className="text-center py-20 text-slate-500">Checking session...</div>
        ) : !session ? (
          <div className="max-w-md mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center shadow-sm mt-10">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 mx-auto flex items-center justify-center mb-4">
              <GraduationCap className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-bold mb-2">Student Dashboard</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
              Sign in with Google to view your past mock test attempts, scores, and percentiles.
            </p>
            <button
              onClick={() => signIn('google', { callbackUrl: '/dashboard' })}
              className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold transition"
            >
              Sign in with Google
            </button>
          </div>
        ) : (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div>
                <h1 className="text-2xl font-bold">Welcome, {session.user?.name}</h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">{session.user?.email}</p>
              </div>
              <Link
                href="/test/jee-main-sample-mock"
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
              >
                Try Sample Mock Test
              </Link>
            </div>

            {loading ? (
              <div className="text-center py-12 text-slate-500">Loading your test history...</div>
            ) : attempts.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center">
                <p className="text-slate-600 dark:text-slate-400 mb-4">
                  You haven&apos;t attempted any tests yet. Open a shared test link from your
                  instructor to begin.
                </p>
                <Link
                  href="/test/jee-main-sample-mock"
                  className="inline-block px-5 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-medium"
                >
                  Open Sample JEE Mock
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {attempts.map((a) => (
                  <div
                    key={a.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-bold text-lg">{a.test.title}</h3>
                        <span
                          className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                            a.status === 'IN_PROGRESS'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                              : a.status === 'AUTO_SUBMITTED'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          }`}
                        >
                          {a.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Conducted by {a.test.conductedBy} &bull; {formatDateTime(a.startedAt)}
                      </p>
                    </div>

                    {a.status !== 'IN_PROGRESS' && a.test.instantResult ? (
                      <div className="grid grid-cols-3 gap-2 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg text-center">
                        <div>
                          <div className="text-xs text-slate-500">Score</div>
                          <div className="font-bold text-indigo-600 dark:text-indigo-400">
                            {a.score}/{a.maxScore}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-500">Percentile</div>
                          <div className="font-bold flex items-center justify-center gap-1">
                            <Trophy className="w-3.5 h-3.5 text-amber-500" />
                            {a.percentile}%
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-500">Time</div>
                          <div className="font-bold flex items-center justify-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            {formatDuration(a.timeTakenSeconds)}
                          </div>
                        </div>
                      </div>
                    ) : null}

                    <div className="flex justify-end">
                      {a.status === 'IN_PROGRESS' ? (
                        <Link
                          href={`/test/${a.test.slug}/exam`}
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:underline"
                        >
                          Resume Test <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      ) : (
                        <Link
                          href={`/test/${a.test.slug}/result`}
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:underline"
                        >
                          View Result <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
