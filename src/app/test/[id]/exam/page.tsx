'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useToast } from '@/components/Providers';
import { formatDuration } from '@/lib/utils';
import {
  Clock,
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Eraser,
  Maximize,
  Loader2,
  Send,
} from 'lucide-react';

type AnswerStatus =
  | 'NOT_VISITED'
  | 'NOT_ANSWERED'
  | 'ANSWERED'
  | 'MARKED_FOR_REVIEW'
  | 'ANSWERED_AND_MARKED';

interface ExamQuestion {
  id: string;
  orderIndex: number;
  subject: string;
  questionText: string;
  imageUrl?: string | null;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  isMultiSelect: boolean;
  marks: number;
  negativeMarks: number;
}

interface ExamMeta {
  id: string;
  slug: string;
  title: string;
  conductedBy: string;
  subjects: string[];
  mode: 'EXAM' | 'PRACTICE';
  tabSwitchLimit: number;
  enforceFullscreen: boolean;
  blockCopyPaste: boolean;
  disableRightClick: boolean;
}

export default function ExamTakingPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { status: authStatus } = useSession();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [attemptId, setAttemptId] = useState<string>('');
  const [test, setTest] = useState<ExamMeta | null>(null);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [activeSubject, setActiveSubject] = useState<string>('ALL');

  const [answersMap, setAnswersMap] = useState<
    Record<string, { selectedOption: string | null; status: AnswerStatus }>
  >({});
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [warningModal, setWarningModal] = useState<string | null>(null);

  const attemptIdRef = useRef('');
  attemptIdRef.current = attemptId;

  const autoSubmittingRef = useRef(false);

  const triggerAutoSubmit = useCallback(
    async (reason: string) => {
      if (autoSubmittingRef.current || !attemptIdRef.current) return;
      autoSubmittingRef.current = true;
      await fetch(`/api/tests/${params.id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          attemptId: attemptIdRef.current,
          autoSubmitted: true,
          reason,
        }),
      });
      toast(reason, 'error');
      router.push(`/test/${params.id}/result`);
    },
    [params.id, router, toast]
  );

  // Initialize / Resume attempt
  useEffect(() => {
    if (authStatus === 'unauthenticated') {
      router.push(`/test/${params.id}`);
      return;
    }
    if (authStatus !== 'authenticated') return;

    fetch(`/api/tests/${params.id}/start`, { method: 'POST' })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) {
          toast(d.error || 'Cannot start test', 'error');
          router.push(`/test/${params.id}/check`);
          return;
        }
        setAttemptId(d.attempt.id);
        setTest(d.test);
        setQuestions(d.questions || []);
        setRemainingSeconds(d.attempt.remainingSeconds);

        const map: Record<string, { selectedOption: string | null; status: AnswerStatus }> = {};
        for (const q of d.questions || []) {
          const found = (d.answers || []).find((a: { questionId: string }) => a.questionId === q.id);
          map[q.id] = {
            selectedOption: found?.selectedOption || null,
            status: (found?.status as AnswerStatus) || 'NOT_VISITED',
          };
        }
        // Mark first question as NOT_ANSWERED if NOT_VISITED
        if (d.questions?.length > 0 && map[d.questions[0].id]?.status === 'NOT_VISITED') {
          map[d.questions[0].id].status = 'NOT_ANSWERED';
        }
        setAnswersMap(map);
        setLoading(false);
      })
      .catch(() => {
        toast('Failed to initialize exam', 'error');
        router.push(`/test/${params.id}`);
      });
  }, [authStatus, params.id, router, toast]);

  // Countdown timer
  useEffect(() => {
    if (loading || !test || test.mode === 'PRACTICE') return;
    const interval = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          triggerAutoSubmit('Auto-submitted: time expired');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [loading, test, triggerAutoSubmit]);

  // Proctoring event listeners (Exam mode only)
  useEffect(() => {
    if (loading || !test || test.mode !== 'EXAM') return;

    const logViolation = async (type: string, details?: string) => {
      if (!attemptIdRef.current || autoSubmittingRef.current) return;
      const res = await fetch(`/api/tests/${params.id}/violation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId: attemptIdRef.current, type, details }),
      });
      const data = await res.json();
      if (data.autoSubmitted) {
        autoSubmittingRef.current = true;
        toast(data.reason || 'Auto-submitted due to violation', 'error');
        router.push(`/test/${params.id}/result`);
      } else if (type === 'TAB_SWITCH' || type === 'WINDOW_BLUR') {
        setWarningModal(
          `Warning: Tab switch / window focus loss detected! Remaining warnings before auto-submit: ${data.remainingWarnings ?? 0}`
        );
      } else if (type === 'FULLSCREEN_EXIT') {
        setWarningModal(
          'Warning: Fullscreen mode exited! Please return to fullscreen immediately to avoid auto-submission.'
        );
      }
    };

    const onVisibility = () => {
      if (document.hidden) logViolation('TAB_SWITCH', 'Page hidden');
    };
    const onBlur = () => {
      logViolation('WINDOW_BLUR', 'Window lost focus');
    };
    const onFullscreen = () => {
      if (test.enforceFullscreen && !document.fullscreenElement) {
        logViolation('FULLSCREEN_EXIT', 'Exited fullscreen');
      }
    };
    const onContext = (e: MouseEvent) => {
      if (test.disableRightClick) {
        e.preventDefault();
        logViolation('RIGHT_CLICK_ATTEMPT');
      }
    };
    const onCopyPaste = (e: ClipboardEvent) => {
      if (test.blockCopyPaste) {
        e.preventDefault();
        logViolation('COPY_PASTE_ATTEMPT');
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        test.disableRightClick &&
        (e.key === 'F12' ||
          (e.ctrlKey && e.shiftKey && ['I', 'J', 'C'].includes(e.key.toUpperCase())))
      ) {
        e.preventDefault();
        logViolation('DEVTOOLS_SHORTCUT', e.key);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('fullscreenchange', onFullscreen);
    document.addEventListener('contextmenu', onContext);
    document.addEventListener('copy', onCopyPaste);
    document.addEventListener('paste', onCopyPaste);
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('fullscreenchange', onFullscreen);
      document.removeEventListener('contextmenu', onContext);
      document.removeEventListener('copy', onCopyPaste);
      document.removeEventListener('paste', onCopyPaste);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [loading, test, params.id, router, toast]);

  const currentQuestion = questions[currentIdx];

  const persistAnswer = useCallback(
    async (questionId: string, selectedOption: string | null, status: AnswerStatus) => {
      if (!attemptIdRef.current) return;
      await fetch(`/api/tests/${params.id}/save-answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          attemptId: attemptIdRef.current,
          questionId,
          selectedOption,
          status,
        }),
      });
    },
    [params.id]
  );

  // Periodic auto-save every 5 seconds for current question
  useEffect(() => {
    if (loading || !currentQuestion) return;
    const timer = setInterval(() => {
      const current = answersMap[currentQuestion.id];
      if (current) {
        persistAnswer(currentQuestion.id, current.selectedOption, current.status);
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [loading, currentQuestion, answersMap, persistAnswer]);

  const selectOption = (opt: string) => {
    if (!currentQuestion) return;
    const prev = answersMap[currentQuestion.id]?.selectedOption || '';
    let nextVal = opt;

    if (currentQuestion.isMultiSelect) {
      const set = new Set(prev.split(',').filter(Boolean));
      if (set.has(opt)) set.delete(opt);
      else set.add(opt);
      nextVal = Array.from(set).sort().join(',');
    }

    setAnswersMap((m) => ({
      ...m,
      [currentQuestion.id]: {
        selectedOption: nextVal || null,
        status: nextVal ? 'ANSWERED' : 'NOT_ANSWERED',
      },
    }));
  };

  const goToQuestion = (idx: number) => {
    const target = questions[idx];
    if (!target) return;
    setAnswersMap((m) => {
      const existing = m[target.id];
      if (existing && existing.status === 'NOT_VISITED') {
        return { ...m, [target.id]: { ...existing, status: 'NOT_ANSWERED' } };
      }
      return m;
    });
    setCurrentIdx(idx);
  };

  const handleSaveAndNext = async () => {
    if (!currentQuestion) return;
    const cur = answersMap[currentQuestion.id];
    const nextStatus: AnswerStatus = cur?.selectedOption ? 'ANSWERED' : 'NOT_ANSWERED';
    setAnswersMap((m) => ({
      ...m,
      [currentQuestion.id]: { selectedOption: cur?.selectedOption || null, status: nextStatus },
    }));
    await persistAnswer(currentQuestion.id, cur?.selectedOption || null, nextStatus);
    if (currentIdx < questions.length - 1) goToQuestion(currentIdx + 1);
  };

  const handleMarkForReview = async () => {
    if (!currentQuestion) return;
    const cur = answersMap[currentQuestion.id];
    const nextStatus: AnswerStatus = cur?.selectedOption
      ? 'ANSWERED_AND_MARKED'
      : 'MARKED_FOR_REVIEW';
    setAnswersMap((m) => ({
      ...m,
      [currentQuestion.id]: { selectedOption: cur?.selectedOption || null, status: nextStatus },
    }));
    await persistAnswer(currentQuestion.id, cur?.selectedOption || null, nextStatus);
    if (currentIdx < questions.length - 1) goToQuestion(currentIdx + 1);
  };

  const handleClear = async () => {
    if (!currentQuestion) return;
    setAnswersMap((m) => ({
      ...m,
      [currentQuestion.id]: { selectedOption: null, status: 'NOT_ANSWERED' },
    }));
    await persistAnswer(currentQuestion.id, null, 'NOT_ANSWERED');
  };

  const visibleIndices = useMemo(() => {
    return questions
      .map((q, idx) => ({ q, idx }))
      .filter(({ q }) => activeSubject === 'ALL' || q.subject === activeSubject);
  }, [questions, activeSubject]);

  if (loading || !test || !currentQuestion) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-2 text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin" /> Loading CBT Exam Environment...
      </div>
    );
  }

  const curAnswer = answersMap[currentQuestion.id];
  const selectedList = (curAnswer?.selectedOption || '').split(',').filter(Boolean);

  return (
    <div
      className={`min-h-screen flex flex-col bg-slate-100 dark:bg-slate-950 ${
        test.blockCopyPaste ? 'no-select' : ''
      }`}
    >
      {/* Top Bar */}
      <header className="h-14 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 flex items-center justify-between sticky top-0 z-20">
        <div className="font-bold text-sm sm:text-base truncate max-w-[45%]">{test.title}</div>
        <div className="flex items-center gap-3">
          {test.mode === 'EXAM' ? (
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg font-mono font-bold text-sm ${
                remainingSeconds < 300
                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                  : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
              }`}
            >
              <Clock className="w-4 h-4" />
              {formatDuration(remainingSeconds)}
            </div>
          ) : (
            <span className="text-xs px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 font-semibold">
              Practice Mode (No Timer)
            </span>
          )}
          <button
            onClick={() => router.push(`/test/${params.id}/submit`)}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold"
          >
            <Send className="w-3.5 h-3.5" />
            Submit Test
          </button>
        </div>
      </header>

      {/* Subject Tabs */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 py-2 flex gap-2 overflow-x-auto">
        <button
          onClick={() => setActiveSubject('ALL')}
          className={`px-3 py-1 rounded-lg text-xs font-semibold ${
            activeSubject === 'ALL'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          All Subjects
        </button>
        {test.subjects.map((sub) => (
          <button
            key={sub}
            onClick={() => {
              setActiveSubject(sub);
              const firstIdx = questions.findIndex((q) => q.subject === sub);
              if (firstIdx >= 0) goToQuestion(firstIdx);
            }}
            className={`px-3 py-1 rounded-lg text-xs font-semibold ${
              activeSubject === sub
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {sub}
          </button>
        ))}
      </div>

      {/* Main Content + Palette Sidebar */}
      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Question Area */}
        <div className="flex-1 p-4 sm:p-6 flex flex-col justify-between">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="font-bold text-indigo-600">Question {currentQuestion.orderIndex}</span>
                <span className="text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                  {currentQuestion.subject}
                </span>
                {currentQuestion.isMultiSelect && (
                  <span className="text-xs px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                    Multi-Select
                  </span>
                )}
              </div>
              <div className="text-xs font-semibold">
                <span className="text-emerald-600">+{currentQuestion.marks}</span> /{' '}
                <span className="text-rose-600">-{currentQuestion.negativeMarks}</span>
              </div>
            </div>

            <div className="text-base leading-relaxed text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
              {currentQuestion.questionText}
            </div>

            {currentQuestion.imageUrl && (
              <div className="my-3">
                <img
                  src={currentQuestion.imageUrl}
                  alt={`Diagram for Question ${currentQuestion.orderIndex}`}
                  className="max-h-72 rounded-lg border border-slate-200 dark:border-slate-700"
                />
              </div>
            )}

            <div className="space-y-2.5 pt-2">
              {(['A', 'B', 'C', 'D'] as const).map((opt) => {
                const text = currentQuestion[`option${opt}` as keyof ExamQuestion] as string;
                const isSelected = selectedList.includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => selectOption(opt)}
                    className={`w-full text-left p-3.5 rounded-xl border flex items-start gap-3 transition ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/50 dark:border-indigo-500'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                        isSelected
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {opt}
                    </span>
                    <span className="text-sm">{text}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action Bar */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleMarkForReview}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs sm:text-sm font-semibold"
              >
                <Bookmark className="w-4 h-4" />
                Mark for Review &amp; Next
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Eraser className="w-4 h-4" />
                Clear Response
              </button>
            </div>
            <button
              type="button"
              onClick={handleSaveAndNext}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold"
            >
              <CheckCircle2 className="w-4 h-4" />
              Save &amp; Next
            </button>
          </div>
        </div>

        {/* Question Palette Sidebar */}
        <aside className="w-full lg:w-80 bg-white dark:bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 p-4 space-y-5">
          <h3 className="font-bold text-sm">Question Palette</h3>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="flex items-center gap-1.5">
              <span className="w-4 h-4 rounded bg-emerald-600 inline-block" /> Answered
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-4 h-4 rounded bg-rose-500 inline-block" /> Not Answered
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-4 h-4 rounded bg-purple-600 inline-block" /> Marked
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-4 h-4 rounded bg-slate-200 dark:bg-slate-700 inline-block" /> Not Visited
            </div>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {visibleIndices.map(({ q, idx }) => {
              const st = answersMap[q.id]?.status || 'NOT_VISITED';
              const isCurrent = idx === currentIdx;
              let colorCls = 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300';
              if (st === 'ANSWERED') colorCls = 'bg-emerald-600 text-white';
              else if (st === 'NOT_ANSWERED') colorCls = 'bg-rose-500 text-white';
              else if (st === 'MARKED_FOR_REVIEW') colorCls = 'bg-purple-600 text-white';
              else if (st === 'ANSWERED_AND_MARKED')
                colorCls = 'bg-purple-600 text-white ring-2 ring-emerald-400';

              return (
                <button
                  key={q.id}
                  onClick={() => goToQuestion(idx)}
                  className={`h-9 rounded-lg text-xs font-bold transition ${colorCls} ${
                    isCurrent ? 'ring-2 ring-offset-2 ring-indigo-600' : ''
                  }`}
                >
                  {q.orderIndex}
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      {/* Warning Modal */}
      {warningModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-800 rounded-2xl max-w-md w-full p-6 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 mx-auto flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-lg text-rose-600">Proctoring Warning</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">{warningModal}</p>
            <button
              onClick={() => {
                setWarningModal(null);
                if (test.enforceFullscreen && document.documentElement.requestFullscreen) {
                  document.documentElement.requestFullscreen().catch(() => {});
                }
              }}
              className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <Maximize className="w-4 h-4" /> Return to Exam
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
