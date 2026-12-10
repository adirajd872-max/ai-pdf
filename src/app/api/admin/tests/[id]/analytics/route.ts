import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentAdmin } from '@/lib/auth-admin';

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const test = await prisma.test.findFirst({
    where: { id: params.id, adminId: admin.id },
    include: {
      questions: { orderBy: { orderIndex: 'asc' } },
      attempts: {
        include: {
          answers: true,
          violations: { orderBy: { timestamp: 'desc' } },
        },
        orderBy: [{ score: 'desc' }, { timeTakenSeconds: 'asc' }],
      },
    },
  });

  if (!test) return NextResponse.json({ error: 'Test not found' }, { status: 404 });

  const completedAttempts = test.attempts.filter((a) => a.status !== 'IN_PROGRESS');

  // Question-wise analysis
  const questionStats = test.questions.map((q) => {
    let correctCount = 0;
    let wrongCount = 0;
    let skippedCount = 0;

    for (const att of completedAttempts) {
      const ans = att.answers.find((a) => a.questionId === q.id);
      if (!ans || !ans.selectedOption) {
        skippedCount++;
      } else if (ans.isCorrect) {
        correctCount++;
      } else {
        wrongCount++;
      }
    }

    const totalAttempted = correctCount + wrongCount;
    const accuracy =
      totalAttempted > 0 ? Math.round((correctCount / totalAttempted) * 100) : 0;

    return {
      questionId: q.id,
      orderIndex: q.orderIndex,
      subject: q.subject,
      questionText: q.questionText,
      difficulty: q.difficulty,
      correctOption: q.correctOption,
      correctCount,
      wrongCount,
      skippedCount,
      accuracy,
    };
  });

  // Score distribution histogram (5 buckets across 0-100%)
  const buckets = [
    { label: '0–20%', min: -Infinity, max: 20, count: 0 },
    { label: '21–40%', min: 20, max: 40, count: 0 },
    { label: '41–60%', min: 40, max: 60, count: 0 },
    { label: '61–80%', min: 60, max: 80, count: 0 },
    { label: '81–100%', min: 80, max: 101, count: 0 },
  ];

  for (const att of completedAttempts) {
    const pct = att.percentage;
    const bucket = buckets.find((b) => pct > b.min && pct <= b.max) || buckets[0];
    bucket.count++;
  }

  // Percentile curve points
  const percentileCurve = completedAttempts
    .slice()
    .sort((a, b) => a.score - b.score)
    .map((a) => ({
      name: a.studentName,
      score: a.score,
      percentile: a.percentile,
    }));

  const avgScore =
    completedAttempts.length > 0
      ? Math.round(
          (completedAttempts.reduce((s, a) => s + a.score, 0) / completedAttempts.length) * 100
        ) / 100
      : 0;

  return NextResponse.json({
    test: {
      id: test.id,
      slug: test.slug,
      title: test.title,
      totalMarks: test.totalMarks,
      durationMinutes: test.durationMinutes,
      status: test.status,
      mode: test.mode,
    },
    summary: {
      totalAttempts: test.attempts.length,
      completedCount: completedAttempts.length,
      inProgressCount: test.attempts.length - completedAttempts.length,
      avgScore,
      highestScore:
        completedAttempts.length > 0
          ? Math.max(...completedAttempts.map((a) => a.score))
          : 0,
    },
    attempts: test.attempts.map((a) => ({
      id: a.id,
      studentName: a.studentName,
      email: a.email,
      score: a.score,
      maxScore: a.maxScore,
      percentage: a.percentage,
      percentile: a.percentile,
      rank: a.rank,
      timeTakenSeconds: a.timeTakenSeconds,
      startedAt: a.startedAt,
      submittedAt: a.submittedAt,
      extraTimeMinutes: a.extraTimeMinutes,
      tabSwitchCount: a.tabSwitchCount,
      fullscreenExitCount: a.fullscreenExitCount,
      totalViolations: a.violations.length,
      status: a.status,
      autoSubmitReason: a.autoSubmitReason,
    })),
    questionStats,
    scoreDistribution: buckets.map((b) => ({ label: b.label, count: b.count })),
    percentileCurve,
  });
}
