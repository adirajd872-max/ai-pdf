import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  _req: NextRequest,
  { params }: { params: { slug: string } }
) {
  const test = await prisma.test.findUnique({
    where: { slug: params.slug },
    select: {
      id: true,
      title: true,
      slug: true,
      conductedBy: true,
      totalMarks: true,
      showLeaderboard: true,
    },
  });

  if (!test) {
    return NextResponse.json({ error: 'Test not found' }, { status: 404 });
  }

  if (!test.showLeaderboard) {
    return NextResponse.json({ error: 'Leaderboard is disabled for this test' }, { status: 403 });
  }

  const leaders = await prisma.attempt.findMany({
    where: {
      testId: test.id,
      status: { in: ['COMPLETED', 'AUTO_SUBMITTED'] },
    },
    orderBy: [{ score: 'desc' }, { timeTakenSeconds: 'asc' }],
    take: 50,
    select: {
      id: true,
      studentName: true,
      score: true,
      maxScore: true,
      percentage: true,
      percentile: true,
      rank: true,
      timeTakenSeconds: true,
      submittedAt: true,
    },
  });

  return NextResponse.json({ test, leaders });
}
