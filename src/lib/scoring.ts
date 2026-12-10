import { prisma } from './prisma';
import { AttemptStatus } from '@prisma/client';

/**
 * Evaluates an answer against a question's correctOption.
 * Supports single-select ("A") and multi-select ("A,C").
 */
export function evaluateAnswer(
  selectedOption: string | null | undefined,
  correctOption: string,
  isMultiSelect: boolean,
  marks: number,
  negativeMarks: number
): { isCorrect: boolean | null; marksAwarded: number } {
  if (!selectedOption || selectedOption.trim() === '') {
    return { isCorrect: null, marksAwarded: 0 };
  }

  const normalize = (val: string) =>
    val
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
      .sort()
      .join(',');

  const normSelected = normalize(selectedOption);
  const normCorrect = normalize(correctOption);

  if (!normSelected) {
    return { isCorrect: null, marksAwarded: 0 };
  }

  const isCorrect = isMultiSelect
    ? normSelected === normCorrect
    : normSelected === normCorrect;

  return {
    isCorrect,
    marksAwarded: isCorrect ? marks : -Math.abs(negativeMarks),
  };
}

/**
 * Calculates server-side remaining seconds for an attempt.
 * Never trusts client-side timer alone.
 */
export function getRemainingSeconds(
  startedAt: Date,
  durationMinutes: number,
  extraTimeMinutes = 0,
  mode: 'EXAM' | 'PRACTICE' = 'EXAM'
): number {
  if (mode === 'PRACTICE') {
    return 999999;
  }
  const totalSeconds = (durationMinutes + extraTimeMinutes) * 60;
  const elapsedSeconds = Math.floor((Date.now() - startedAt.getTime()) / 1000);
  return Math.max(0, totalSeconds - elapsedSeconds);
}

/**
 * Finalizes an attempt, grades all answers, and recalculates percentile & rank
 * across all completed/auto-submitted attempts on this test.
 */
export async function finalizeAndScoreAttempt(
  attemptId: string,
  finalStatus: AttemptStatus = 'COMPLETED',
  autoSubmitReason?: string
) {
  const attempt = await prisma.attempt.findUnique({
    where: { id: attemptId },
    include: {
      test: {
        include: {
          questions: { orderBy: { orderIndex: 'asc' } },
        },
      },
      answers: true,
    },
  });

  if (!attempt) {
    throw new Error('Attempt not found');
  }

  // If already finalized, return existing
  if (attempt.status !== 'IN_PROGRESS') {
    return attempt;
  }

  const answerMap = new Map(attempt.answers.map((a) => [a.questionId, a]));

  let totalScore = 0;
  let maxScore = 0;

  for (const q of attempt.test.questions) {
    maxScore += q.marks;
    const ans = answerMap.get(q.id);
    if (ans && ans.selectedOption) {
      const { isCorrect, marksAwarded } = evaluateAnswer(
        ans.selectedOption,
        q.correctOption,
        q.isMultiSelect,
        q.marks,
        q.negativeMarks
      );
      totalScore += marksAwarded;
      await prisma.answer.update({
        where: { id: ans.id },
        data: { isCorrect, marksAwarded },
      });
    }
  }

  const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 10000) / 100 : 0;

  // Server-side time taken validation
  const now = new Date();
  const rawElapsed = Math.max(1, Math.floor((now.getTime() - attempt.startedAt.getTime()) / 1000));
  const maxAllowedSeconds =
    attempt.test.mode === 'PRACTICE'
      ? rawElapsed
      : (attempt.test.durationMinutes + attempt.extraTimeMinutes) * 60;
  const timeTakenSeconds = Math.min(rawElapsed, maxAllowedSeconds);

  await prisma.attempt.update({
    where: { id: attemptId },
    data: {
      status: finalStatus,
      submittedAt: now,
      score: Math.round(totalScore * 100) / 100,
      maxScore,
      percentage,
      timeTakenSeconds,
      autoSubmitReason: autoSubmitReason || attempt.autoSubmitReason,
    },
  });

  // Recalculate percentile & rank for all submitted attempts in this test
  await recalculateTestPercentilesAndRanks(attempt.testId);

  return prisma.attempt.findUnique({
    where: { id: attemptId },
    include: {
      test: true,
      answers: true,
    },
  });
}

/**
 * Percentile formula:
 * percentile = (number of students scoring <= this student / total students attempted) * 100
 * Rank: dense/standard competition rank by score DESC, then timeTakenSeconds ASC.
 */
export async function recalculateTestPercentilesAndRanks(testId: string) {
  const attempts = await prisma.attempt.findMany({
    where: {
      testId,
      status: { in: ['COMPLETED', 'AUTO_SUBMITTED'] },
    },
    orderBy: [{ score: 'desc' }, { timeTakenSeconds: 'asc' }],
  });

  const total = attempts.length;
  if (total === 0) return;

  for (let i = 0; i < total; i++) {
    const current = attempts[i];
    const countLessOrEqual = attempts.filter((a) => a.score <= current.score).length;
    const percentile = Math.round((countLessOrEqual / total) * 10000) / 100;
    const rank = i + 1;

    await prisma.attempt.update({
      where: { id: current.id },
      data: { percentile, rank },
    });
  }
}
