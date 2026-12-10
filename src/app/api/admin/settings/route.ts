import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentAdmin } from '@/lib/auth-admin';

export async function PATCH(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const updated = await prisma.admin.update({
      where: { id: admin.id },
      data: {
        name: body.name !== undefined ? String(body.name) : undefined,
        organizationName:
          body.organizationName !== undefined ? String(body.organizationName) : undefined,
        logoUrl: body.logoUrl !== undefined ? body.logoUrl : undefined,
        defaultTabSwitchLimit:
          body.defaultTabSwitchLimit !== undefined
            ? Number(body.defaultTabSwitchLimit)
            : undefined,
        defaultFullscreen:
          body.defaultFullscreen !== undefined ? Boolean(body.defaultFullscreen) : undefined,
        defaultBlockCopyPaste:
          body.defaultBlockCopyPaste !== undefined
            ? Boolean(body.defaultBlockCopyPaste)
            : undefined,
        defaultDisableRightClk:
          body.defaultDisableRightClk !== undefined
            ? Boolean(body.defaultDisableRightClk)
            : undefined,
        notificationEmail:
          body.notificationEmail !== undefined ? body.notificationEmail : undefined,
        notifyOnSubmit:
          body.notifyOnSubmit !== undefined ? Boolean(body.notifyOnSubmit) : undefined,
      },
      select: {
        id: true,
        email: true,
        name: true,
        organizationName: true,
        logoUrl: true,
        defaultTabSwitchLimit: true,
        defaultFullscreen: true,
        defaultBlockCopyPaste: true,
        defaultDisableRightClk: true,
        notificationEmail: true,
        notifyOnSubmit: true,
      },
    });

    return NextResponse.json({ admin: updated });
  } catch (err) {
    console.error('Update admin settings error:', err);
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 });
  }
}
