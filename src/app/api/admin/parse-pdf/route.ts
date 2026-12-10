import { NextRequest, NextResponse } from 'next/server';
import { getCurrentAdmin } from '@/lib/auth-admin';
import { extractTextFromPdfBuffer, parseQuestionsWithAI } from '@/lib/pdf-parser';

export async function POST(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const defaultPos = Number(formData.get('defaultPositiveMarks') || 4);
    const defaultNeg = Number(formData.get('defaultNegativeMarks') || 1);

    if (!file) {
      return NextResponse.json({ error: 'PDF file is required.' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const rawText = await extractTextFromPdfBuffer(buffer);

    if (!rawText || rawText.trim().length < 10) {
      return NextResponse.json(
        { error: 'Could not extract readable text from this PDF. Use the manual editor or CSV upload.' },
        { status: 422 }
      );
    }

    const { questions, method } = await parseQuestionsWithAI(rawText, defaultPos, defaultNeg);

    return NextResponse.json({
      questions,
      method,
      extractedCharacters: rawText.length,
    });
  } catch (err) {
    console.error('Parse PDF error:', err);
    return NextResponse.json({ error: 'Failed to parse PDF file.' }, { status: 500 });
  }
}
