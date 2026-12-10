import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentAdmin } from '@/lib/auth-admin';

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const series = await prisma.testSeries.findMany({
    where: { adminId: admin.id },
    include: { _count: { select: { tests: true } } },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ series });
}

export async function POST(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    const title = String(body.title || '').trim();
    if (!title) {
      return NextResponse.json({ error: 'Series title is required' }, { status: 400 });
    }
    const created = await prisma.testSeries.create({
      data: {
        title,
        description: body.description ? String(body.description) : null,
        adminId: admin.id,
      },
    });
    return NextResponse.json({ series: created }, { status: 201 });
  } catch (err) {
    console.error('Create series error:', err);
    return NextResponse.json({ error: 'Failed to create test series' }, { status: 500 });
  }
}
