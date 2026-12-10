import { NextRequest, NextResponse } from 'next/server';
import { getCurrentAdmin } from '@/lib/auth-admin';
import { parseAnswerKeyFile } from '@/lib/pdf-parser';

export async function POST(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    if (!file) {
      return NextResponse.json({ error: 'Answer key file is required.' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const entries = await parseAnswerKeyFile(buffer, file.name);

    return NextResponse.json({ entries });
  } catch (err) {
    console.error('Parse answer key error:', err);
    return NextResponse.json({ error: 'Failed to parse answer key file.' }, { status: 500 });
  }
}
