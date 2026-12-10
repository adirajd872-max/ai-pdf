'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import { AdminSidebar } from '@/components/AdminSidebar';
import { useToast } from '@/components/Providers';
import { formatDateTime, formatDuration } from '@/lib/utils';
import {
  Download,
  FileSpreadsheet,
  Search,
  Clock,
  ArrowUpDown,
  ArrowLeft,
} from 'lucide-react';

interface AttemptRow {
  id: string;
  studentName: string;
  email: string;
  score: number;
  maxScore: number;
  percentage: number;
  percentile: number;
  rank: number | null;
  timeTakenSeconds: number;
  startedAt: string;
  submittedAt: string | null;
  extraTimeMinutes: number;
  tabSwitchCount: number;
  fullscreenExitCount: number;
  totalViolations: number;
  status: string;
  autoSubmitReason: string | null;
}

interface QuestionStat {
  questionId: string;
  orderIndex: number;
  subject: string;
  questionText: string;
  difficulty: string;
  correctOption: string;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  accuracy: number;
}

interface AnalyticsPayload {
  test: {
    id: string;
    slug: string;
    title: string;
    totalMarks: number;
    durationMinutes: number;
    status: string;
    mode: string;
  };
  summary: {
    totalAttempts: number;
    completedCount: number;
    inProgressCount: number;
    avgScore: number;
    highestScore: number;
  };
  attempts: AttemptRow[];
  questionStats: QuestionStat[];
  scoreDistribution: { label: string; count: number }[];
  percentileCurve: { name: string; score: number; percentile: number }[];
}

