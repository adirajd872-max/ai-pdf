'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AdminSidebar } from '@/components/AdminSidebar';
import { QrCodeModal } from '@/components/QrCodeModal';
import { useToast } from '@/components/Providers';
import { getAppBaseUrl } from '@/lib/utils';
import {
  Copy,
  QrCode,
  BarChart3,
  Edit,
  Trash2,
  ExternalLink,
  PlusCircle,
  Power,
} from 'lucide-react';

interface TestItem {
  id: string;
  slug: string;
  title: string;
  status: 'DRAFT' | 'LIVE' | 'CLOSED';
  isActive: boolean;
  mode: 'EXAM' | 'PRACTICE';
  durationMinutes: number;
  totalMarks: number;
  createdAt: string;
  testSeries?: { id: string; title: string } | null;
  _count: { questions: number; attempts: number };
}

export default function AdminTestsListPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [admin, setAdmin] = useState<{ name: string; organizationName: string } | null>(null);
  const [tests, setTests] = useState<TestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [qrTarget, setQrTarget] = useState<{ url: string; title: string } | null>(null);

  const loadData = async () => {
    const [meRes, tRes] = await Promise.all([
      fetch('/api/admin/auth/me'),
      fetch('/api/admin/tests'),
    ]);
    if (!meRes.ok) {
      router.push('/admin/login');
      return;
    }
    const meData = await meRes.json();
    const tData = await tRes.json();
    setAdmin(meData.admin);
    setTests(tData.tests || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const copyLink = (slug: string) => {
    const url = `${getAppBaseUrl()}/test/${slug}`;
    navigator.clipboard.writeText(url);
    toast('Shareable test link copied!', 'success');
  };

  const toggleActive = async (test: TestItem) => {
    const res = await fetch(`/api/admin/tests/${test.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        isActive: !test.isActive,
        status: !test.isActive ? 'LIVE' : 'CLOSED',
      }),
    });
    if (res.ok) {
      toast(`Test ${!test.isActive ? 'activated' : 'paused'}`, 'success');
      loadData();
    } else {
      toast('Failed to update test status', 'error');
    }
  };

  const deleteTest = async (id: string, title: string) => {
    if (!confirm(`Delete "${title}" and all its attempts? This cannot be undone.`)) return;
    const res = await fetch(`/api/admin/tests/${id}`, { method: 'DELETE' });
    if (res.ok) {
      toast('Test deleted', 'success');
      setTests((prev) => prev.filter((t) => t.id !== id));
    } else {
      toast('Failed to delete test', 'error');
    }
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading tests...</div>;
  }

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950">
      <AdminSidebar adminName={admin?.name} orgName={admin?.organizationName} />

      <main className="flex-1 p-6 lg:p-10 max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold">My Tests</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Share test links, toggle availability, or inspect live analytics.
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

        {tests.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center">
            <p className="text-slate-500 mb-4">You haven&apos;t created any tests yet.</p>
            <Link
              href="/admin/tests/new"
              className="inline-block px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold"
            >
              Create Your First Test
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {tests.map((test) => {
              const shareUrl = `${getAppBaseUrl()}/test/${test.slug}`;
              return (
                <div
                  key={test.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-lg">{test.title}</h3>
                      <span
                        className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                          test.isActive && test.status === 'LIVE'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : test.status === 'DRAFT'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {test.isActive ? test.status : 'INACTIVE'}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-medium">
                        {test.mode}
                      </span>
                      {test.testSeries && (
                        <span className="text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {test.testSeries.title}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {test._count.questions} Questions &bull; {test.totalMarks} Marks &bull;{' '}
                      {test.durationMinutes} Min &bull; {test._count.attempts} Attempts
                    </p>
                    <p className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
                      /test/{test.slug}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => copyLink(test.slug)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy Link
                    </button>
                    <button
                      onClick={() => setQrTarget({ url: shareUrl, title: test.title })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      QR
                    </button>
                    <Link
                      href={`/test/${test.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open
                    </Link>
                    <Link
                      href={`/admin/tests/${test.id}/analytics`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-xs font-semibold hover:bg-indigo-100"
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      Analytics
                    </Link>
                    <Link
                      href={`/admin/tests/${test.id}/edit`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Edit className="w-3.5 h-3.5" />
                      Edit
                    </Link>
                    <button
                      onClick={() => toggleActive(test)}
                      title="Toggle Active/Inactive"
                      className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Power className={`w-3.5 h-3.5 ${test.isActive ? 'text-emerald-600' : 'text-slate-400'}`} />
                    </button>
                    <button
                      onClick={() => deleteTest(test.id, test.title)}
                      title="Delete Test"
                      className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {qrTarget && (
          <QrCodeModal
            url={qrTarget.url}
            title={qrTarget.title}
            onClose={() => setQrTarget(null)}
          />
        )}
      </main>
    </div>
  );
}
