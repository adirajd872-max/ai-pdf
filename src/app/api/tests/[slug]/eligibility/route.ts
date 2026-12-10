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
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const email = session.user.email.toLowerCase();
  const test = await prisma.test.findUnique({
    where: { slug: params.slug },
    include: { _count: { select: { questions: true } } },
  });

  if (!test) {
    return NextResponse.json({ error: 'Test not found' }, { status: 404 });
  }

  const now = new Date();
  if (!test.isActive || test.status === 'CLOSED') {
    return NextResponse.json({
      eligible: false,
      reason: 'CLOSED',
      message: 'This test is currently closed by the conductor.',
    });
  }

  if (test.status === 'DRAFT') {
    return NextResponse.json({
      eligible: false,
      reason: 'NOT_LIVE',
      message: 'This test has not been published yet.',
    });
  }

  if (test.startTime && now < test.startTime) {
    return NextResponse.json({
      eligible: false,
      reason: 'NOT_STARTED',
      message: `This test will open on ${test.startTime.toLocaleString()}.`,
      startTime: test.startTime,
    });
  }

  if (test.endTime && now > test.endTime) {
    return NextResponse.json({
      eligible: false,
      reason: 'EXPIRED',
      message: 'The test window has closed.',
      endTime: test.endTime,
    });
  }

  const attempts = await prisma.attempt.findMany({
    where: { testId: test.id, email },
    orderBy: { attemptNumber: 'desc' },
  });

  const inProgress = attempts.find((a) => a.status === 'IN_PROGRESS');
  if (inProgress) {
    return NextResponse.json({
      eligible: true,
      resumeAttemptId: inProgress.id,
      message: 'You have an active attempt in progress.',
    });
  }

  const submittedAttempts = attempts.filter((a) => a.status !== 'IN_PROGRESS');
  if (submittedAttempts.length >= test.maxAttempts) {
    const latest = submittedAttempts[0];
    return NextResponse.json({
      eligible: false,
      reason: 'ALREADY_ATTEMPTED',
      message: 'You have already submitted this test.',
      showScore: test.showScoreOnBlock && test.instantResult,
      previousAttempt:
        test.showScoreOnBlock && test.instantResult
          ? {
              score: latest.score,
              maxScore: latest.maxScore,
              percentage: latest.percentage,
              percentile: latest.percentile,
              submittedAt: latest.submittedAt,
            }
          : null,
    });
  }

  return NextResponse.json({
    eligible: true,
    nextAttemptNumber: attempts.length + 1,
  });
}
