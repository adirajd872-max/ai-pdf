'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from './Providers';
import { QrCodeModal } from './QrCodeModal';
import { getAppBaseUrl } from '@/lib/utils';
import {
  FileUp,
  KeyRound,
  FileSpreadsheet,
  Plus,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Save,
} from 'lucide-react';

export interface QuestionDraft {
  orderIndex: number;
  subject: string;
  questionText: string;
  imageUrl?: string | null;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: string;
  isMultiSelect: boolean;
  marks: number;
  negativeMarks: number;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  explanation?: string | null;
}

export interface TestBuilderInitial {
  id?: string;
  slug?: string;
  title?: string;
  description?: string;
  conductedBy?: string;
  subjects?: string[];
  durationMinutes?: number;
  defaultPositiveMarks?: number;
  defaultNegativeMarks?: number;
  startTime?: string | null;
  endTime?: string | null;
  maxAttempts?: number;
  status?: 'DRAFT' | 'LIVE' | 'CLOSED';
  mode?: 'EXAM' | 'PRACTICE';
  instantResult?: boolean;
  allowAnswerReview?: boolean;
  showScoreOnBlock?: boolean;
  showLeaderboard?: boolean;
  tabSwitchLimit?: number;
  enforceFullscreen?: boolean;
  blockCopyPaste?: boolean;
  disableRightClick?: boolean;
  testSeriesId?: string | null;
  questions?: QuestionDraft[];
}

