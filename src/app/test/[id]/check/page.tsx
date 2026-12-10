'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { CheckCircle2, Ban, Clock, Loader2, ArrowRight } from 'lucide-react';

interface EligibilityResponse {
  eligible: boolean;
  reason?: string;
  message?: string;
  resumeAttemptId?: string;
  showScore?: boolean;
  previousAttempt?: {
    score: number;
    maxScore: number;
    percentage: number;
    percentile: number;
  } | null;
}

export default function TestEligibilityCheckPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { data: session, status } = useSession();
  const [result, setResult] = useState<EligibilityResponse | null>(null);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push(`/test/${params.id}`);
      return;
    }
    if (status === 'authenticated') {
      fetch(`/api/tests/${params.id}/eligibility`)
        .then((r) => r.json())
        .then((d) => setResult(d))
        .catch(() =>
          setResult({ eligible: false, message: 'Unable to verify test eligibility.' })
        );
    }
  }, [status, params.id, router]);

  if (status === 'loading' || !result) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-2 text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin" />
        Verifying eligibility for {session?.user?.email}...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
      <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center shadow-lg">
        {result.eligible ? (
          <>
            <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 mx-auto flex items-center justify-center mb-4">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold mb-2">
              {result.resumeAttemptId ? 'Active Attempt Found' : 'You Are Eligible'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
              Verified as <strong>{session?.user?.email}</strong>.{' '}
              {result.resumeAttemptId
                ? 'You can resume your in-progress test.'
                : 'Please read the mandatory exam instructions before starting.'}
            </p>
            <button
              onClick={() =>
                router.push(
                  result.resumeAttemptId
                    ? `/test/${params.id}/exam`
                    : `/test/${params.id}/instructions`
                )
              }
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold flex items-center justify-center gap-2"
            >
              {result.resumeAttemptId ? 'Resume Exam' : 'Continue to Instructions'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </>
        ) : (
          <>
            <div className="w-14 h-14 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-600 mx-auto flex items-center justify-center mb-4">
              {result.reason === 'NOT_STARTED' ? (
                <Clock className="w-7 h-7" />
              ) : (
                <Ban className="w-7 h-7" />
              )}
            </div>
            <h1 className="text-xl font-bold mb-2">
              {result.reason === 'ALREADY_ATTEMPTED'
                ? 'Already Submitted'
                : 'Access Restricted'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-5">{result.message}</p>

            {result.showScore && result.previousAttempt && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 mb-5 text-sm space-y-1">
                <div>
                  Score:{' '}
                  <strong>
                    {result.previousAttempt.score} / {result.previousAttempt.maxScore}
                  </strong>{' '}
                  ({result.previousAttempt.percentage}%)
                </div>
                <div>
                  Percentile: <strong>{result.previousAttempt.percentile}%ile</strong>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2">
              {result.reason === 'ALREADY_ATTEMPTED' && (
                <Link
                  href={`/test/${params.id}/result`}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold"
                >
                  View Detailed Result
                </Link>
              )}
              <Link
                href="/dashboard"
                className="w-full py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium"
              >
                Go to Student Dashboard
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
