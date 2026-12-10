import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentAdmin } from '@/lib/auth-admin';
import { generateTestSlug } from '@/lib/utils';

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const tests = await prisma.test.findMany({
    where: { adminId: admin.id },
    include: {
      testSeries: { select: { id: true, title: true } },
      _count: { select: { questions: true, attempts: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ tests });
}

export async function POST(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    const title = String(body.title || '').trim();
    if (!title) {
      return NextResponse.json({ error: 'Test title is required.' }, { status: 400 });
    }

    const questionsInput = Array.isArray(body.questions) ? body.questions : [];
    const totalMarks = questionsInput.reduce(
      (sum: number, q: { marks?: number }) => sum + (Number(q.marks) || Number(body.defaultPositiveMarks) || 4),
      0
    );

    const subjects: string[] = Array.isArray(body.subjects) && body.subjects.length > 0
      ? body.subjects
      : Array.from(new Set(questionsInput.map((q: { subject?: string }) => q.subject || 'General')));

    const slug = body.slug ? String(body.slug).trim() : generateTestSlug(title);

    const test = await prisma.test.create({
      data: {
        slug,
        title,
        description: body.description ? String(body.description) : null,
        conductedBy: String(body.conductedBy || admin.organizationName || 'ExamForge'),
        subjects: subjects.length > 0 ? subjects : ['General'],
        durationMinutes: Number(body.durationMinutes) || 180,
        totalMarks,
        defaultPositiveMarks: Number(body.defaultPositiveMarks) ?? 4,
        defaultNegativeMarks: Number(body.defaultNegativeMarks) ?? 1,
        startTime: body.startTime ? new Date(body.startTime) : null,
        endTime: body.endTime ? new Date(body.endTime) : null,
        maxAttempts: Number(body.maxAttempts) || 1,
        status: body.status === 'LIVE' || body.status === 'CLOSED' ? body.status : 'LIVE',
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
        mode: body.mode === 'PRACTICE' ? 'PRACTICE' : 'EXAM',
        instantResult: body.instantResult !== undefined ? Boolean(body.instantResult) : true,
        allowAnswerReview:
          body.allowAnswerReview !== undefined ? Boolean(body.allowAnswerReview) : true,
        showScoreOnBlock:
          body.showScoreOnBlock !== undefined ? Boolean(body.showScoreOnBlock) : true,
        showLeaderboard:
          body.showLeaderboard !== undefined ? Boolean(body.showLeaderboard) : true,
        tabSwitchLimit:
          body.tabSwitchLimit !== undefined
            ? Number(body.tabSwitchLimit)
            : admin.defaultTabSwitchLimit,
        enforceFullscreen:
          body.enforceFullscreen !== undefined
            ? Boolean(body.enforceFullscreen)
            : admin.defaultFullscreen,
        blockCopyPaste:
          body.blockCopyPaste !== undefined
            ? Boolean(body.blockCopyPaste)
            : admin.defaultBlockCopyPaste,
        disableRightClick:
          body.disableRightClick !== undefined
            ? Boolean(body.disableRightClick)
            : admin.defaultDisableRightClk,
        brandingName: body.brandingName || admin.organizationName,
        brandingLogoUrl: body.brandingLogoUrl || admin.logoUrl,
        notifyOnSubmit:
          body.notifyOnSubmit !== undefined ? Boolean(body.notifyOnSubmit) : admin.notifyOnSubmit,
        notificationEmail: body.notificationEmail || admin.notificationEmail,
        testSeriesId: body.testSeriesId || null,
        adminId: admin.id,
        questions: {
          create: questionsInput.map(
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
              marks: Number(q.marks) ?? Number(body.defaultPositiveMarks) ?? 4,
              negativeMarks: Number(q.negativeMarks) ?? Number(body.defaultNegativeMarks) ?? 1,
              difficulty:
                q.difficulty === 'EASY' || q.difficulty === 'HARD' ? q.difficulty : 'MEDIUM',
              explanation: q.explanation || null,
            })
          ),
        },
      },
      include: {
        questions: true,
      },
    });

    return NextResponse.json({ test }, { status: 201 });
  } catch (err) {
    console.error('Create test error:', err);
    return NextResponse.json({ error: 'Failed to create test.' }, { status: 500 });
  }
}
