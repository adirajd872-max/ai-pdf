import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-student';
import { prisma } from '@/lib/prisma';
import { finalizeAndScoreAttempt } from '@/lib/scoring';
import { sendSubmissionConfirmationEmail } from '@/lib/mailer';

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
    const attemptId = String(body.attemptId || '');
    const autoSubmitted = Boolean(body.autoSubmitted);
    const reason = body.reason ? String(body.reason) : undefined;

    const existing = await prisma.attempt.findFirst({
      where: {
        id: attemptId,
        email: session.user.email.toLowerCase(),
        test: { slug: params.slug },
      },
      include: { test: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Attempt not found' }, { status: 404 });
    }

    const finalized = await finalizeAndScoreAttempt(
      existing.id,
      autoSubmitted ? 'AUTO_SUBMITTED' : 'COMPLETED',
      reason
    );

    if (finalized) {
      await sendSubmissionConfirmationEmail({
        to: finalized.email,
        studentName: finalized.studentName,
        testTitle: existing.test.title,
        score: finalized.score,
        maxScore: finalized.maxScore,
        percentage: finalized.percentage,
        percentile: finalized.percentile,
        instantResult: existing.test.instantResult,
      });
    }

    return NextResponse.json({ attempt: finalized });
  } catch (err) {
    console.error('Submit attempt error:', err);
    return NextResponse.json({ error: 'Failed to submit test' }, { status: 500 });
  }
}
