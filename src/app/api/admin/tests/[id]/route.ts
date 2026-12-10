import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentAdmin } from '@/lib/auth-admin';

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const test = await prisma.test.findFirst({
    where: { id: params.id, adminId: admin.id },
    include: {
      questions: { orderBy: { orderIndex: 'asc' } },
      testSeries: true,
    },
  });

  if (!test) return NextResponse.json({ error: 'Test not found' }, { status: 404 });
  return NextResponse.json({ test });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const existing = await prisma.test.findFirst({
    where: { id: params.id, adminId: admin.id },
  });
  if (!existing) return NextResponse.json({ error: 'Test not found' }, { status: 404 });

  try {
    const body = await req.json();

    // If questions array is provided, replace questions cleanly
    if (Array.isArray(body.questions)) {
      const totalMarks = body.questions.reduce(
        (sum: number, q: { marks?: number }) => sum + (Number(q.marks) || 4),
        0
      );

      await prisma.question.deleteMany({ where: { testId: existing.id } });
      await prisma.question.createMany({
        data: body.questions.map(
          (
            q: {
              subject?: string;
              questionText: string;
              imageUrl?: string | null;
              optionA: string;
              optionB: string;
              optionC: string;
              optionD: string;
              correctOption: string;
              isMultiSelect?: boolean;
              marks?: number;
              negativeMarks?: number;
              difficulty?: 'EASY' | 'MEDIUM' | 'HARD';
              explanation?: string | null;
            },
            idx: number
          ) => ({
            testId: existing.id,
            orderIndex: idx + 1,
            subject: q.subject || 'General',
            questionText: String(q.questionText || '').trim(),
            imageUrl: q.imageUrl || null,
            optionA: String(q.optionA || 'A').trim(),
            optionB: String(q.optionB || 'B').trim(),
            optionC: String(q.optionC || 'C').trim(),
            optionD: String(q.optionD || 'D').trim(),
            correctOption: String(q.correctOption || 'A').toUpperCase().trim(),
            isMultiSelect: Boolean(q.isMultiSelect),
            marks: Number(q.marks) ?? 4,
            negativeMarks: Number(q.negativeMarks) ?? 1,
            difficulty:
              q.difficulty === 'EASY' || q.difficulty === 'HARD' ? q.difficulty : 'MEDIUM',
            explanation: q.explanation || null,
          })
        ),
      });

      body.totalMarks = totalMarks;
    }

    const updated = await prisma.test.update({
      where: { id: existing.id },
      data: {
        title: body.title !== undefined ? String(body.title) : undefined,
        description: body.description !== undefined ? body.description : undefined,
        conductedBy: body.conductedBy !== undefined ? String(body.conductedBy) : undefined,
        subjects: Array.isArray(body.subjects) ? body.subjects : undefined,
        durationMinutes:
          body.durationMinutes !== undefined ? Number(body.durationMinutes) : undefined,
        totalMarks: body.totalMarks !== undefined ? Number(body.totalMarks) : undefined,
        defaultPositiveMarks:
          body.defaultPositiveMarks !== undefined
            ? Number(body.defaultPositiveMarks)
            : undefined,
        defaultNegativeMarks:
          body.defaultNegativeMarks !== undefined
            ? Number(body.defaultNegativeMarks)
            : undefined,
        startTime:
          body.startTime !== undefined
            ? body.startTime
              ? new Date(body.startTime)
              : null
            : undefined,
        endTime:
          body.endTime !== undefined
            ? body.endTime
              ? new Date(body.endTime)
              : null
            : undefined,
        maxAttempts: body.maxAttempts !== undefined ? Number(body.maxAttempts) : undefined,
        status: body.status !== undefined ? body.status : undefined,
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : undefined,
        mode: body.mode !== undefined ? body.mode : undefined,
        instantResult:
          body.instantResult !== undefined ? Boolean(body.instantResult) : undefined,
        allowAnswerReview:
          body.allowAnswerReview !== undefined ? Boolean(body.allowAnswerReview) : undefined,
        showScoreOnBlock:
          body.showScoreOnBlock !== undefined ? Boolean(body.showScoreOnBlock) : undefined,
        showLeaderboard:
          body.showLeaderboard !== undefined ? Boolean(body.showLeaderboard) : undefined,
        tabSwitchLimit:
          body.tabSwitchLimit !== undefined ? Number(body.tabSwitchLimit) : undefined,
        enforceFullscreen:
          body.enforceFullscreen !== undefined ? Boolean(body.enforceFullscreen) : undefined,
        blockCopyPaste:
          body.blockCopyPaste !== undefined ? Boolean(body.blockCopyPaste) : undefined,
        disableRightClick:
          body.disableRightClick !== undefined ? Boolean(body.disableRightClick) : undefined,
        testSeriesId: body.testSeriesId !== undefined ? body.testSeriesId : undefined,
      },
      include: { questions: { orderBy: { orderIndex: 'asc' } } },
    });

    return NextResponse.json({ test: updated });
  } catch (err) {
    console.error('Update test error:', err);
    return NextResponse.json({ error: 'Failed to update test' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const existing = await prisma.test.findFirst({
    where: { id: params.id, adminId: admin.id },
  });
  if (!existing) return NextResponse.json({ error: 'Test not found' }, { status: 404 });

  await prisma.test.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
