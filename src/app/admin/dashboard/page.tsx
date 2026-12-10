'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AdminSidebar } from '@/components/AdminSidebar';
import { FileText, Users, PlusCircle, BarChart3, ArrowRight } from 'lucide-react';

interface AdminProfile {
  id: string;
  name: string;
  email: string;
  organizationName: string;
}

interface TestSummary {
  id: string;
  slug: string;
  title: string;
  status: string;
  mode: string;
  durationMinutes: number;
  _count: { questions: number; attempts: number };
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [tests, setTests] = useState<TestSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('/api/admin/auth/me').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/admin/tests').then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([meData, testsData]) => {
        if (!meData?.admin) {
          router.push('/admin/login');
          return;
        }
        setAdmin(meData.admin);
        setTests(testsData?.tests || []);
      })
      .finally(() => setLoading(false));
  }, [router]);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading Admin Console...</div>;
  }

  const totalAttempts = tests.reduce((s, t) => s + t._count.attempts, 0);
  const liveTests = tests.filter((t) => t.status === 'LIVE').length;

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950">
      <AdminSidebar adminName={admin?.name} orgName={admin?.organizationName} />

      <main className="flex-1 p-6 lg:p-10 max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Admin Overview
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Manage mock exams, question extraction, proctoring, and live student analytics.
            </p>
          </div>
          <Link
            href="/admin/tests/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
          >
            <PlusCircle className="w-4 h-4" />
            Create New Test
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between text-slate-500 text-sm mb-2">
              <span>Total Tests</span>
              <FileText className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="text-3xl font-bold">{tests.length}</div>
          </div>
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between text-slate-500 text-sm mb-2">
              <span>Live Tests</span>
              <BarChart3 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-3xl font-bold">{liveTests}</div>
          </div>
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between text-slate-500 text-sm mb-2">
              <span>Total Student Attempts</span>
              <Users className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-3xl font-bold">{totalAttempts}</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-lg">Recent Tests</h2>
            <Link href="/admin/tests" className="text-sm text-indigo-600 hover:underline flex items-center gap-1">
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {tests.length === 0 ? (
            <div className="text-center py-10 text-slate-500 text-sm">
              No tests created yet. Click &ldquo;Create New Test&rdquo; to upload a PDF or build an exam.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {tests.slice(0, 5).map((t) => (
                <div key={t.id} className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{t.title}</div>
                    <div className="text-xs text-slate-500">
                      {t._count.questions} questions &bull; {t.durationMinutes} min &bull;{' '}
                      {t._count.attempts} attempts &bull; {t.mode}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                        t.status === 'LIVE'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : t.status === 'DRAFT'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {t.status}
                    </span>
                    <Link
                      href={`/admin/tests/${t.id}/analytics`}
                      className="text-xs font-semibold text-indigo-600 hover:underline"
                    >
                      Analytics
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
