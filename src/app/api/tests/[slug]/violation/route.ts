import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-student';
import { prisma } from '@/lib/prisma';
import { finalizeAndScoreAttempt } from '@/lib/scoring';
import { ViolationType } from '@prisma/client';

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
    const type = body.type as ViolationType;
    const details = body.details ? String(body.details) : undefined;

    const attempt = await prisma.attempt.findFirst({
      where: {
        id: attemptId,
        email: session.user.email.toLowerCase(),
        test: { slug: params.slug },
      },
      include: { test: true },
    });

    if (!attempt || attempt.status !== 'IN_PROGRESS') {
      return NextResponse.json({ autoSubmitted: attempt?.status !== 'IN_PROGRESS' });
    }

    if (attempt.test.mode === 'PRACTICE') {
      return NextResponse.json({ autoSubmitted: false, practiceMode: true });
    }

    await prisma.violationLog.create({
      data: {
        attemptId: attempt.id,
        type,
        details,
      },
    });

    let tabSwitchCount = attempt.tabSwitchCount;
    let fullscreenExitCount = attempt.fullscreenExitCount;

    if (type === 'TAB_SWITCH' || type === 'WINDOW_BLUR') {
      tabSwitchCount += 1;
    } else if (type === 'FULLSCREEN_EXIT') {
      fullscreenExitCount += 1;
    }

    await prisma.attempt.update({
      where: { id: attempt.id },
      data: { tabSwitchCount, fullscreenExitCount },
    });

    // Check auto-submit thresholds
    const limit = attempt.test.tabSwitchLimit; // e.g. 1 => 1st is warning, > limit triggers auto-submit
    if ((type === 'TAB_SWITCH' || type === 'WINDOW_BLUR') && tabSwitchCount > limit) {
      await finalizeAndScoreAttempt(
        attempt.id,
        'AUTO_SUBMITTED',
        'Auto-submitted: tab switch violation'
      );
      return NextResponse.json({
        autoSubmitted: true,
        reason: 'Auto-submitted: tab switch violation',
        tabSwitchCount,
      });
    }

    if (type === 'FULLSCREEN_EXIT' && attempt.test.enforceFullscreen && fullscreenExitCount > 2) {
      await finalizeAndScoreAttempt(
        attempt.id,
        'AUTO_SUBMITTED',
        'Auto-submitted: repeated fullscreen exit violation'
      );
      return NextResponse.json({
        autoSubmitted: true,
        reason: 'Auto-submitted: repeated fullscreen exit violation',
        fullscreenExitCount,
      });
    }

    return NextResponse.json({
      autoSubmitted: false,
      tabSwitchCount,
      fullscreenExitCount,
      remainingWarnings: Math.max(0, limit - tabSwitchCount + 1),
    });
  } catch (err) {
    console.error('Violation log error:', err);
    return NextResponse.json({ error: 'Failed to log violation' }, { status: 500 });
  }
}
