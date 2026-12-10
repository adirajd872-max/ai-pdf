'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Trophy, ArrowLeft, Loader2 } from 'lucide-react';
import { formatDuration } from '@/lib/utils';

interface LeaderRow {
  id: string;
  studentName: string;
  score: number;
  maxScore: number;
  percentage: number;
  percentile: number;
  rank: number | null;
  timeTakenSeconds: number;
}

export default function TestLeaderboardPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<{
    test: { title: string; slug: string; conductedBy: string };
    leaders: LeaderRow[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/tests/${params.id}/leaderboard`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || 'Leaderboard unavailable');
        return d;
      })
      .then(setData)
      .catch((e) => setError(e.message));
  }, [params.id]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <h1 className="text-xl font-bold">{error}</h1>
          <Link href={`/test/${params.id}/result`} className="text-indigo-600 underline text-sm">
            Back to Result
          </Link>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-2 text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin" /> Loading leaderboard...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-10 px-4">
      <div className="max-w-4xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
        <Link
          href={`/test/${data.test.slug}/result`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline mb-4"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to My Result
        </Link>

        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600 flex items-center justify-center">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">{data.test.title} — Leaderboard</h1>
            <p className="text-xs text-slate-500">Conducted by {data.test.conductedBy}</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 uppercase">
              <tr>
                <th className="py-2.5 px-2">Rank</th>
                <th className="py-2.5 px-2">Candidate</th>
                <th className="py-2.5 px-2">Score</th>
                <th className="py-2.5 px-2">Percentile</th>
                <th className="py-2.5 px-2">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.leaders.map((row) => (
                <tr key={row.id}>
                  <td className="py-3 px-2 font-bold">#{row.rank ?? '-'}</td>
                  <td className="py-3 px-2 font-semibold">{row.studentName}</td>
                  <td className="py-3 px-2">
                    {row.score} / {row.maxScore} ({row.percentage}%)
                  </td>
                  <td className="py-3 px-2 font-semibold text-indigo-600">{row.percentile}%</td>
                  <td className="py-3 px-2 text-xs">{formatDuration(row.timeTakenSeconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
