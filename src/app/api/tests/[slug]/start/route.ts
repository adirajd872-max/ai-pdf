import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-student';
import { prisma } from '@/lib/prisma';
import { getRemainingSeconds, finalizeAndScoreAttempt } from '@/lib/scoring';

export async function POST(
  _req: NextRequest,
  { params }: { params: { slug: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const email = session.user.email.toLowerCase();
  const studentName = session.user.name || email.split('@')[0];

  const test = await prisma.test.findUnique({
    where: { slug: params.slug },
    include: {
      questions: {
        orderBy: { orderIndex: 'asc' },
        select: {
          id: true,
          orderIndex: true,
          subject: true,
          questionText: true,
          imageUrl: true,
          optionA: true,
          optionB: true,
          optionC: true,
          optionD: true,
          isMultiSelect: true,
          marks: true,
          negativeMarks: true,
          difficulty: true,
        },
      },
    },
  });

  if (!test || !test.isActive || test.status !== 'LIVE') {
    return NextResponse.json({ error: 'Test is not available' }, { status: 403 });
  }

  const now = new Date();
  if (test.startTime && now < test.startTime) {
    return NextResponse.json({ error: 'Test window has not started yet' }, { status: 403 });
  }
  if (test.endTime && now > test.endTime) {
    return NextResponse.json({ error: 'Test window has ended' }, { status: 403 });
  }

  const existingAttempts = await prisma.attempt.findMany({
    where: { testId: test.id, email },
    orderBy: { attemptNumber: 'desc' },
  });

  let attempt = existingAttempts.find((a) => a.status === 'IN_PROGRESS');

  if (attempt) {
    const remaining = getRemainingSeconds(
      attempt.startedAt,
      test.durationMinutes,
      attempt.extraTimeMinutes,
      test.mode
    );

    if (remaining <= 0 && test.mode === 'EXAM') {
      await finalizeAndScoreAttempt(attempt.id, 'AUTO_SUBMITTED', 'Auto-submitted: timer expired');
      return NextResponse.json(
        { error: 'Time has expired for your attempt.', expired: true },
        { status: 409 }
      );
    }
  } else {
    if (existingAttempts.length >= test.maxAttempts) {
      return NextResponse.json(
        { error: 'Maximum attempts reached for this email.' },
        { status: 403 }
      );
    }

    const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });

    attempt = await prisma.attempt.create({
      data: {
        testId: test.id,
        userId: user?.id || null,
        email,
        studentName,
        attemptNumber: existingAttempts.length + 1,
        maxScore: test.totalMarks,
        answers: {
          create: test.questions.map((q) => ({
            questionId: q.id,
            status: 'NOT_VISITED',
          })),
        },
      },
    });
  }

  const answers = await prisma.answer.findMany({
    where: { attemptId: attempt.id },
  });

  const remainingSeconds = getRemainingSeconds(
    attempt.startedAt,
    test.durationMinutes,
    attempt.extraTimeMinutes,
    test.mode
  );

  return NextResponse.json({
    attempt: {
      id: attempt.id,
      startedAt: attempt.startedAt,
      remainingSeconds,
      tabSwitchCount: attempt.tabSwitchCount,
      fullscreenExitCount: attempt.fullscreenExitCount,
      extraTimeMinutes: attempt.extraTimeMinutes,
    },
    test: {
      id: test.id,
      slug: test.slug,
      title: test.title,
      conductedBy: test.brandingName || test.conductedBy,
      subjects: test.subjects,
      durationMinutes: test.durationMinutes,
      mode: test.mode,
      tabSwitchLimit: test.tabSwitchLimit,
      enforceFullscreen: test.enforceFullscreen,
      blockCopyPaste: test.blockCopyPaste,
      disableRightClick: test.disableRightClick,
    },
    questions: test.questions,
    answers,
  });
}
