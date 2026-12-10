'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AdminSidebar } from '@/components/AdminSidebar';
import { TestBuilder } from '@/components/TestBuilder';

export default function CreateNewTestPage() {
  const router = useRouter();
  const [admin, setAdmin] = useState<{
    name: string;
    organizationName: string;
    defaultTabSwitchLimit: number;
    defaultFullscreen: boolean;
    defaultBlockCopyPaste: boolean;
    defaultDisableRightClk: boolean;
  } | null>(null);

  useEffect(() => {
    fetch('/api/admin/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.admin) router.push('/admin/login');
        else setAdmin(d.admin);
      });
  }, [router]);

  if (!admin) {
    return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading...</div>;
  }

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950">
      <AdminSidebar adminName={admin.name} orgName={admin.organizationName} />
      <main className="flex-1 p-6 lg:p-10 max-w-5xl">
        <h1 className="text-2xl font-bold mb-1">Create New Test</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
          Upload a question PDF, attach an answer key to cross-check, or build questions manually.
        </p>
        <TestBuilder
          mode="create"
          initial={{
            conductedBy: admin.organizationName,
            tabSwitchLimit: admin.defaultTabSwitchLimit,
            enforceFullscreen: admin.defaultFullscreen,
            blockCopyPaste: admin.defaultBlockCopyPaste,
            disableRightClick: admin.defaultDisableRightClk,
          }}
        />
      </main>
    </div>
  );
}
