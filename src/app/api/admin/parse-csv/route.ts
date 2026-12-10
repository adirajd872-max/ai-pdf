import { NextRequest, NextResponse } from 'next/server';
import { getCurrentAdmin } from '@/lib/auth-admin';
import { parseBulkQuestionsCsv } from '@/lib/pdf-parser';

export async function POST(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const defaultPos = Number(formData.get('defaultPositiveMarks') || 4);
    const defaultNeg = Number(formData.get('defaultNegativeMarks') || 1);

    if (!file) {
      return NextResponse.json({ error: 'CSV file is required.' }, { status: 400 });
    }

    const csvText = await file.text();
    const questions = parseBulkQuestionsCsv(csvText, defaultPos, defaultNeg);

    return NextResponse.json({ questions });
  } catch (err) {
    console.error('Parse CSV error:', err);
    return NextResponse.json({ error: 'Failed to parse CSV file.' }, { status: 500 });
  }
}