export function TestBuilder({
  initial,
  mode = 'create',
}: {
  initial?: TestBuilderInitial;
  mode?: 'create' | 'edit';
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [title, setTitle] = useState(initial?.title || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [conductedBy, setConductedBy] = useState(initial?.conductedBy || '');
  const [subjectsStr, setSubjectsStr] = useState(
    initial?.subjects?.join(', ') || 'Physics, Chemistry, Mathematics'
  );
  const [durationMinutes, setDurationMinutes] = useState(initial?.durationMinutes ?? 180);
  const [defaultPos, setDefaultPos] = useState(initial?.defaultPositiveMarks ?? 4);
  const [defaultNeg, setDefaultNeg] = useState(initial?.defaultNegativeMarks ?? 1);
  const [startTime, setStartTime] = useState(
    initial?.startTime ? new Date(initial.startTime).toISOString().slice(0, 16) : ''
  );
  const [endTime, setEndTime] = useState(
    initial?.endTime ? new Date(initial.endTime).toISOString().slice(0, 16) : ''
  );
  const [maxAttempts, setMaxAttempts] = useState(initial?.maxAttempts ?? 1);
  const [status, setStatus] = useState<'DRAFT' | 'LIVE' | 'CLOSED'>(initial?.status || 'LIVE');
  const [testMode, setTestMode] = useState<'EXAM' | 'PRACTICE'>(initial?.mode || 'EXAM');
  const [instantResult, setInstantResult] = useState(initial?.instantResult ?? true);
  const [allowAnswerReview, setAllowAnswerReview] = useState(initial?.allowAnswerReview ?? true);
  const [showScoreOnBlock, setShowScoreOnBlock] = useState(initial?.showScoreOnBlock ?? true);
  const [showLeaderboard, setShowLeaderboard] = useState(initial?.showLeaderboard ?? true);
  const [tabSwitchLimit, setTabSwitchLimit] = useState(initial?.tabSwitchLimit ?? 1);
  const [enforceFullscreen, setEnforceFullscreen] = useState(initial?.enforceFullscreen ?? true);
  const [blockCopyPaste, setBlockCopyPaste] = useState(initial?.blockCopyPaste ?? true);
  const [disableRightClick, setDisableRightClick] = useState(initial?.disableRightClick ?? true);

  const [seriesList, setSeriesList] = useState<{ id: string; title: string }[]>([]);
  const [testSeriesId, setTestSeriesId] = useState(initial?.testSeriesId || '');
  const [newSeriesName, setNewSeriesName] = useState('');

  const [questions, setQuestions] = useState<QuestionDraft[]>(initial?.questions || []);
  const [answerKeyMismatches, setAnswerKeyMismatches] = useState<
    { questionNumber: number; extracted: string; keyAnswer: string }[]
  >([]);

  const [parsingPdf, setParsingPdf] = useState(false);
  const [parsingKey, setParsingKey] = useState(false);
  const [parsingCsv, setParsingCsv] = useState(false);
  const [saving, setSaving] = useState(false);
  const [createdLink, setCreatedLink] = useState<{ url: string; title: string } | null>(null);

  useEffect(() => {
    fetch('/api/admin/series')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.series) setSeriesList(d.series);
      })
      .catch(console.error);
  }, []);

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsingPdf(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('defaultPositiveMarks', String(defaultPos));
      fd.append('defaultNegativeMarks', String(defaultNeg));
      const res = await fetch('/api/admin/parse-pdf', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || 'PDF parsing failed', 'error');
        return;
      }
      setQuestions(data.questions || []);
      toast(
        `Extracted ${data.questions?.length || 0} questions using ${data.method} parser`,
        'success'
      );
    } catch {
      toast('Error uploading PDF', 'error');
    } finally {
      setParsingPdf(false);
    }
  };

  const handleAnswerKeyUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsingKey(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/parse-answer-key', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || 'Answer key parsing failed', 'error');
        return;
      }
      const entries: { questionNumber: number; correctOption: string; explanation?: string }[] =
        data.entries || [];
      if (entries.length === 0) {
        toast('No answer key entries detected in file', 'error');
        return;
      }

      const keyMap = new Map(entries.map((x) => [x.questionNumber, x]));
      const mismatches: { questionNumber: number; extracted: string; keyAnswer: string }[] = [];

      const updated = questions.map((q, idx) => {
        const qNum = idx + 1;
        const entry = keyMap.get(qNum);
        if (!entry) return q;
        if (q.correctOption !== entry.correctOption) {
          mismatches.push({
            questionNumber: qNum,
            extracted: q.correctOption,
            keyAnswer: entry.correctOption,
          });
        }
        return {
          ...q,
          correctOption: entry.correctOption,
          isMultiSelect: entry.correctOption.includes(','),
          explanation: entry.explanation || q.explanation,
        };
      });

      setQuestions(updated);
      setAnswerKeyMismatches(mismatches);
      toast(
        `Applied ${entries.length} answer keys (${mismatches.length} discrepancies updated)`,
        'success'
      );
    } catch {
      toast('Error parsing answer key', 'error');
    } finally {
      setParsingKey(false);
    }
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsingCsv(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('defaultPositiveMarks', String(defaultPos));
      fd.append('defaultNegativeMarks', String(defaultNeg));
      const res = await fetch('/api/admin/parse-csv', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || 'CSV import failed', 'error');
        return;
      }
      setQuestions((prev) => [...prev, ...(data.questions || [])]);
      toast(`Imported ${data.questions?.length || 0} questions from CSV`, 'success');
    } catch {
      toast('Error importing CSV', 'error');
    } finally {
      setParsingCsv(false);
    }
  };

  const addManualQuestion = () => {
    const subjects = subjectsStr
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setQuestions((prev) => [
      ...prev,
      {
        orderIndex: prev.length + 1,
        subject: subjects[0] || 'General',
        questionText: '',
        imageUrl: '',
        optionA: '',
        optionB: '',
        optionC: '',
        optionD: '',
        correctOption: 'A',
        isMultiSelect: false,
        marks: defaultPos,
        negativeMarks: defaultNeg,
        difficulty: 'MEDIUM',
        explanation: '',
      },
    ]);
  };

  const updateQuestion = (idx: number, patch: Partial<QuestionDraft>) => {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };

  const removeQuestion = (idx: number) => {
    setQuestions((prev) =>
      prev.filter((_, i) => i !== idx).map((q, i) => ({ ...q, orderIndex: i + 1 }))
    );
  };

  const createSeries = async () => {
    if (!newSeriesName.trim()) return;
    const res = await fetch('/api/admin/series', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: newSeriesName.trim() }),
    });
    const data = await res.json();
    if (res.ok && data.series) {
      setSeriesList((prev) => [data.series, ...prev]);
      setTestSeriesId(data.series.id);
      setNewSeriesName('');
      toast('Test series created', 'success');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast('Please enter a test title', 'error');
      return;
    }
    if (questions.length === 0) {
      toast('Please add or extract at least 1 question', 'error');
      return;
    }

    setSaving(true);
    try {
      const subjects = subjectsStr
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        title,
        description,
        conductedBy: conductedBy || undefined,
        subjects: subjects.length > 0 ? subjects : ['General'],
        durationMinutes: Number(durationMinutes),
        defaultPositiveMarks: Number(defaultPos),
        defaultNegativeMarks: Number(defaultNeg),
        startTime: startTime ? new Date(startTime).toISOString() : null,
        endTime: endTime ? new Date(endTime).toISOString() : null,
        maxAttempts: Number(maxAttempts),
        status,
        mode: testMode,
        instantResult,
        allowAnswerReview,
        showScoreOnBlock,
        showLeaderboard,
        tabSwitchLimit: Number(tabSwitchLimit),
        enforceFullscreen,
        blockCopyPaste,
        disableRightClick,
        testSeriesId: testSeriesId || null,
        questions,
      };

      const url = mode === 'edit' && initial?.id ? `/api/admin/tests/${initial.id}` : '/api/admin/tests';
      const method = mode === 'edit' ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || 'Failed to save test', 'error');
        return;
      }

      toast(mode === 'edit' ? 'Test updated!' : 'Test created & ready to share!', 'success');
      if (mode === 'create' && data.test?.slug) {
        setCreatedLink({
          url: `${getAppBaseUrl()}/test/${data.test.slug}`,
          title: data.test.title,
        });
      } else {
        router.push('/admin/tests');
      }
    } finally {
      setSaving(false);
    }
  };

  const totalMarks = questions.reduce((s, q) => s + Number(q.marks || 0), 0);

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* Section 1: Test Metadata */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-lg">1. Test Metadata &amp; Rules</h2>
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
            {questions.length} Questions &bull; {totalMarks} Total Marks
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Test Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="JEE Main Full Mock Test #04"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Conducted By (Optional)</label>
            <input
              type="text"
              value={conductedBy}
              onChange={(e) => setConductedBy(e.target.value)}
              placeholder="Defaults to your organization name"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5">Description</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Syllabus coverage and instructions note..."
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Subjects (comma-separated)</label>
            <input
              type="text"
              value={subjectsStr}
              onChange={(e) => setSubjectsStr(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Duration (minutes)</label>
            <input
              type="number"
              min={1}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Default +Marks</label>
            <input
              type="number"
              step="0.5"
              value={defaultPos}
              onChange={(e) => setDefaultPos(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Default -Marks</label>
            <input
              type="number"
              step="0.25"
              value={defaultNeg}
              onChange={(e) => setDefaultNeg(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Window Start (Optional)</label>
            <input
              type="datetime-local"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Window End (Optional)</label>
            <input
              type="datetime-local"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Max Attempts / Email</label>
            <input
              type="number"
              min={1}
              value={maxAttempts}
              onChange={(e) => setMaxAttempts(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Mode &amp; Status</label>
            <div className="flex gap-2">
              <select
                value={testMode}
                onChange={(e) => setTestMode(e.target.value as 'EXAM' | 'PRACTICE')}
                className="flex-1 px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
              >
                <option value="EXAM">Exam Mode</option>
                <option value="PRACTICE">Practice Mode</option>
              </select>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'DRAFT' | 'LIVE' | 'CLOSED')}
                className="flex-1 px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
              >
                <option value="LIVE">LIVE</option>
                <option value="DRAFT">DRAFT</option>
                <option value="CLOSED">CLOSED</option>
              </select>
            </div>
          </div>
        </div>

        {/* Test Series */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Test Series Grouping</label>
            <select
              value={testSeriesId}
              onChange={(e) => setTestSeriesId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="">Standalone Test (No Series)</option>
              {seriesList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Or Create New Series</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSeriesName}
                onChange={(e) => setNewSeriesName(e.target.value)}
                placeholder="e.g. NEET 2026 Crash Series"
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <button
                type="button"
                onClick={createSeries}
                className="px-3 py-2 rounded-lg bg-slate-800 dark:bg-slate-700 text-white text-xs font-semibold"
              >
                Add
              </button>
            </div>
          </div>
        </div>

        {/* Result & Proctoring Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 text-xs">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={instantResult} onChange={(e) => setInstantResult(e.target.checked)} />
            Instant Result After Submit
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={allowAnswerReview} onChange={(e) => setAllowAnswerReview(e.target.checked)} />
            Allow Answer Key Review
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={showScoreOnBlock} onChange={(e) => setShowScoreOnBlock(e.target.checked)} />
            Show Score if Already Attempted
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={showLeaderboard} onChange={(e) => setShowLeaderboard(e.target.checked)} />
            Enable Public Leaderboard
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={enforceFullscreen} onChange={(e) => setEnforceFullscreen(e.target.checked)} />
            Enforce Fullscreen
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={blockCopyPaste} onChange={(e) => setBlockCopyPaste(e.target.checked)} />
            Block Copy-Paste
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={disableRightClick} onChange={(e) => setDisableRightClick(e.target.checked)} />
            Disable Right-Click &amp; F12
          </label>
          <div className="flex items-center gap-2">
            <span>Tab-Switch Limit:</span>
            <input
              type="number"
              min={0}
              max={10}
              value={tabSwitchLimit}
              onChange={(e) => setTabSwitchLimit(Number(e.target.value))}
              className="w-14 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
        </div>
      </section>

      {/* Section 2: AI PDF, Answer Key & CSV Import */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <h2 className="font-bold text-lg">2. Import &amp; Extract Questions</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="p-4 rounded-xl border-2 border-dashed border-indigo-300 dark:border-indigo-800 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/20 cursor-pointer flex flex-col items-center text-center gap-2 transition">
            {parsingPdf ? <Loader2 className="w-6 h-6 animate-spin text-indigo-600" /> : <FileUp className="w-6 h-6 text-indigo-600" />}
            <div className="text-sm font-semibold">Upload Question PDF</div>
            <div className="text-xs text-slate-500">AI OCR + LLM parses MCQs automatically</div>
            <input type="file" accept=".pdf" className="hidden" onChange={handlePdfUpload} disabled={parsingPdf} />
          </label>

          <label className="p-4 rounded-xl border-2 border-dashed border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 cursor-pointer flex flex-col items-center text-center gap-2 transition">
            {parsingKey ? <Loader2 className="w-6 h-6 animate-spin text-emerald-600" /> : <KeyRound className="w-6 h-6 text-emerald-600" />}
            <div className="text-sm font-semibold">Upload Answer Key</div>
            <div className="text-xs text-slate-500">PDF, CSV, or Excel — cross-checks answers</div>
            <input
              type="file"
              accept=".pdf,.csv,.xlsx,.xls"
              className="hidden"
              onChange={handleAnswerKeyUpload}
              disabled={parsingKey || questions.length === 0}
            />
          </label>

          <label className="p-4 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer flex flex-col items-center text-center gap-2 transition">
            {parsingCsv ? <Loader2 className="w-6 h-6 animate-spin text-slate-600" /> : <FileSpreadsheet className="w-6 h-6 text-slate-600 dark:text-slate-300" />}
            <div className="text-sm font-semibold">Bulk CSV Import</div>
            <div className="text-xs text-slate-500">Columns: subject, questionText, optionA..D, correctOption</div>
            <input type="file" accept=".csv" className="hidden" onChange={handleCsvUpload} disabled={parsingCsv} />
          </label>
        </div>

        {answerKeyMismatches.length > 0 && (
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4" />
              Answer Key Cross-Check Updated {answerKeyMismatches.length} Questions:
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {answerKeyMismatches.map((m) => (
                <span key={m.questionNumber} className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border">
                  Q{m.questionNumber}: {m.extracted} &rarr; <strong>{m.keyAnswer}</strong>
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Section 3: Manual Question Editor */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-lg">3. Question Editor ({questions.length})</h2>
          <button
            type="button"
            onClick={addManualQuestion}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-xs font-semibold hover:bg-indigo-100"
          >
            <Plus className="w-4 h-4" />
            Add Question
          </button>
        </div>

        {questions.length === 0 ? (
          <div className="text-center py-10 text-sm text-slate-500">
            No questions yet. Upload a PDF/CSV above or click &ldquo;Add Question&rdquo; to create manually.
          </div>
        ) : (
          <div className="space-y-4">
            {questions.map((q, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-sm text-indigo-600 dark:text-indigo-400">
                    Question #{idx + 1}
                  </span>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <input
                      type="text"
                      value={q.subject}
                      onChange={(e) => updateQuestion(idx, { subject: e.target.value })}
                      placeholder="Subject"
                      className="w-28 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                    <select
                      value={q.difficulty}
                      onChange={(e) =>
                        updateQuestion(idx, { difficulty: e.target.value as 'EASY' | 'MEDIUM' | 'HARD' })
                      }
                      className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="EASY">Easy</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HARD">Hard</option>
                    </select>
                    <label className="flex items-center gap-1">
                      <span>+</span>
                      <input
                        type="number"
                        step="0.5"
                        value={q.marks}
                        onChange={(e) => updateQuestion(idx, { marks: Number(e.target.value) })}
                        className="w-14 px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </label>
                    <label className="flex items-center gap-1">
                      <span>-</span>
                      <input
                        type="number"
                        step="0.25"
                        value={q.negativeMarks}
                        onChange={(e) => updateQuestion(idx, { negativeMarks: Number(e.target.value) })}
                        className="w-14 px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => removeQuestion(idx)}
                      className="p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <textarea
                  rows={2}
                  required
                  value={q.questionText}
                  onChange={(e) => updateQuestion(idx, { questionText: e.target.value })}
                  placeholder="Enter question text..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />

                <input
                  type="url"
                  value={q.imageUrl || ''}
                  onChange={(e) => updateQuestion(idx, { imageUrl: e.target.value })}
                  placeholder="Optional diagram/equation image URL (https://...)"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(['A', 'B', 'C', 'D'] as const).map((opt) => {
                    const key = `option${opt}` as 'optionA' | 'optionB' | 'optionC' | 'optionD';
                    return (
                      <div key={opt} className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-800 text-xs font-bold flex items-center justify-center shrink-0">
                          {opt}
                        </span>
                        <input
                          type="text"
                          required
                          value={q[key]}
                          onChange={(e) => updateQuestion(idx, { [key]: e.target.value })}
                          placeholder={`Option ${opt}`}
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                  <label className="flex items-center gap-2 font-semibold">
                    Correct Option(s):
                    <input
                      type="text"
                      value={q.correctOption}
                      onChange={(e) =>
                        updateQuestion(idx, {
                          correctOption: e.target.value.toUpperCase().replace(/[^A-D,]/g, ''),
                        })
                      }
                      placeholder="A or A,C"
                      className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={q.isMultiSelect}
                      onChange={(e) => updateQuestion(idx, { isMultiSelect: e.target.checked })}
                    />
                    Multi-Select
                  </label>
                  <input
                    type="text"
                    value={q.explanation || ''}
                    onChange={(e) => updateQuestion(idx, { explanation: e.target.value })}
                    placeholder="Optional solution explanation..."
                    className="flex-1 min-w-[200px] px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex justify-end gap-3">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-lg shadow-indigo-600/20 disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {mode === 'edit' ? 'Save Changes' : 'Publish & Generate Shareable Link'}
        </button>
      </div>

      {createdLink && (
        <QrCodeModal
          url={createdLink.url}
          title={createdLink.title}
          onClose={() => {
            setCreatedLink(null);
            router.push('/admin/tests');
          }}
        />
      )}
    </form>
  );
}
