import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-student';
import { prisma } from '@/lib/prisma';
import { getRemainingSeconds, finalizeAndScoreAttempt } from '@/lib/scoring';

export async function POST(
  req: NextRequest,
  { params }: { params: { slug: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { attemptId, questionId, selectedOption, status } = body;

    const attempt = await prisma.attempt.findFirst({
      where: {
        id: String(attemptId),
        email: session.user.email.toLowerCase(),
        test: { slug: params.slug },
      },
      include: { test: true },
    });

    if (!attempt) {
      return NextResponse.json({ error: 'Attempt not found' }, { status: 404 });
    }

    if (attempt.status !== 'IN_PROGRESS') {
      return NextResponse.json({ error: 'Attempt already submitted', submitted: true }, { status: 409 });
    }

    const remaining = getRemainingSeconds(
      attempt.startedAt,
      attempt.test.durationMinutes,
      attempt.extraTimeMinutes,
      attempt.test.mode
    );

    if (remaining <= 0 && attempt.test.mode === 'EXAM') {
      await finalizeAndScoreAttempt(attempt.id, 'AUTO_SUBMITTED', 'Auto-submitted: timer expired');
      return NextResponse.json({ error: 'Time expired', autoSubmitted: true }, { status: 409 });
    }

    const updated = await prisma.answer.upsert({
      where: {
        attemptId_questionId: {
          attemptId: attempt.id,
          questionId: String(questionId),
        },
      },
      update: {
        selectedOption: selectedOption !== undefined ? selectedOption : undefined,
        status: status || 'ANSWERED',
      },
      create: {
        attemptId: attempt.id,
        questionId: String(questionId),
        selectedOption: selectedOption || null,
        status: status || 'ANSWERED',
      },
    });

    return NextResponse.json({ answer: updated, remainingSeconds: remaining });
  } catch (err) {
    console.error('Save answer error:', err);
    return NextResponse.json({ error: 'Failed to save answer' }, { status: 500 });
  }
}
