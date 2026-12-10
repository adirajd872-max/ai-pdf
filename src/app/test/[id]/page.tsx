'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { signIn, useSession } from 'next-auth/react';
import Link from 'next/link';
import {
  Clock,
  FileText,
  Award,
  ShieldCheck,
  ArrowRight,
  Building2,
  Loader2,
} from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';

interface PublicTest {
  slug: string;
  title: string;
  description: string | null;
  conductedBy: string;
  brandingLogoUrl: string | null;
  subjects: string[];
  durationMinutes: number;
  totalMarks: number;
  questionCount: number;
  mode: string;
}

export default function TestLandingPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { data: session, status } = useSession();
  const [test, setTest] = useState<PublicTest | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/tests/${params.id}`)
      .then(async (r) => {
        if (!r.ok) {
          const d = await r.json();
          throw new Error(d.error || 'Test not found');
        }
        return r.json();
      })
      .then((d) => setTest(d.test))
      .catch((e) => setError(e.message));
  }, [params.id]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
          <h1 className="text-xl font-bold mb-2">Test Unavailable</h1>
          <p className="text-sm text-slate-500 mb-6">{error}</p>
          <Link href="/" className="px-5 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-medium">
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  if (!test) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin" /> Loading exam details...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5 font-bold">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <span>ExamForge</span>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="max-w-xl w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-xl">
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider mb-2">
            <Building2 className="w-4 h-4" />
            Conducted by {test.conductedBy}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            {test.title}
          </h1>
          {test.description && (
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{test.description}</p>
          )}

          <div className="grid grid-cols-3 gap-3 my-6">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-center">
              <Clock className="w-5 h-5 text-indigo-600 mx-auto mb-1" />
              <div className="text-xs text-slate-500">Duration</div>
              <div className="font-bold text-sm">{test.durationMinutes} Mins</div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-center">
              <FileText className="w-5 h-5 text-indigo-600 mx-auto mb-1" />
              <div className="text-xs text-slate-500">Questions</div>
              <div className="font-bold text-sm">{test.questionCount} MCQs</div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-center">
              <Award className="w-5 h-5 text-indigo-600 mx-auto mb-1" />
              <div className="text-xs text-slate-500">Total Marks</div>
              <div className="font-bold text-sm">{test.totalMarks}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mb-6">
            {test.subjects.map((sub) => (
              <span
                key={sub}
                className="text-xs px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-medium"
              >
                {sub}
              </span>
            ))}
            <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 font-medium">
              {test.mode} MODE
            </span>
          </div>

          {status === 'loading' ? (
            <div className="py-3 text-center text-sm text-slate-500">Checking authentication...</div>
          ) : session?.user ? (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200">
                Signed in as <strong>{session.user.name}</strong> ({session.user.email})
              </div>
              <button
                onClick={() => router.push(`/test/${test.slug}/check`)}
                className="w-full py-3.5 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold flex items-center justify-center gap-2 transition"
              >
                Proceed to Eligibility Check
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => signIn('google', { callbackUrl: `/test/${test.slug}/check` })}
              className="w-full py-3.5 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold flex items-center justify-center gap-2 transition shadow-lg shadow-indigo-600/20"
            >
              Sign in with Google to Continue
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
