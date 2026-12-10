'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AdminSidebar } from '@/components/AdminSidebar';
import { TestBuilder, TestBuilderInitial } from '@/components/TestBuilder';

export default function EditTestPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [admin, setAdmin] = useState<{ name: string; organizationName: string } | null>(null);
  const [testData, setTestData] = useState<TestBuilderInitial | null>(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/admin/auth/me').then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/admin/tests/${params.id}`).then((r) => (r.ok ? r.json() : null)),
    ]).then(([meData, tData]) => {
      if (!meData?.admin) {
        router.push('/admin/login');
        return;
      }
      setAdmin(meData.admin);
      if (tData?.test) {
        setTestData(tData.test);
      } else {
        router.push('/admin/tests');
      }
    });
  }, [params.id, router]);

  if (!admin || !testData) {
    return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading test editor...</div>;
  }

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950">
      <AdminSidebar adminName={admin.name} orgName={admin.organizationName} />
      <main className="flex-1 p-6 lg:p-10 max-w-5xl">
        <h1 className="text-2xl font-bold mb-1">Edit Test: {testData.title}</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
          Modify questions, marking schemes, or proctoring rules.
        </p>
        <TestBuilder mode="edit" initial={testData} />
      </main>
    </div>
  );
}
