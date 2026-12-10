import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-student';
import { prisma } from '@/lib/prisma';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const attempts = await prisma.attempt.findMany({
    where: { email: session.user.email.toLowerCase() },
    orderBy: { startedAt: 'desc' },
    include: {
      test: {
        select: {
          slug: true,
          title: true,
          conductedBy: true,
          mode: true,
          instantResult: true,
          durationMinutes: true,
        },
      },
    },
  });

  return NextResponse.json({ attempts });
}