export default function TestAnalyticsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { toast } = useToast();

  const [admin, setAdmin] = useState<{ name: string; organizationName: string } | null>(null);
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortKey, setSortKey] = useState<'rank' | 'score' | 'percentile' | 'timeTakenSeconds'>('rank');
  const [sortAsc, setSortAsc] = useState(true);

  const loadAnalytics = async () => {
    const [meRes, aRes] = await Promise.all([
      fetch('/api/admin/auth/me'),
      fetch(`/api/admin/tests/${params.id}/analytics`),
    ]);
    if (!meRes.ok) {
      router.push('/admin/login');
      return;
    }
    const meJson = await meRes.json();
    setAdmin(meJson.admin);

    if (aRes.ok) {
      setData(await aRes.json());
    } else {
      toast('Failed to load analytics', 'error');
    }
    setLoading(false);
  };

  useEffect(() => {
    loadAnalytics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  const filteredAttempts = useMemo(() => {
    if (!data) return [];
    return data.attempts
      .filter((a) => {
        const matchesSearch =
          a.studentName.toLowerCase().includes(search.toLowerCase()) ||
          a.email.toLowerCase().includes(search.toLowerCase());
        const matchesStatus = statusFilter === 'ALL' || a.status === statusFilter;
        return matchesSearch && matchesStatus;
      })
      .sort((a, b) => {
        const va = (a[sortKey] ?? 999999) as number;
        const vb = (b[sortKey] ?? 999999) as number;
        return sortAsc ? va - vb : vb - va;
      });
  }, [data, search, statusFilter, sortKey, sortAsc]);

  const toggleSort = (key: typeof sortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(key === 'rank' || key === 'timeTakenSeconds');
    }
  };

  const exportCsv = () => {
    if (!data) return;
    const headers = [
      'Rank',
      'Name',
      'Email',
      'Score',
      'Max Score',
      'Percentage',
      'Percentile',
      'Time Taken (s)',
      'Tab Switches',
      'Status',
      'Submitted At',
    ];
    const rows = filteredAttempts.map((a) => [
      a.rank ?? '',
      `"${a.studentName.replace(/"/g, '""')}"`,
      a.email,
      a.score,
      a.maxScore,
      a.percentage,
      a.percentile,
      a.timeTakenSeconds,
      a.tabSwitchCount,
      a.status,
      a.submittedAt || '',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${data.test.slug}-analytics.csv`;
    link.click();
    toast('CSV exported', 'success');
  };

  const exportExcel = () => {
    if (!data) return;
    const rows = filteredAttempts.map((a) => ({
      Rank: a.rank ?? '-',
      Name: a.studentName,
      Email: a.email,
      Score: a.score,
      MaxScore: a.maxScore,
      Percentage: a.percentage,
      Percentile: a.percentile,
      TimeTaken: formatDuration(a.timeTakenSeconds),
      TabSwitches: a.tabSwitchCount,
      TotalViolations: a.totalViolations,
      Status: a.status,
      SubmittedAt: formatDateTime(a.submittedAt),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Results');
    XLSX.writeFile(wb, `${data.test.slug}-analytics.xlsx`);
    toast('Excel (.xlsx) exported', 'success');
  };

  const extendTime = async (attemptId: string, minutes: number) => {
    const res = await fetch(`/api/admin/tests/${params.id}/extend-time`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ attemptId, extraMinutes: minutes }),
    });
    if (res.ok) {
      toast(`Extended time by +${minutes} min`, 'success');
      loadAnalytics();
    } else {
      toast('Failed to extend time', 'error');
    }
  };

  if (loading || !data) {
    return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading analytics...</div>;
  }

  const maxBucketCount = Math.max(1, ...data.scoreDistribution.map((b) => b.count));

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950">
      <AdminSidebar adminName={admin?.name} orgName={admin?.organizationName} />

      <main className="flex-1 p-6 lg:p-10 max-w-7xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/admin/tests"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to My Tests
            </Link>
            <h1 className="text-2xl font-bold">{data.test.title} — Analytics</h1>
            <p className="text-sm text-slate-500">
              {data.test.durationMinutes} min &bull; {data.test.totalMarks} marks &bull; {data.test.mode}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-50"
            >
              <Download className="w-4 h-4" /> Export CSV
            </button>
            <button
              onClick={exportExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              <FileSpreadsheet className="w-4 h-4" /> Export Excel
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500">Total Attempts</div>
            <div className="text-2xl font-bold mt-1">{data.summary.totalAttempts}</div>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500">Submitted</div>
            <div className="text-2xl font-bold mt-1">{data.summary.completedCount}</div>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500">Average Score</div>
            <div className="text-2xl font-bold mt-1 text-indigo-600">
              {data.summary.avgScore} / {data.test.totalMarks}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500">Highest Score</div>
            <div className="text-2xl font-bold mt-1 text-emerald-600">
              {data.summary.highestScore}
            </div>
          </div>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Score Distribution */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
            <h2 className="font-bold text-base mb-4">Score Distribution</h2>
            <div className="h-48 flex items-end gap-4 pt-4">
              {data.scoreDistribution.map((b) => (
                <div key={b.label} className="flex-1 flex flex-col items-center gap-2">
                  <span className="text-xs font-bold">{b.count}</span>
                  <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-t-lg h-32 flex items-end overflow-hidden">
                    <div
                      className="w-full bg-indigo-600 rounded-t-lg transition-all"
                      style={{ height: `${Math.max(4, (b.count / maxBucketCount) * 100)}%` }}
                    />
                  </div>
                  <span className="text-[11px] text-slate-500 font-medium">{b.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Percentile Curve */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
            <h2 className="font-bold text-base mb-4">Percentile Curve</h2>
            {data.percentileCurve.length < 2 ? (
              <div className="h-48 flex items-center justify-center text-sm text-slate-500">
                Need at least 2 submitted attempts to plot percentile curve.
              </div>
            ) : (
              <svg viewBox="0 0 400 160" className="w-full h-48 overflow-visible">
                <line x1="30" y1="10" x2="30" y2="140" stroke="currentColor" className="text-slate-300 dark:text-slate-700" />
                <line x1="30" y1="140" x2="390" y2="140" stroke="currentColor" className="text-slate-300 dark:text-slate-700" />
                <polyline
                  fill="none"
                  stroke="#4f46e5"
                  strokeWidth="2.5"
                  points={data.percentileCurve
                    .map((pt, i) => {
                      const x = 30 + (i / Math.max(1, data.percentileCurve.length - 1)) * 350;
                      const y = 140 - (pt.percentile / 100) * 125;
                      return `${x},${y}`;
                    })
                    .join(' ')}
                />
                {data.percentileCurve.map((pt, i) => {
                  const x = 30 + (i / Math.max(1, data.percentileCurve.length - 1)) * 350;
                  const y = 140 - (pt.percentile / 100) * 125;
                  return (
                    <circle key={i} cx={x} cy={y} r="3.5" fill="#4f46e5">
                      <title>{`${pt.name}: Score ${pt.score} (${pt.percentile}%ile)`}</title>
                    </circle>
                  );
                })}
                <text x="5" y="18" fontSize="9" fill="currentColor" className="text-slate-400">100%</text>
                <text x="12" y="140" fontSize="9" fill="currentColor" className="text-slate-400">0%</text>
              </svg>
            )}
          </div>
        </div>

        {/* Attempts Table */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-lg">Student Attempts ({filteredAttempts.length})</h2>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name or email..."
                  className="pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="ALL">All Statuses</option>
                <option value="COMPLETED">Completed</option>
                <option value="AUTO_SUBMITTED">Auto-Submitted</option>
                <option value="IN_PROGRESS">In Progress</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="py-2.5 px-2 cursor-pointer" onClick={() => toggleSort('rank')}>
                    <span className="inline-flex items-center gap-1">Rank <ArrowUpDown className="w-3 h-3" /></span>
                  </th>
                  <th className="py-2.5 px-2">Student</th>
                  <th className="py-2.5 px-2 cursor-pointer" onClick={() => toggleSort('score')}>
                    <span className="inline-flex items-center gap-1">Score <ArrowUpDown className="w-3 h-3" /></span>
                  </th>
                  <th className="py-2.5 px-2 cursor-pointer" onClick={() => toggleSort('percentile')}>
                    <span className="inline-flex items-center gap-1">%ile <ArrowUpDown className="w-3 h-3" /></span>
                  </th>
                  <th className="py-2.5 px-2 cursor-pointer" onClick={() => toggleSort('timeTakenSeconds')}>
                    <span className="inline-flex items-center gap-1">Time <ArrowUpDown className="w-3 h-3" /></span>
                  </th>
                  <th className="py-2.5 px-2">Violations</th>
                  <th className="py-2.5 px-2">Status</th>
                  <th className="py-2.5 px-2">Accommodation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredAttempts.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-500">
                      No matching attempts found.
                    </td>
                  </tr>
                ) : (
                  filteredAttempts.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-2 font-bold">{a.rank ?? '—'}</td>
                      <td className="py-3 px-2">
                        <div className="font-semibold">{a.studentName}</div>
                        <div className="text-xs text-slate-500">{a.email}</div>
                      </td>
                      <td className="py-3 px-2 font-semibold">
                        {a.score}/{a.maxScore}{' '}
                        <span className="text-xs text-slate-500">({a.percentage}%)</span>
                      </td>
                      <td className="py-3 px-2 font-semibold text-indigo-600">{a.percentile}%</td>
                      <td className="py-3 px-2 text-xs">{formatDuration(a.timeTakenSeconds)}</td>
                      <td className="py-3 px-2 text-xs">
                        {a.tabSwitchCount} tabs / {a.totalViolations} logs
                      </td>
                      <td className="py-3 px-2">
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                            a.status === 'COMPLETED'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : a.status === 'AUTO_SUBMITTED'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          }`}
                        >
                          {a.status}
                        </span>
                        {a.autoSubmitReason && (
                          <div className="text-[10px] text-rose-500 mt-0.5">{a.autoSubmitReason}</div>
                        )}
                      </td>
                      <td className="py-3 px-2">
                        {a.status === 'IN_PROGRESS' ? (
                          <button
                            onClick={() => extendTime(a.id, 15)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-indigo-200 text-indigo-600 text-xs hover:bg-indigo-50"
                          >
                            <Clock className="w-3 h-3" /> +15m ({a.extraTimeMinutes}m)
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">
                            {formatDateTime(a.submittedAt)}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Question-wise Analysis */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="font-bold text-lg">Question-Wise Analysis</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="py-2 px-2">Q#</th>
                  <th className="py-2 px-2">Subject</th>
                  <th className="py-2 px-2">Question</th>
                  <th className="py-2 px-2">Difficulty</th>
                  <th className="py-2 px-2">Right</th>
                  <th className="py-2 px-2">Wrong</th>
                  <th className="py-2 px-2">Skipped</th>
                  <th className="py-2 px-2">Accuracy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.questionStats.map((q) => (
                  <tr key={q.questionId}>
                    <td className="py-2.5 px-2 font-bold">Q{q.orderIndex}</td>
                    <td className="py-2.5 px-2 text-xs">{q.subject}</td>
                    <td className="py-2.5 px-2 max-w-md truncate text-xs">{q.questionText}</td>
                    <td className="py-2.5 px-2 text-xs font-medium">{q.difficulty}</td>
                    <td className="py-2.5 px-2 text-emerald-600 font-semibold">{q.correctCount}</td>
                    <td className="py-2.5 px-2 text-rose-600 font-semibold">{q.wrongCount}</td>
                    <td className="py-2.5 px-2 text-slate-500">{q.skippedCount}</td>
                    <td className="py-2.5 px-2 font-bold">{q.accuracy}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
