'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { ShieldAlert, CheckSquare, Maximize, Loader2 } from 'lucide-react';

interface TestMeta {
  title: string;
  durationMinutes: number;
  questionCount: number;
  totalMarks: number;
  defaultPositiveMarks: number;
  defaultNegativeMarks: number;
  mode: 'EXAM' | 'PRACTICE';
  enforceFullscreen: boolean;
  tabSwitchLimit: number;
}

export default function TestInstructionsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { status } = useSession();

  const [test, setTest] = useState<TestMeta | null>(null);
  const [hasScrolled, setHasScrolled] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [launching, setLaunching] = useState(false);
  const scrollBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push(`/test/${params.id}`);
      return;
    }
    fetch(`/api/tests/${params.id}`)
      .then((r) => r.json())
      .then((d) => setTest(d.test));
  }, [status, params.id, router]);

  useEffect(() => {
    const el = scrollBoxRef.current;
    if (!el) return;
    if (el.scrollHeight <= el.clientHeight + 10) {
      setHasScrolled(true);
    }
  }, [test]);

  const handleScroll = () => {
    const el = scrollBoxRef.current;
    if (!el) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 16) {
      setHasScrolled(true);
    }
  };

  const handleStart = async () => {
    if (!agreed) return;
    setLaunching(true);
    try {
      if (test?.enforceFullscreen && test.mode === 'EXAM' && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen().catch(() => {});
      }
    } finally {
      router.push(`/test/${params.id}/exam`);
    }
  };

  if (!test) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-2 text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin" /> Loading instructions...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-10 px-4 flex items-center justify-center">
      <div className="max-w-3xl w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xl space-y-6">
        <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600 flex items-center justify-center">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Mandatory Exam Instructions</h1>
            <p className="text-xs text-slate-500">{test.title}</p>
          </div>
        </div>

        <div
          ref={scrollBoxRef}
          onScroll={handleScroll}
          className="max-h-80 overflow-y-auto pr-2 space-y-3 text-sm text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50/50 dark:bg-slate-950/40"
        >
          <ul className="list-disc pl-5 space-y-2.5">
            <li>
              <strong>Duration &amp; Auto-Submit:</strong> Total duration is{' '}
              <strong>{test.durationMinutes} minutes</strong>. The server-synced countdown timer
              runs continuously and the test auto-submits when time hits zero.
            </li>
            <li>
              <strong>Questions &amp; Marking Scheme:</strong> There are{' '}
              <strong>{test.questionCount} questions</strong> worth{' '}
              <strong>{test.totalMarks} total marks</strong> (default{' '}
              <span className="text-emerald-600 font-semibold">+{test.defaultPositiveMarks}</span>{' '}
              for correct,{' '}
              <span className="text-rose-600 font-semibold">-{test.defaultNegativeMarks}</span> for
              incorrect).
            </li>
            <li>
              <strong>One Attempt Only:</strong> Only one attempt per verified Google email is
              permitted. No retakes are allowed.
            </li>
            {test.mode === 'EXAM' && (
              <>
                <li>
                  <strong>Tab-Switch &amp; Focus Loss:</strong> Switching tabs, minimizing the
                  window, or losing browser focus is logged. After{' '}
                  <strong>{test.tabSwitchLimit}</strong> warning(s), your test will{' '}
                  <strong>auto-submit immediately</strong>.
                </li>
                <li>
                  <strong>Mandatory Fullscreen Mode:</strong> Exiting fullscreen triggers a
                  violation warning; repeated exits will auto-submit your exam.
                </li>
                <li>
                  <strong>Restricted Actions:</strong> Right-click, copy-paste, text selection,
                  and DevTools shortcuts are disabled during the exam.
                </li>
                <li>
                  <strong>Minimize Interruptions:</strong> Please place your phone and computer on{' '}
                  <strong>Do Not Disturb</strong> before starting so incoming notifications or
                  calls do not steal window focus.
                </li>
              </>
            )}
            <li>
              <strong>Final Submission:</strong> Once submitted, the test cannot be reopened or
              edited. Answers auto-save every few seconds.
            </li>
          </ul>
        </div>

        {!hasScrolled && (
          <p className="text-xs text-amber-600 font-medium">
            Please scroll to the bottom of the instructions to enable the agreement checkbox.
          </p>
        )}

        <label
          className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
            hasScrolled
              ? 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950'
              : 'border-slate-200 dark:border-slate-800 opacity-50 pointer-events-none'
          }`}
        >
          <input
            type="checkbox"
            checked={agreed}
            disabled={!hasScrolled}
            onChange={(e) => setAgreed(e.target.checked)}
            className="w-4 h-4 rounded text-indigo-600"
          />
          <span className="text-sm font-medium flex items-center gap-1.5">
            <CheckSquare className="w-4 h-4 text-indigo-600" />
            I have read and agree to the above rules
          </span>
        </label>

        <button
          onClick={handleStart}
          disabled={!agreed || launching}
          className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-50 transition"
        >
          {launching ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Maximize className="w-4 h-4" />
          )}
          Start Test
        </button>
      </div>
    </div>
  );
}
