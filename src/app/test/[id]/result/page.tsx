'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDuration } from '@/lib/utils';
import {
  Trophy,
  Download,
  CheckCircle2,
  XCircle,
  MinusCircle,
  Loader2,
  Clock,
  Award,
} from 'lucide-react';

interface ResultPayload {
  instantResult: boolean;
  allowAnswerReview?: boolean;
  showLeaderboard?: boolean;
  totalAttempts?: number;
  test: {
    slug: string;
    title: string;
    conductedBy: string;
  };
  attempt: {
    studentName?: string;
    email?: string;
    status: string;
    score?: number;
    maxScore?: number;
    percentage?: number;
    percentile?: number;
    rank?: number | null;
    timeTakenSeconds?: number;
    autoSubmitReason?: string | null;
  };
  sections?: {
    subject: string;
    correct: number;
    incorrect: number;
    skipped: number;
    score: number;
    maxScore: number;
  }[];
  questions?: {
    id: string;
    orderIndex: number;
    subject: string;
    questionText: string;
    selectedOption: string | null;
    correctOption: string | null;
    explanation: string | null;
    isCorrect: boolean | null;
    marksAwarded: number;
    maxMarks: number;
  }[];
}

export default function TestResultPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { status } = useSession();
  const [data, setData] = useState<ResultPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push(`/test/${params.id}`);
      return;
    }
    if (status !== 'authenticated') return;

    fetch(`/api/tests/${params.id}/result`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [status, params.id, router]);

  const downloadPdf = () => {
    if (!data || !data.instantResult) return;
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('ExamForge — Official Scorecard', 14, 20);
    doc.setFontSize(11);
    doc.text(`Test: ${data.test.title}`, 14, 30);
    doc.text(`Conducted By: ${data.test.conductedBy}`, 14, 36);
    doc.text(`Student: ${data.attempt.studentName} (${data.attempt.email})`, 14, 42);
    doc.text(
      `Score: ${data.attempt.score} / ${data.attempt.maxScore} (${data.attempt.percentage}%) | Percentile: ${data.attempt.percentile}% | Rank: #${data.attempt.rank ?? '-'}`,
      14,
      48
    );

    if (data.sections) {
      autoTable(doc, {
        startY: 56,
        head: [['Subject', 'Correct', 'Incorrect', 'Skipped', 'Score']],
        body: data.sections.map((s) => [
          s.subject,
          s.correct,
          s.incorrect,
          s.skipped,
          `${s.score} / ${s.maxScore}`,
        ]),
      });
    }

    doc.save(`${data.test.slug}-scorecard.pdf`);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-2 text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin" /> Generating your result...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <h1 className="text-xl font-bold">No Submitted Attempt Found</h1>
          <Link href={`/test/${params.id}`} className="text-indigo-600 underline text-sm">
            Go to Test Page
          </Link>
        </div>
      </div>
    );
  }

  if (!data.instantResult) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
          <h1 className="text-xl font-bold">Your Test Has Been Submitted</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Results will be shared by the conductor ({data.test.conductedBy}).
          </p>
          <Link
            href="/dashboard"
            className="inline-block px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold"
          >
            Go to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-10 px-4">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
            <div>
              <div className="text-xs font-semibold text-indigo-600 uppercase">
                {data.test.conductedBy}
              </div>
              <h1 className="text-2xl font-bold mt-1">{data.test.title} — Result</h1>
              {data.attempt.autoSubmitReason && (
                <div className="mt-2 text-xs px-2.5 py-1 rounded bg-rose-100 text-rose-800 inline-block font-semibold">
                  {data.attempt.autoSubmitReason}
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={downloadPdf}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
              >
                <Download className="w-4 h-4" /> Download PDF
              </button>
              {data.showLeaderboard && (
                <Link
                  href={`/test/${data.test.slug}/leaderboard`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Trophy className="w-4 h-4 text-amber-500" /> Leaderboard
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-center">
              <div className="text-xs text-slate-500">Score</div>
              <div className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
                {data.attempt.score} / {data.attempt.maxScore}
              </div>
              <div className="text-xs font-semibold mt-0.5">{data.attempt.percentage}%</div>
            </div>
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-center">
              <div className="text-xs text-slate-500">Percentile</div>
              <div className="text-2xl font-extrabold text-amber-600 flex items-center justify-center gap-1">
                <Award className="w-5 h-5" />
                {data.attempt.percentile}%
              </div>
              <div className="text-xs text-slate-500 mt-0.5">of {data.totalAttempts} attempts</div>
            </div>
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-center">
              <div className="text-xs text-slate-500">Rank</div>
              <div className="text-2xl font-extrabold text-emerald-600">
                #{data.attempt.rank ?? '—'}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-800/60 text-center">
              <div className="text-xs text-slate-500">Time Taken</div>
              <div className="text-2xl font-extrabold flex items-center justify-center gap-1">
                <Clock className="w-5 h-5 text-slate-400" />
                {formatDuration(data.attempt.timeTakenSeconds || 0)}
              </div>
            </div>
          </div>
        </div>

        {/* Section-wise Breakdown */}
        {data.sections && data.sections.length > 0 && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
            <h2 className="font-bold text-lg mb-4">Section-Wise Breakdown</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 uppercase">
                  <tr>
                    <th className="py-2">Subject</th>
                    <th className="py-2">Correct</th>
                    <th className="py-2">Incorrect</th>
                    <th className="py-2">Skipped</th>
                    <th className="py-2">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.sections.map((s) => (
                    <tr key={s.subject}>
                      <td className="py-3 font-semibold">{s.subject}</td>
                      <td className="py-3 text-emerald-600 font-semibold">{s.correct}</td>
                      <td className="py-3 text-rose-600 font-semibold">{s.incorrect}</td>
                      <td className="py-3 text-slate-500">{s.skipped}</td>
                      <td className="py-3 font-bold">
                        {s.score} / {s.maxScore}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Question-wise Review */}
        {data.questions && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="font-bold text-lg">Question-Wise Review</h2>
            {data.questions.map((q) => (
              <div
                key={q.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-indigo-600">
                    Q{q.orderIndex} &bull; {q.subject}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold">
                    {q.isCorrect === true ? (
                      <span className="text-emerald-600 flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" /> +{q.marksAwarded}
                      </span>
                    ) : q.isCorrect === false ? (
                      <span className="text-rose-600 flex items-center gap-1">
                        <XCircle className="w-4 h-4" /> {q.marksAwarded}
                      </span>
                    ) : (
                      <span className="text-slate-500 flex items-center gap-1">
                        <MinusCircle className="w-4 h-4" /> Skipped (0)
                      </span>
                    )}
                  </span>
                </div>
                <p className="text-sm font-medium">{q.questionText}</p>
                <div className="text-xs flex flex-wrap gap-4 pt-1">
                  <span>
                    Your Answer: <strong>{q.selectedOption || '—'}</strong>
                  </span>
                  {data.allowAnswerReview && q.correctOption && (
                    <span className="text-emerald-600">
                      Correct Answer: <strong>{q.correctOption}</strong>
                    </span>
                  )}
                </div>
                {data.allowAnswerReview && q.explanation && (
                  <p className="text-xs text-slate-500 bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-lg">
                    <strong>Explanation:</strong> {q.explanation}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
