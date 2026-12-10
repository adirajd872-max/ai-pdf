import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword, signAdminToken, setAdminCookie } from '@/lib/auth-admin';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const name = String(body.name || '').trim();
    const organizationName = String(body.organizationName || 'ExamForge Academy').trim();

    if (!email || !password || !name) {
      return NextResponse.json(
        { error: 'Name, email, and password are required.' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters.' },
        { status: 400 }
      );
    }

    const existing = await prisma.admin.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: 'An admin account with this email already exists.' },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const admin = await prisma.admin.create({
      data: {
        email,
        name,
        passwordHash,
        organizationName,
      },
      select: {
        id: true,
        email: true,
        name: true,
        organizationName: true,
      },
    });

    const token = await signAdminToken({
      adminId: admin.id,
      email: admin.email,
      name: admin.name,
    });
    setAdminCookie(token);

    return NextResponse.json({ admin }, { status: 201 });
  } catch (err) {
    console.error('Admin signup error:', err);
    return NextResponse.json({ error: 'Failed to create admin account.' }, { status: 500 });
  }
}
