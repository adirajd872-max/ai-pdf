import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-student';
import { prisma } from '@/lib/prisma';

export async function GET(
  _req: NextRequest,
  { params }: { params: { slug: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const email = session.user.email.toLowerCase();
  const attempt = await prisma.attempt.findFirst({
    where: {
      email,
      test: { slug: params.slug },
      status: { in: ['COMPLETED', 'AUTO_SUBMITTED'] },
    },
    orderBy: { attemptNumber: 'desc' },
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
    return NextResponse.json({ error: 'No submitted attempt found' }, { status: 404 });
  }

  const totalAttempts = await prisma.attempt.count({
    where: {
      testId: attempt.testId,
      status: { in: ['COMPLETED', 'AUTO_SUBMITTED'] },
    },
  });

  if (!attempt.test.instantResult) {
    return NextResponse.json({
      instantResult: false,
      test: {
        title: attempt.test.title,
        conductedBy: attempt.test.brandingName || attempt.test.conductedBy,
        slug: attempt.test.slug,
      },
      attempt: {
        id: attempt.id,
        status: attempt.status,
        submittedAt: attempt.submittedAt,
        autoSubmitReason: attempt.autoSubmitReason,
      },
    });
  }

  const answerMap = new Map(attempt.answers.map((a) => [a.questionId, a]));

  // Section-wise breakdown
  const sectionMap = new Map<
    string,
    { subject: string; correct: number; incorrect: number; skipped: number; score: number; maxScore: number }
  >();

  const questionBreakdown = attempt.test.questions.map((q) => {
    const ans = answerMap.get(q.id);
    const sec = sectionMap.get(q.subject) || {
      subject: q.subject,
      correct: 0,
      incorrect: 0,
      skipped: 0,
      score: 0,
      maxScore: 0,
    };
    sec.maxScore += q.marks;

    if (!ans || !ans.selectedOption) {
      sec.skipped += 1;
    } else if (ans.isCorrect) {
      sec.correct += 1;
      sec.score += ans.marksAwarded;
    } else {
      sec.incorrect += 1;
      sec.score += ans.marksAwarded;
    }
    sectionMap.set(q.subject, sec);

    return {
      id: q.id,
      orderIndex: q.orderIndex,
      subject: q.subject,
      questionText: q.questionText,
      imageUrl: q.imageUrl,
      optionA: q.optionA,
      optionB: q.optionB,
      optionC: q.optionC,
      optionD: q.optionD,
      selectedOption: ans?.selectedOption || null,
      correctOption: attempt.test.allowAnswerReview ? q.correctOption : null,
      explanation: attempt.test.allowAnswerReview ? q.explanation : null,
      isCorrect: ans?.isCorrect ?? null,
      marksAwarded: ans?.marksAwarded ?? 0,
      maxMarks: q.marks,
    };
  });

  return NextResponse.json({
    instantResult: true,
    allowAnswerReview: attempt.test.allowAnswerReview,
    showLeaderboard: attempt.test.showLeaderboard,
    totalAttempts,
    test: {
      id: attempt.test.id,
      slug: attempt.test.slug,
      title: attempt.test.title,
      conductedBy: attempt.test.brandingName || attempt.test.conductedBy,
      durationMinutes: attempt.test.durationMinutes,
    },
    attempt: {
      id: attempt.id,
      studentName: attempt.studentName,
      email: attempt.email,
      status: attempt.status,
      score: attempt.score,
      maxScore: attempt.maxScore,
      percentage: attempt.percentage,
      percentile: attempt.percentile,
      rank: attempt.rank,
      timeTakenSeconds: attempt.timeTakenSeconds,
      submittedAt: attempt.submittedAt,
      tabSwitchCount: attempt.tabSwitchCount,
      autoSubmitReason: attempt.autoSubmitReason,
    },
    sections: Array.from(sectionMap.values()),
    questions: questionBreakdown,
  });
}
