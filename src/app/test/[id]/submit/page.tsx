'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useToast } from '@/components/Providers';
import { CheckCircle2, Loader2, ArrowLeft, Send } from 'lucide-react';

export default function SubmitConfirmationPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { status } = useSession();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [attemptId, setAttemptId] = useState('');
  const [counts, setCounts] = useState({
    total: 0,
    answered: 0,
    notAnswered: 0,
    marked: 0,
    notVisited: 0,
  });

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push(`/test/${params.id}`);
      return;
    }
    if (status !== 'authenticated') return;

    fetch(`/api/tests/${params.id}/start`, { method: 'POST' })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) {
          router.push(`/test/${params.id}/result`);
          return;
        }
        setAttemptId(d.attempt.id);
        const answers: { status: string }[] = d.answers || [];
        setCounts({
          total: d.questions?.length || 0,
          answered: answers.filter(
            (a) => a.status === 'ANSWERED' || a.status === 'ANSWERED_AND_MARKED'
          ).length,
          notAnswered: answers.filter((a) => a.status === 'NOT_ANSWERED').length,
          marked: answers.filter(
            (a) => a.status === 'MARKED_FOR_REVIEW' || a.status === 'ANSWERED_AND_MARKED'
          ).length,
          notVisited: answers.filter((a) => a.status === 'NOT_VISITED').length,
        });
        setLoading(false);
      })
      .catch(() => router.push(`/test/${params.id}`));
  }, [status, params.id, router]);

  const handleFinalSubmit = async () => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/tests/${params.id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId, autoSubmitted: false }),
      });
      if (!res.ok) {
        toast('Submission failed', 'error');
        return;
      }
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      toast('Test submitted successfully!', 'success');
      router.push(`/test/${params.id}/result`);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-2 text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin" /> Loading summary...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
      <div className="max-w-lg w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-xl space-y-6">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-600 mx-auto flex items-center justify-center mb-3">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold">Are you sure you want to submit?</h1>
          <p className="text-sm text-slate-500 mt-1">
            Once submitted, you cannot reopen or edit your responses.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
            <div className="text-xs text-emerald-700 dark:text-emerald-300">Answered</div>
            <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">
              {counts.answered}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800">
            <div className="text-xs text-rose-700 dark:text-rose-300">Not Answered</div>
            <div className="text-2xl font-bold text-rose-700 dark:text-rose-300">
              {counts.notAnswered}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800">
            <div className="text-xs text-purple-700 dark:text-purple-300">Marked for Review</div>
            <div className="text-2xl font-bold text-purple-700 dark:text-purple-300">
              {counts.marked}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <div className="text-xs text-slate-500">Not Visited</div>
            <div className="text-2xl font-bold">{counts.notVisited}</div>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => router.push(`/test/${params.id}/exam`)}
            className="flex-1 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Exam
          </button>
          <button
            onClick={handleFinalSubmit}
            disabled={submitting}
            className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Confirm Submit
          </button>
        </div>
      </div>
    </div>
  );
}
