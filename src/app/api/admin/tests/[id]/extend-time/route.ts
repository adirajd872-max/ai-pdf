import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentAdmin } from '@/lib/auth-admin';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    const attemptId = String(body.attemptId || '');
    const extraMinutes = Number(body.extraMinutes || 0);

    if (!attemptId || Number.isNaN(extraMinutes) || extraMinutes < 0) {
      return NextResponse.json({ error: 'Valid attemptId and extraMinutes required' }, { status: 400 });
    }

    const attempt = await prisma.attempt.findFirst({
      where: {
        id: attemptId,
        test: { id: params.id, adminId: admin.id },
      },
    });

    if (!attempt) {
      return NextResponse.json({ error: 'Attempt not found' }, { status: 404 });
    }

    const updated = await prisma.attempt.update({
      where: { id: attempt.id },
      data: {
        extraTimeMinutes: attempt.extraTimeMinutes + extraMinutes,
      },
    });

    return NextResponse.json({ attempt: updated });
  } catch (err) {
    console.error('Extend time error:', err);
    return NextResponse.json({ error: 'Failed to extend time' }, { status: 500 });
  }
}
