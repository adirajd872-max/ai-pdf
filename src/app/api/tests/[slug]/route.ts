import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  _req: NextRequest,
  { params }: { params: { slug: string } }
) {
  const test = await prisma.test.findUnique({
    where: { slug: params.slug },
    include: {
      _count: { select: { questions: true } },
    },
  });

  if (!test) {
    return NextResponse.json({ error: 'Test not found.' }, { status: 404 });
  }

  return NextResponse.json({
    test: {
      id: test.id,
      slug: test.slug,
      title: test.title,
      description: test.description,
      conductedBy: test.brandingName || test.conductedBy,
      brandingLogoUrl: test.brandingLogoUrl,
      subjects: test.subjects,
      durationMinutes: test.durationMinutes,
      totalMarks: test.totalMarks,
      defaultPositiveMarks: test.defaultPositiveMarks,
      defaultNegativeMarks: test.defaultNegativeMarks,
      questionCount: test._count.questions,
      startTime: test.startTime,
      endTime: test.endTime,
      maxAttempts: test.maxAttempts,
      status: test.status,
      isActive: test.isActive,
      mode: test.mode,
      instantResult: test.instantResult,
      showLeaderboard: test.showLeaderboard,
      tabSwitchLimit: test.tabSwitchLimit,
      enforceFullscreen: test.enforceFullscreen,
      blockCopyPaste: test.blockCopyPaste,
      disableRightClick: test.disableRightClick,
    },
  });
}
